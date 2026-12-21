import type { Regra } from '../domain/tipos';
import { normalizarTexto } from '../importacao/normalizar';

/**
 * Passo 4 do fluxo: aplica as regras guardadas.
 * Ganha a regra de maior prioridade; em empate, a de texto mais longo (mais específica).
 * Devolve undefined quando nenhuma regra apanha (fica "Por categorizar").
 */
export function encontrarRegra(descricao: string, regras: Regra[]): Regra | undefined {
  const texto = ` ${normalizarTexto(descricao)} `;
  let melhor: Regra | undefined;
  for (const r of regras) {
    const alvo = normalizarTexto(r.textoAProcurar);
    if (!alvo) continue;
    // as regras com espaço no fim (ex.: "NOS ") só apanham a palavra inteira
    const procura = r.textoAProcurar.endsWith(' ') ? ` ${alvo} ` : alvo;
    if (!texto.includes(procura)) continue;
    if (!melhor || compara(r, melhor) > 0) melhor = r;
  }
  return melhor;
}

function compara(a: Regra, b: Regra) {
  if (a.prioridade !== b.prioridade) return a.prioridade - b.prioridade;
  return a.textoAProcurar.trim().length - b.textoAProcurar.trim().length;
}

/** Ao corrigir um movimento, propõe o texto da nova regra a partir do comerciante limpo. */
export function sugerirTextoRegra(comerciante: string) {
  return normalizarTexto(comerciante);
}
