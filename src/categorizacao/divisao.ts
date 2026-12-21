import type { Divisao } from '../domain/tipos';
import { arredondar } from '../importacao/normalizar';

export interface ParteEditada {
  categoriaId: number;
  /** Valor sem sinal, como o utilizador escreve (ex.: 12,50). */
  valor: number;
}

/** Quanto falta distribuir (pode ser negativo se passou do total). */
export function falta(total: number, partes: ParteEditada[]) {
  return arredondar(Math.abs(total) - partes.reduce((s, p) => s + (p.valor || 0), 0));
}

/**
 * Valida e converte as partes do ecrã numa divisão guardável (com o sinal do movimento).
 * Devolve uma mensagem de erro em texto simples quando não é válida.
 */
export function construirDivisao(total: number, partes: ParteEditada[]): { divisoes: Divisao[] } | { erro: string } {
  const usadas = partes.filter((p) => p.valor > 0);
  if (usadas.length < 2) return { erro: 'Indica pelo menos duas partes com valor.' };
  if (usadas.some((p) => !p.categoriaId)) return { erro: 'Escolhe a categoria de cada parte.' };
  const f = falta(total, usadas);
  if (f !== 0) return { erro: f > 0 ? `Faltam distribuir ${f.toFixed(2).replace('.', ',')} €.` : `As partes passam o total em ${(-f).toFixed(2).replace('.', ',')} €.` };
  // Junta partes da mesma categoria
  const porCategoria = new Map<number, number>();
  for (const p of usadas) porCategoria.set(p.categoriaId, arredondar((porCategoria.get(p.categoriaId) ?? 0) + p.valor));
  if (porCategoria.size < 2) return { erro: 'As partes têm de ter categorias diferentes.' };
  const sinal = total < 0 ? -1 : 1;
  return { divisoes: [...porCategoria].map(([categoriaId, v]) => ({ categoriaId, valor: arredondar(sinal * v) })) };
}
