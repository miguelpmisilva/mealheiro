import type { MovimentoLido } from '../../domain/tipos';
import { arredondar, normalizarValor } from '../normalizar';

/**
 * Extrato em PDF da Revolut ("Extrato de EUR", gerado na app).
 *
 * É uma tabela em que o lado do dinheiro diz o sinal: coluna "Dinheiro retirado" = saída,
 * "Dinheiro recebido" = entrada. Por isso lê-se pelas posições (x, y) do texto, não por linhas.
 * Cada movimento começa com a data ("14 de jan. de" e "2026" na linha de baixo) e pode ter
 * linhas de detalhe por baixo ("Para:", "De:", "Referência:", "Cartão:").
 *
 * O PDF tem as operações da conta e depois as da "Poupança de Acesso Imediato".
 * Só se leem as da conta; as idas e vindas da poupança ficam como transferências próprias.
 */

export interface ItemPdf {
  x: number;
  y: number;
  s: string;
}

export interface ResultadoRevolutPdf {
  movimentos: MovimentoLido[];
  saldosQueNaoBatem: number;
  /** Nome do titular, como aparece no topo do extrato. */
  titular?: string;
}

const MESES: Record<string, string> = {
  jan: '01', fev: '02', mar: '03', abr: '04', mai: '05', jun: '06',
  jul: '07', ago: '08', set: '09', out: '10', nov: '11', dez: '12',
};
const RE_DATA = /^(\d{1,2}) de ([a-zç]{3})[a-zç]*\.? de$/i;
const RE_VALOR = /^-?\d{1,3}(?:\.\d{3})*,\d{2}€$/;
const DETALHE = /^((Para|De|Referência|Cartão|Taxa|Comissão|Revolut Rate|Montante|Juros brutos|Imposto retido|TANB ganho)\s*:|Poupanças criadas)/i;

export function eExtratoRevolut(paginas: ItemPdf[][]) {
  const texto = paginas[0]?.map((i) => i.s).join(' ') ?? '';
  return /Revolut Bank/i.test(texto) && /Extrato de/i.test(texto);
}

const linhaDe = (itens: ItemPdf[], y: number, tol = 2) => itens.filter((i) => Math.abs(i.y - y) <= tol);

export function lerExtratoRevolutPdf(paginas: ItemPdf[][]): ResultadoRevolutPdf {
  const movimentos: MovimentoLido[] = [];
  let seccao: 'conta' | 'poupanca' | undefined;
  let saldoAnterior: number | undefined;
  let saldosQueNaoBatem = 0;
  let titular: string | undefined;

  paginas.forEach((itensPagina, n) => {
    // Titular: primeira linha grande da primeira página, em maiúsculas
    if (n === 0) titular = itensPagina.find((i) => /^[A-ZÀ-Ý][A-ZÀ-Ý ]{5,}$/.test(i.s.trim()))?.s.trim();

    const itens = itensPagina.filter((i) => i.s.trim());
    // Rodapé: tudo abaixo de "Comunicar perda ou roubo" fica de fora
    const rodape = itens.find((i) => /^Comunicar perda/.test(i.s))?.y ?? 0;
    // Mudanças de secção (por ordem, de cima para baixo)
    const marcos = itens
      .filter((i) => /^Operações da conta/.test(i.s) || /^Operações de Poupança/.test(i.s))
      .map((i) => ({ y: i.y, seccao: /^Operações da conta/.test(i.s) ? ('conta' as const) : ('poupanca' as const) }));

    // Colunas, a partir do cabeçalho da tabela nesta página
    const xDesc = itens.find((i) => i.s === 'Descrição')?.x;
    const xRetirado = itens.find((i) => i.s === 'Dinheiro retirado')?.x;
    const xRecebido = itens.find((i) => i.s === 'Dinheiro recebido')?.x;
    const xSaldo = itens.find((i) => i.s === 'contabilístico')?.x;
    const yCabecalho = itens.find((i) => i.s === 'Lançamento')?.y;
    if (xDesc === undefined || xRetirado === undefined || xRecebido === undefined || xSaldo === undefined || yCabecalho === undefined) {
      if (marcos.length) seccao = marcos[marcos.length - 1].seccao;
      return;
    }
    const xData = Math.min(...itens.filter((i) => i.s === 'Data' || i.s === 'Lançamento').map((i) => i.x));

    const corpo = itens.filter((i) => i.y < yCabecalho - 2 && i.y > rodape + 2);
    const inicios = corpo
      .filter((i) => Math.abs(i.x - xData) < 5 && RE_DATA.test(i.s.trim()))
      .sort((a, b) => b.y - a.y);

    inicios.forEach((ini, k) => {
      // Em que secção estamos? (o último marco acima desta linha, ou o que vinha da página anterior)
      const marco = marcos.filter((m) => m.y > ini.y).sort((a, b) => a.y - b.y)[0];
      const seccaoAqui = marco?.seccao ?? seccao;
      const yFim = inicios[k + 1]?.y ?? rodape;
      const bloco = corpo.filter((i) => i.y <= ini.y + 2 && i.y > yFim + 2);

      const ano = bloco.find((i) => Math.abs(i.x - xData) < 5 && /^\d{4}$/.test(i.s.trim()) && i.y < ini.y)?.s.trim();
      const dataValor = bloco.find((i) => i.x > xData + 20 && i.x < xDesc - 5 && RE_DATA.test(i.s.trim()) && Math.abs(i.y - ini.y) <= 2);
      const anoValor = bloco.find((i) => i.x > xData + 20 && i.x < xDesc - 5 && /^\d{4}$/.test(i.s.trim()))?.s.trim();
      const usar = dataValor && anoValor ? { d: dataValor.s, a: anoValor } : { d: ini.s, a: ano };
      const m = usar.d.trim().match(RE_DATA);
      if (!m || !usar.a) return;
      const data = `${usar.a}-${MESES[m[2].toLowerCase()] ?? '01'}-${m[1].padStart(2, '0')}`;

      // Valores na linha da data
      let retirado = 0;
      let recebido = 0;
      let saldo: number | undefined;
      for (const i of linhaDe(bloco, ini.y)) {
        const s = i.s.trim();
        if (!RE_VALOR.test(s)) continue;
        if (i.x >= xSaldo - 8) saldo = normalizarValor(s);
        else if (i.x >= xRecebido - 8) recebido = normalizarValor(s);
        else if (i.x >= xRetirado - 8) retirado = normalizarValor(s);
      }
      const valor = arredondar(recebido - retirado);

      // Descrição: linhas da coluna "Descrição" até ao primeiro detalhe
      const linhasDesc = bloco
        .filter((i) => i.x >= xDesc - 3 && i.x < xRetirado - 5)
        .sort((a, b) => b.y - a.y || a.x - b.x);
      const titulo: string[] = [];
      for (const l of linhasDesc) {
        if (titulo.length && DETALHE.test(l.s.trim())) break;
        titulo.push(l.s.trim());
      }
      const descricao = titulo.join(' ').replace(/\s+/g, ' ');

      if (seccaoAqui !== 'conta') return;
      if (saldo !== undefined && saldoAnterior !== undefined && arredondar(saldoAnterior + valor) !== saldo) saldosQueNaoBatem++;
      if (saldo !== undefined) saldoAnterior = saldo;
      movimentos.push({ data, descricao, valor, saldo, transferenciaPropria: /Poupança de Acesso Imediato/i.test(descricao) || undefined });
    });

    if (marcos.length) seccao = marcos.sort((a, b) => a.y - b.y)[0].seccao; // a mais abaixo na página vale para a seguinte
  });

  return { movimentos, saldosQueNaoBatem, titular };
}
