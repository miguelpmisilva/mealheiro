import type { Banco, Movimento, MovimentoLido } from '../domain/tipos';
import { categoriaDeSistema, db as dbPadrao, type MealheiroDB } from '../db/baseDados';
import { encontrarRegra } from '../categorizacao/regras';
import { limparComerciante } from '../categorizacao/comerciante';
import { detetarTransferencias, type PistasProprias } from '../transferencias/detetar';
import { lerTabela, reconhecerBanco } from './bancos/formatos';
import { separarDuplicados } from './duplicados';
import { itensDoPdf, lerCsv, lerExcel, lerLinhasPdf, linhasDasPaginas, tipoDoFicheiro } from './ficheiros';
import { eExtratoRevolut, lerExtratoRevolutPdf } from './bancos/revolutPdf';
import { eExtratoMoey, lerExtratoMoeyPdf } from './bancos/moeyPdf';

export interface ResultadoImportacao {
  importacaoId: number;
  novos: number;
  duplicados: number;
  porCategorizar: number;
  transferencias: number;
  transferenciasPorRever: number;
}

export interface FicheiroLido {
  movimentos: MovimentoLido[];
  /** Nome do titular, quando o extrato o mostra (serve de pista para transferências entre contas). */
  titular?: string;
}

/** Passos 1 e 2: do ficheiro para movimentos normalizados. */
export async function lerFicheiro(ficheiro: File, banco: Banco): Promise<FicheiroLido> {
  const tipo = tipoDoFicheiro(ficheiro.name);
  if (tipo === 'csv') return { movimentos: lerTabela(lerCsv(await ficheiro.text()), banco) };
  if (tipo === 'excel') return { movimentos: lerTabela(lerExcel(await ficheiro.arrayBuffer()), banco) };
  const paginas = await itensDoPdf(await ficheiro.arrayBuffer());
  if (eExtratoRevolut(paginas)) return lerExtratoRevolutPdf(paginas);
  const linhas = linhasDasPaginas(paginas);
  if (eExtratoMoey(linhas)) return lerExtratoMoeyPdf(linhas);
  return { movimentos: lerLinhasPdf(linhas) };
}

export async function adivinharBanco(ficheiro: File): Promise<Banco | undefined> {
  const tipo = tipoDoFicheiro(ficheiro.name);
  if (tipo === 'csv') return reconhecerBanco(lerCsv(await ficheiro.text()));
  if (tipo === 'excel') return reconhecerBanco(lerExcel(await ficheiro.arrayBuffer()));
  const paginas = await itensDoPdf(await ficheiro.arrayBuffer());
  if (eExtratoRevolut(paginas)) return 'revolut';
  if (eExtratoMoey(linhasDasPaginas(paginas))) return 'moey';
  return undefined;
}

/** Passos 3 a 5: remover duplicados, categorizar, marcar transferências e guardar. */
export async function guardarImportacao(
  lidos: MovimentoLido[],
  opcoes: { contaId: number; banco: Banco; ficheiro: string; pistas?: PistasProprias },
  db: MealheiroDB = dbPadrao,
): Promise<ResultadoImportacao> {
  const porCategorizarId = await categoriaDeSistema('por-categorizar', db);
  const transfId = await categoriaDeSistema('transferencias-proprias', db);
  const comissoesId = await categoriaDeSistema('comissoes', db);

  return db.transaction('rw', db.movimentos, db.importacoes, db.regras, async () => {
    const existentes = new Set((await db.movimentos.where('contaId').equals(opcoes.contaId).toArray()).map((m) => m.chave));
    const { novos, duplicados } = separarDuplicados(lidos, opcoes.contaId, existentes);
    const regras = await db.regras.toArray();
    // Regras aprendidas de transferências servem só de pista para encontrar pares
    const regrasCategoria = regras.filter((r) => !r.marcaTransferencia);

    const importacaoId = await db.importacoes.add({
      dataImportacao: new Date().toISOString(),
      ficheiro: opcoes.ficheiro,
      banco: opcoes.banco,
      contaId: opcoes.contaId,
      numMovimentos: novos.length,
      numDuplicados: duplicados,
    });

    const movimentos: Movimento[] = novos.map(({ transferenciaPropria, ...m }) => {
      const regra = encontrarRegra(m.descricao, regrasCategoria);
      const categoriaId = regra?.categoriaId ?? porCategorizarId;
      const transferencia = transferenciaPropria || categoriaId === transfId;
      return {
        ...m,
        comerciante: limparComerciante(m.descricao),
        categoriaId: transferencia ? transfId : categoriaId,
        contaId: opcoes.contaId,
        importacaoId,
        tipo: transferencia ? 'transferencia' : m.valor < 0 ? 'gasto' : 'rendimento',
      };
    });
    const ids = (await db.movimentos.bulkAdd(movimentos, { allKeys: true })) as number[];

    // Transferências entre as minhas contas: procurar pares com movimentos de outras contas ±3 dias
    const datas = movimentos.map((m) => m.data).sort();
    let transferencias = movimentos.filter((m) => m.tipo === 'transferencia').length;
    let transferenciasPorRever = 0;
    if (datas.length) {
      const de = deslocarDias(datas[0], -3);
      const ate = deslocarDias(datas[datas.length - 1], 3);
      const janela = (await db.movimentos.where('data').between(de, ate, true, true).toArray()).filter(
        (m) => m.tipo !== 'transferencia',
      );
      const aprendidos = regras.filter((r) => r.marcaTransferencia).map((r) => r.textoAProcurar);
      const pares = detetarTransferencias(
        janela.map((m) => ({ id: m.id!, contaId: m.contaId, data: m.data, valor: m.valor, descricao: m.descricao })),
        { ...opcoes.pistas, textosAprendidos: aprendidos },
      ).filter((p) => ids.includes(p.saidaId) || ids.includes(p.entradaId));

      for (const p of pares) {
        const porRever = p.confianca === 'duvida';
        await marcarPar(db, p.saidaId, p.entradaId, p.comissao, porRever, transfId, comissoesId);
        transferencias += ids.includes(p.saidaId) && ids.includes(p.entradaId) ? 2 : 1;
        if (porRever) transferenciasPorRever++;
      }
    }

    const porCategorizar = await db.movimentos
      .where('importacaoId')
      .equals(importacaoId)
      .filter((m) => m.categoriaId === porCategorizarId)
      .count();

    return { importacaoId, novos: novos.length, duplicados, porCategorizar, transferencias, transferenciasPorRever };
  });
}

async function marcarPar(
  db: MealheiroDB,
  saidaId: number,
  entradaId: number,
  comissao: number,
  porRever: boolean,
  transfId: number,
  comissoesId: number,
) {
  const saida = await db.movimentos.get(saidaId);
  // A diferença (comissão) fica como gasto em Comissões através de uma divisão do movimento de saída
  const divisoes = comissao > 0 && saida ? [
    { categoriaId: transfId, valor: Math.round((saida.valor + comissao) * 100) / 100 },
    { categoriaId: comissoesId, valor: -comissao },
  ] : undefined;
  await db.movimentos.update(saidaId, { tipo: 'transferencia', categoriaId: transfId, parTransferenciaId: entradaId, porRever, divisoes });
  await db.movimentos.update(entradaId, { tipo: 'transferencia', categoriaId: transfId, parTransferenciaId: saidaId, porRever });
}

function deslocarDias(iso: string, dias: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Desfazer uma importação: apaga os movimentos e liberta os pares de transferência. */
export async function desfazerImportacao(importacaoId: number, db: MealheiroDB = dbPadrao) {
  const porCategorizarId = await categoriaDeSistema('por-categorizar', db);
  await db.transaction('rw', db.movimentos, db.importacoes, async () => {
    const movs = await db.movimentos.where('importacaoId').equals(importacaoId).toArray();
    for (const m of movs) {
      if (m.parTransferenciaId) {
        const par = await db.movimentos.get(m.parTransferenciaId);
        if (par && par.importacaoId !== importacaoId) {
          await db.movimentos.update(par.id!, {
            tipo: par.valor < 0 ? 'gasto' : 'rendimento',
            categoriaId: porCategorizarId,
            parTransferenciaId: undefined,
            porRever: undefined,
            divisoes: undefined,
          });
        }
      }
    }
    await db.movimentos.where('importacaoId').equals(importacaoId).delete();
    await db.importacoes.delete(importacaoId);
  });
}
