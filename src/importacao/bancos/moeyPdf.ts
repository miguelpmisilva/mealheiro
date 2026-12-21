import type { MovimentoLido } from '../../domain/tipos';
import { normalizarData, normalizarValor, arredondar } from '../normalizar';

/**
 * Extrato mensal do Moey em PDF.
 *
 * Cada movimento é uma linha assim (o sinal vem depois do valor):
 *   04-01-2026 / 02-01-2026  COMPRA BK EULLISBOA 4000001   3,54 -   12,39
 *   DATA LANÇAMENTO / DATA VALOR   DESCRIÇÃO   MOVIMENTO (+/-)   SALDO
 * Nomes compridos continuam na linha de baixo (ex.: "Trf imediata JOAO ..." + "SILVA").
 *
 * O PDF tem duas secções: "CONTA MOEY" (a conta à ordem) e "CONTA POUPANÇA" (os objetivos/cofres).
 * Só se lê a conta à ordem; as idas e vindas da poupança ("Trsf.p/<objetivo>" e "Levant <objetivo>")
 * ficam marcadas como transferências próprias, para não contarem como gasto nem rendimento.
 */

const RE_MOV =
  /^(\d{2}[-/.]\d{2}[-/.]\d{4}) \/ (\d{2}[-/.]\d{2}[-/.]\d{4}) (.+?) (\d{1,3}(?:\.\d{3})*,\d{2}) ([+-]) (-?\d{1,3}(?:\.\d{3})*,\d{2})( -)?$/;
const RE_CONTINUACAO = /^[A-ZÀ-Ý][A-ZÀ-Ý' .-]*$/;

export interface ResultadoMoeyPdf {
  movimentos: MovimentoLido[];
  /** Movimentos cujo saldo não bate com o anterior (sinal de leitura errada). */
  saldosQueNaoBatem: number;
  /** Nome do titular (linha a seguir a "Nome / Name"). */
  titular?: string;
}

export function eExtratoMoey(linhas: string[]) {
  return linhas.some((l) => /CONTA MOEY \/ MOEY ACCOUNT/.test(l));
}

export function lerExtratoMoeyPdf(linhas: string[]): ResultadoMoeyPdf {
  const movimentos: MovimentoLido[] = [];
  let seccao: 'conta' | 'poupanca' | undefined;
  let ultimo: MovimentoLido | undefined;
  let saldoAnterior: number | undefined;
  let saldosQueNaoBatem = 0;
  const iNome = linhas.findIndex((l) => /^Nome \/ Name/.test(l.trim()));
  const titular = iNome >= 0
    ? linhas.slice(iNome + 1, iNome + 4).map((l) => l.replace(/\d{2}[-/.]\d{2}[-/.]\d{4}/g, '').trim()).find((l) => /^[A-ZÀ-Ý][A-ZÀ-Ý ]{5,}$/.test(l))
    : undefined;

  for (const bruta of linhas) {
    const l = bruta.trim().replace(/\s+/g, ' ');
    if (/^CONTA MOEY \//.test(l)) { seccao = 'conta'; ultimo = undefined; continue; }
    if (/^CONTA POUPAN/.test(l)) { seccao = 'poupanca'; ultimo = undefined; continue; }
    if (seccao !== 'conta') continue;

    const m = l.match(RE_MOV);
    if (m) {
      const valor = normalizarValor(m[4]) * (m[5] === '-' ? -1 : 1);
      const saldo = normalizarValor(m[6]) * (m[7] ? -1 : 1); // aceita "-0,21" e "0,21 -"
      if (saldoAnterior !== undefined && arredondar(saldoAnterior + valor) !== saldo) saldosQueNaoBatem++;
      saldoAnterior = saldo;
      const descricao = m[3].trim();
      ultimo = {
        // Data valor = quando a compra foi feita (a data de lançamento pode vir dias depois)
        data: normalizarData(m[2]),
        descricao,
        valor: arredondar(valor),
        saldo,
        transferenciaPropria: eMovimentoDePoupanca(descricao, valor),
      };
      movimentos.push(ultimo);
      continue;
    }
    // Continuação do nome na linha seguinte (só letras, logo a seguir a um movimento)
    if (ultimo && RE_CONTINUACAO.test(l) && l.length <= 60) {
      ultimo.descricao = `${ultimo.descricao} ${l}`;
      continue;
    }
    ultimo = undefined;
  }
  return { movimentos, saldosQueNaoBatem, titular };
}

/** "Trsf.p/Main Goal" (saída) e "Levant Main Goal" (entrada, sem códigos) são idas e vindas da poupança. */
export function eMovimentoDePoupanca(descricao: string, valor: number) {
  if (/^trsf\.p\//i.test(descricao) && valor < 0) return true;
  if (/^levant /i.test(descricao) && valor > 0 && !/\d/.test(descricao)) return true;
  return false;
}
