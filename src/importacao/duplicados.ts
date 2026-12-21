import type { MovimentoLido } from '../domain/tipos';
import { normalizarTexto } from './normalizar';

/**
 * Passo 3: o mesmo movimento (mesma data, valor e descrição, na mesma conta) só conta uma vez.
 * Quando o extrato traz o saldo depois do movimento, entra também na chave: assim duas compras
 * iguais no mesmo dia que aparecem em extratos de meses diferentes não se anulam.
 */
export function chaveMovimento(m: MovimentoLido, contaId: number) {
  const saldo = m.saldo === undefined ? '' : `|${m.saldo.toFixed(2)}`;
  return `${contaId}|${m.data}|${m.valor.toFixed(2)}|${normalizarTexto(m.descricao)}${saldo}`;
}

/**
 * Separa novos de duplicados, comparando com as chaves já guardadas e dentro do próprio ficheiro.
 * Movimentos iguais no mesmo ficheiro (ex.: dois cafés iguais no mesmo dia) recebem um sufixo #2, #3…
 * para não serem tratados como duplicados entre si.
 */
export function separarDuplicados(lidos: MovimentoLido[], contaId: number, existentes: Set<string>) {
  const novos: Array<MovimentoLido & { chave: string }> = [];
  let duplicados = 0;
  const contagem = new Map<string, number>();
  for (const m of lidos) {
    const base = chaveMovimento(m, contaId);
    const n = (contagem.get(base) ?? 0) + 1;
    contagem.set(base, n);
    const chave = n === 1 ? base : `${base}#${n}`;
    if (existentes.has(chave)) duplicados++;
    else novos.push({ ...m, chave });
  }
  return { novos, duplicados };
}
