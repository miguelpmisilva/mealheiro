import { db } from '../db/baseDados';
import type { Divisao, Movimento } from '../domain/tipos';
import { normalizarTexto } from '../importacao/normalizar';
import { limparComerciante } from './comerciante';
import { sugerirTextoRegra } from './regras';

/** Correção manual: muda a categoria de um movimento (passo 5 do fluxo). */
export async function mudarCategoria(m: Movimento, categoriaId: number, transfId: number) {
  const tipo = categoriaId === transfId ? 'transferencia' : m.valor < 0 ? 'gasto' : 'rendimento';
  await db.movimentos.update(m.id!, { categoriaId, tipo, divisoes: undefined });
}

/** Guarda a escolha como regra, para a próxima importação. Aplica-a também aos movimentos por categorizar. */
export async function criarRegra(texto: string, categoriaId: number, porCategorizarId: number) {
  const alvo = normalizarTexto(texto);
  if (!alvo) return;
  await db.regras.add({ textoAProcurar: alvo, categoriaId, prioridade: alvo.length + 100 });
  await db.movimentos
    .where('categoriaId')
    .equals(porCategorizarId)
    .filter((m) => normalizarTexto(m.descricao).includes(alvo))
    .modify({ categoriaId });
}

export { sugerirTextoRegra };

/** Revisão de transferências com dúvidas. */
export async function confirmarTransferencia(m: Movimento, transfId: number) {
  const ids = [m.id!, m.parTransferenciaId].filter((x): x is number => !!x);
  await db.transaction('rw', db.movimentos, db.regras, async () => {
    for (const id of ids) {
      const mv = await db.movimentos.get(id);
      await db.movimentos.update(id, { porRever: false });
      // Aprende: a descrição passa a ser pista de transferência própria
      const texto = normalizarTexto(limparComerciante(mv!.descricao));
      if (texto && !(await db.regras.where('textoAProcurar').equals(texto).filter((r) => !!r.marcaTransferencia).count()))
        await db.regras.add({ textoAProcurar: texto, categoriaId: transfId, prioridade: 0, marcaTransferencia: true });
    }
  });
}

export async function rejeitarTransferencia(m: Movimento, porCategorizarId: number) {
  const ids = [m.id!, m.parTransferenciaId].filter((x): x is number => !!x);
  for (const id of ids) {
    const mv = await db.movimentos.get(id);
    await db.movimentos.update(id, {
      tipo: mv!.valor < 0 ? 'gasto' : 'rendimento',
      categoriaId: porCategorizarId,
      parTransferenciaId: undefined,
      porRever: undefined,
      divisoes: undefined,
    });
  }
}

/** Divide um movimento por várias categorias (ex.: hipermercado: Supermercado + Casa). */
export async function guardarDivisao(m: Movimento, divisoes: Divisao[]) {
  // A categoria principal passa a ser a da maior parte, para as listas e filtros
  const maior = [...divisoes].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor))[0];
  await db.movimentos.update(m.id!, { divisoes, categoriaId: maior.categoriaId });
}

export async function desfazerDivisao(m: Movimento) {
  await db.movimentos.update(m.id!, { divisoes: undefined });
}
