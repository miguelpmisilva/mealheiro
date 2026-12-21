import type { Movimento } from '../domain/tipos';
import { arredondar } from '../importacao/normalizar';

// Os resumos calculam-se a partir dos movimentos; nada disto é guardado.

export interface Filtro {
  /** AAAA-MM */
  mes?: string;
  /** undefined = as duas contas juntas */
  contaId?: number;
}

/** Partes de um movimento que contam no resumo (respeitando divisões e transferências). */
export function partesQueContam(m: Movimento, transfId: number): Array<{ categoriaId: number; valor: number }> {
  if (m.tipo === 'transferencia') {
    // Só a comissão de uma transferência própria conta como gasto
    return (m.divisoes ?? []).filter((d) => d.categoriaId !== transfId);
  }
  return m.divisoes?.length ? m.divisoes : [{ categoriaId: m.categoriaId, valor: m.valor }];
}

export const mesDe = (data: string) => data.slice(0, 7);

export function mesAnterior(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

function filtrar(movs: Movimento[], f: Filtro) {
  return movs.filter((m) => (!f.mes || mesDe(m.data) === f.mes) && (f.contaId === undefined || m.contaId === f.contaId));
}

export interface ResumoMes {
  /** AAAA-MM, ou '' para todos os meses */
  mes: string;
  recebido: number;
  gasto: number; // positivo
  saldo: number;
  porCategoria: Map<number, number>; // gasto líquido por categoria (positivo = gastei)
  top5: Movimento[];
}

/** Resumo de um mês (ou de todos os meses, com mes = ''). */
export function resumoDoMes(movs: Movimento[], f: Filtro & { mes: string }, transfId: number): ResumoMes {
  const doMes = filtrar(movs, { ...f, mes: f.mes || undefined });
  let recebido = 0;
  let gasto = 0;
  const porCategoria = new Map<number, number>();
  for (const m of doMes) {
    for (const p of partesQueContam(m, transfId)) {
      if (p.valor > 0) recebido += p.valor;
      else gasto += -p.valor;
      if (p.valor < 0 || m.tipo === 'gasto') {
        // reembolsos dentro de uma categoria de gasto abatem ao gasto dessa categoria
        porCategoria.set(p.categoriaId, (porCategoria.get(p.categoriaId) ?? 0) - p.valor);
      }
    }
  }
  for (const [k, v] of porCategoria) porCategoria.set(k, arredondar(v));
  const top5 = doMes
    .filter((m) => m.tipo === 'gasto')
    .sort((a, b) => a.valor - b.valor)
    .slice(0, 5);
  return { mes: f.mes, recebido: arredondar(recebido), gasto: arredondar(gasto), saldo: arredondar(recebido - gasto), porCategoria, top5 };
}

/** Diferença por categoria face ao mês anterior (ex.: Restaurantes +35 €). */
export function compararComAnterior(atual: ResumoMes, anterior: ResumoMes) {
  const ids = new Set([...atual.porCategoria.keys(), ...anterior.porCategoria.keys()]);
  return [...ids]
    .map((categoriaId) => {
      const a = atual.porCategoria.get(categoriaId) ?? 0;
      const b = anterior.porCategoria.get(categoriaId) ?? 0;
      return { categoriaId, atual: a, anterior: b, diferenca: arredondar(a - b) };
    })
    .sort((x, y) => Math.abs(y.diferenca) - Math.abs(x.diferenca));
}

export function mesesComMovimentos(movs: Movimento[]) {
  return [...new Set(movs.map((m) => mesDe(m.data)))].sort();
}

/** Ecrã Evolução: entradas/saídas mês a mês, gasto por categoria e média mensal. */
export function evolucao(movs: Movimento[], contaId: number | undefined, transfId: number) {
  const meses = mesesComMovimentos(movs);
  const porMes = meses.map((mes) => resumoDoMes(movs, { mes, contaId }, transfId));
  const categorias = new Set(porMes.flatMap((r) => [...r.porCategoria.keys()]));
  const media = new Map<number, number>();
  for (const c of categorias) {
    const total = porMes.reduce((s, r) => s + (r.porCategoria.get(c) ?? 0), 0);
    media.set(c, arredondar(total / Math.max(1, porMes.length)));
  }
  return { meses, porMes, media };
}

// ---------- Saldos reais das contas ----------

const EPS = 0.005;
/**
 * Ordem real das linhas de uma conta: os extratos por ordem de datas e, dentro de cada um,
 * a ordem das linhas. (A data guardada é a data-valor, que às vezes salta para o dia seguinte,
 * por isso ordenar só por data pode trocar linhas e dar o saldo errado.)
 */
function ordemReal(daConta: Movimento[]) {
  const inicioDe = new Map<number, string>();
  for (const m of daConta) {
    const i = inicioDe.get(m.importacaoId);
    if (!i || m.data < i) inicioDe.set(m.importacaoId, m.data);
  }
  return [...daConta].sort(
    (a, b) =>
      inicioDe.get(a.importacaoId)!.localeCompare(inicioDe.get(b.importacaoId)!) ||
      a.importacaoId - b.importacaoId ||
      (a.id ?? 0) - (b.id ?? 0),
  );
}

/**
 * Dinheiro em cada conta segundo o extrato mais recente: o saldo da última linha.
 * É o mesmo número que o banco mostra no fim desse extrato.
 */
export function saldoNasContas(movs: Movimento[], contaIds: number[]) {
  return contaIds.map((contaId) => {
    const linhas = ordemReal(movs.filter((m) => m.contaId === contaId && m.saldo !== undefined));
    const ultimo = linhas[linhas.length - 1];
    const ultimaData = linhas.map((m) => m.data).sort().pop();
    return { contaId, saldo: ultimo?.saldo, data: ultimaData };
  });
}

export interface VerificacaoExtrato {
  importacaoId: number;
  contaId: number;
  /** Saldo antes do primeiro movimento e depois do último */
  abertura?: number;
  fecho?: number;
  primeiraData?: string;
  ultimaData?: string;
  /** Linhas em que saldo anterior + valor ≠ saldo (o leitor do PDF falhou nesta linha) */
  linhasQueNaoBatem: number;
}

/**
 * Confere cada extrato importado: linha a linha, o saldo anterior mais o valor tem de dar o saldo.
 * Depois confere a ligação entre extratos da mesma conta: a abertura de um tem de ser o fecho do anterior.
 * Se alguma coisa não bater, falta um extrato, há movimentos repetidos ou o leitor leu mal uma linha.
 */
export function verificarExtratos(movs: Movimento[]) {
  const porImportacao = new Map<number, Movimento[]>();
  for (const m of movs) {
    if (m.saldo === undefined) continue;
    porImportacao.set(m.importacaoId, [...(porImportacao.get(m.importacaoId) ?? []), m]);
  }
  const extratos: VerificacaoExtrato[] = [...porImportacao].map(([importacaoId, lista]) => {
    const linhas = [...lista].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    let linhasQueNaoBatem = 0;
    for (let i = 1; i < linhas.length; i++) {
      if (Math.abs(linhas[i - 1].saldo! + linhas[i].valor - linhas[i].saldo!) > EPS) linhasQueNaoBatem++;
    }
    const primeira = linhas[0];
    const ultima = linhas[linhas.length - 1];
    const datas = linhas.map((m) => m.data).sort();
    return {
      importacaoId,
      contaId: primeira.contaId,
      abertura: arredondar(primeira.saldo! - primeira.valor),
      fecho: ultima.saldo,
      primeiraData: datas[0],
      ultimaData: datas[datas.length - 1],
      linhasQueNaoBatem,
    };
  });
  // Ligação entre extratos da mesma conta, por ordem de datas
  const lacunas: Array<{ contaId: number; depoisDe: string; antesDe: string; diferenca: number }> = [];
  const contas = new Set(extratos.map((e) => e.contaId));
  for (const contaId of contas) {
    const daConta = extratos.filter((e) => e.contaId === contaId).sort((a, b) => a.primeiraData!.localeCompare(b.primeiraData!));
    for (let i = 1; i < daConta.length; i++) {
      const diferenca = arredondar(daConta[i].abertura! - daConta[i - 1].fecho!);
      if (Math.abs(diferenca) > EPS)
        lacunas.push({ contaId, depoisDe: daConta[i - 1].ultimaData!, antesDe: daConta[i].primeiraData!, diferenca });
    }
  }
  return { extratos, lacunas };
}

/**
 * Explica a diferença entre "entrou − saiu" e o que mudou nas contas:
 * o resto é dinheiro que foi para a poupança (negativo) ou veio de lá (positivo),
 * mais transferências entre as tuas contas quando vês só uma conta.
 */
export function movidoParaPoupanca(movs: Movimento[], f: Filtro, resumo: ResumoMes) {
  const total = filtrar(movs, { ...f, mes: f.mes || undefined }).reduce((s, m) => s + m.valor, 0);
  return arredondar(total - resumo.saldo);
}

/** Último dia de um mês AAAA-MM, como AAAA-MM-DD. */
export function fimDoMes(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  return `${mes}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`;
}

/** Dias no fim do mês sem movimentos que ainda contam como "normal" (a data-valor e meses calmos). */
const FOLGA_DIAS = 7;

/**
 * Contas cujos extratos não chegam ao fim do mês (ex.: ainda não há o extrato de dezembro).
 * Só conta as contas que já tinham movimentos antes ou durante esse mês.
 */
export function contasIncompletas(movs: Movimento[], mes: string, contaIds: number[]) {
  const ultimoDia = new Date(`${fimDoMes(mes)}T12:00:00Z`);
  ultimoDia.setUTCDate(ultimoDia.getUTCDate() - FOLGA_DIAS);
  const limite = ultimoDia.toISOString().slice(0, 10);
  const fim = fimDoMes(mes);
  return contaIds
    .map((contaId) => {
      const daConta = movs.filter((m) => m.contaId === contaId);
      const datas = daConta.map((m) => m.data).sort();
      // Uma conta que ficou a zero e sem mexer não esconde nada: é só uma conta parada
      const linhas = ordemReal(daConta.filter((m) => m.saldo !== undefined));
      const parada = linhas.length > 0 && Math.abs(linhas[linhas.length - 1].saldo!) < EPS;
      return { contaId, primeira: datas[0], ultima: datas[datas.length - 1], parada };
    })
    .filter((c) => c.ultima && c.primeira <= fim && ((c.ultima < limite && !c.parada) || c.primeira > `${mes}-08`))
    .map(({ contaId, primeira, ultima }) => ({ contaId, primeira, ultima }));
}

/** O último mês em que todas as contas estão completas (ou o último mês, se nenhum estiver). */
export function ultimoMesCompleto(movs: Movimento[], contaIds: number[]) {
  const meses = mesesComMovimentos(movs);
  for (let i = meses.length - 1; i >= 0; i--) {
    if (!contasIncompletas(movs, meses[i], contaIds).length) return meses[i];
  }
  return meses[meses.length - 1];
}

export interface GastoComerciante {
  comerciante: string;
  total: number; // positivo
  vezes: number;
}

/** Onde gastas mais: soma os gastos por comerciante (opcionalmente só de uma categoria). */
export function gastosPorComerciante(
  movs: Movimento[],
  f: Filtro & { categoriaId?: number },
  transfId: number,
): GastoComerciante[] {
  const mapa = new Map<string, GastoComerciante>();
  for (const m of filtrar(movs, { ...f, mes: f.mes || undefined })) {
    for (const p of partesQueContam(m, transfId)) {
      if (p.valor >= 0 || (f.categoriaId !== undefined && p.categoriaId !== f.categoriaId)) continue;
      const nome = m.comerciante || m.descricao;
      const atual = mapa.get(nome) ?? { comerciante: nome, total: 0, vezes: 0 };
      atual.total += -p.valor;
      atual.vezes += 1;
      mapa.set(nome, atual);
    }
  }
  return [...mapa.values()].map((g) => ({ ...g, total: arredondar(g.total) })).sort((a, b) => b.total - a.total);
}

/** Quantos movimentos contam em cada categoria no período. */
export function contarPorCategoria(movs: Movimento[], f: Filtro, transfId: number) {
  const conta = new Map<number, number>();
  for (const m of filtrar(movs, { ...f, mes: f.mes || undefined }))
    for (const p of partesQueContam(m, transfId)) conta.set(p.categoriaId, (conta.get(p.categoriaId) ?? 0) + 1);
  return conta;
}

/** Entradas por categoria (rendimentos), positivo. */
export function entradasPorCategoria(movs: Movimento[], f: Filtro, transfId: number) {
  const mapa = new Map<number, number>();
  for (const m of filtrar(movs, { ...f, mes: f.mes || undefined }))
    for (const p of partesQueContam(m, transfId))
      if (p.valor > 0 && m.tipo !== 'gasto') mapa.set(p.categoriaId, arredondar((mapa.get(p.categoriaId) ?? 0) + p.valor));
  return mapa;
}
