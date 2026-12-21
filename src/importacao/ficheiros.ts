import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { MovimentoLido } from '../domain/tipos';
import { normalizarData, normalizarValor } from './normalizar';

// Passo 1: ler CSV, Excel ou PDF para uma tabela de linhas × colunas.

export type TipoFicheiro = 'csv' | 'excel' | 'pdf';

export function tipoDoFicheiro(nome: string): TipoFicheiro {
  const ext = nome.toLowerCase().split('.').pop();
  if (ext === 'csv' || ext === 'txt') return 'csv';
  if (ext === 'xlsx' || ext === 'xls') return 'excel';
  if (ext === 'pdf') return 'pdf';
  throw new Error(`Formato não suportado: .${ext}`);
}

export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^\uFEFF/, '');
  const r = Papa.parse<string[]>(limpo, { skipEmptyLines: true, delimiter: detetarSeparador(limpo) });
  return r.data;
}

/** Os extratos PT usam muitas vezes ";" (porque a vírgula é decimal) e têm linhas de título antes. */
function detetarSeparador(texto: string) {
  const amostra = texto.split(/\r?\n/).slice(0, 30).join('\n');
  const contar = (c: string) => amostra.split(c).length - 1;
  return [';', '\t', ','].reduce((a, b) => (contar(b) > contar(a) ? b : a));
}

export function lerExcel(dados: ArrayBuffer): unknown[][] {
  const livro = XLSX.read(dados, { type: 'array', cellDates: true });
  const folha = livro.Sheets[livro.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(folha, { header: 1, raw: true, defval: '' });
}

/** Extrai o texto de um PDF com a posição de cada pedaço, página a página. */
export async function itensDoPdf(dados: ArrayBuffer): Promise<Array<Array<{ x: number; y: number; s: string }>>> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: dados }).promise;
  const paginas = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const conteudo = await (await doc.getPage(p)).getTextContent();
    // Ignora texto rodado (ex.: códigos de controlo escritos na vertical, na margem)
    paginas.push(
      conteudo.items.flatMap((it) =>
        'str' in it && it.str.trim() && Math.abs(it.transform[1]) < 0.01 && it.transform[0] > 0
          ? [{ x: it.transform[4], y: it.transform[5], s: it.str }]
          : [],
      ),
    );
  }
  return paginas;
}

/** Linhas de texto de um PDF (pedaços agrupados por altura). */
export function linhasDasPaginas(paginas: Array<Array<{ x: number; y: number; s: string }>>) {
  return paginas.flatMap((itens) => agruparLinhas(itens));
}

/**
 * Junta os pedaços de texto de uma página em linhas. Pedaços da mesma linha podem ter alturas
 * ligeiramente diferentes, por isso agrupa-se com uma tolerância de 2 pontos.
 */
export function agruparLinhas(itens: Array<{ x: number; y: number; s: string }>, tolerancia = 2): string[] {
  const ordenados = [...itens].sort((a, b) => b.y - a.y);
  const linhas: Array<{ y: number; itens: typeof itens }> = [];
  for (const it of ordenados) {
    const atual = linhas[linhas.length - 1];
    if (atual && Math.abs(atual.y - it.y) <= tolerancia) atual.itens.push(it);
    else linhas.push({ y: it.y, itens: [it] });
  }
  return linhas.map((l) => l.itens.sort((a, b) => a.x - b.x).map((i) => i.s).join(' '));
}

const RE_LINHA_PDF =
  /^(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}-\d{2}-\d{2})(?:\s+(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}))?\s+(.+?)\s+(-?[\d.\s]*\d,\d{2}|-?[\d,]*\d\.\d{2})\s*€?(?:\s+(-?[\d.\s]*\d,\d{2}|-?[\d,]*\d\.\d{2})\s*€?)?$/;

/**
 * Interpreta linhas de PDF do tipo "DATA [DATA VALOR] DESCRIÇÃO VALOR [SALDO]".
 * Se houver saldo, o sinal do valor é deduzido da variação do saldo (muitos PDFs não mostram o sinal).
 */
export function lerLinhasPdf(linhas: string[]): MovimentoLido[] {
  const out: MovimentoLido[] = [];
  let saldoAnterior: number | undefined;
  for (const l of linhas) {
    const m = l.trim().match(RE_LINHA_PDF);
    if (!m) continue;
    let valor = normalizarValor(m[3]);
    const saldo = m[4] ? normalizarValor(m[4]) : undefined;
    if (saldo !== undefined && saldoAnterior !== undefined) {
      const delta = Math.round((saldo - saldoAnterior) * 100) / 100;
      if (Math.abs(Math.abs(delta) - Math.abs(valor)) < 0.005) valor = delta;
    }
    if (saldo !== undefined) saldoAnterior = saldo;
    out.push({ data: normalizarData(m[1]), descricao: m[2].trim(), valor, saldo });
  }
  return out;
}
