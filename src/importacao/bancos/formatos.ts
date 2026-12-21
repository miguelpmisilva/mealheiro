import type { Banco, MovimentoLido } from '../../domain/tipos';
import { normalizarData, normalizarTexto, normalizarValor } from '../normalizar';

/**
 * Reconhece o formato de cada banco pelas colunas do cabeçalho.
 * Os formatos exatos do Moey e da Revolut ainda são uma questão em aberto:
 * quando tivermos extratos reais, ajustamos os nomes das colunas aqui.
 */
export interface FormatoBanco {
  banco: Banco;
  data: string[];
  descricao: string[];
  /** Coluna única com sinal… */
  valor?: string[];
  /** …ou duas colunas separadas (débito/crédito). */
  debito?: string[];
  credito?: string[];
  saldo?: string[];
  comissao?: string[];
  /** Coluna de estado: só contam as linhas com um destes valores. */
  estado?: { colunas: string[]; aceites: string[] };
}

export const FORMATOS: Record<Banco, FormatoBanco> = {
  // Export CSV da app Revolut (inglês ou português)
  revolut: {
    banco: 'revolut',
    data: ['Completed Date', 'Data de conclusão', 'Started Date', 'Data de início'],
    descricao: ['Description', 'Descrição'],
    valor: ['Amount', 'Montante', 'Valor'],
    comissao: ['Fee', 'Comissão', 'Taxa'],
    saldo: ['Balance', 'Saldo'],
    estado: { colunas: ['State', 'Estado'], aceites: ['COMPLETED', 'CONCLUIDO', 'CONCLUIDA'] },
  },
  // Moey (Crédito Agrícola): palpite inicial com os nomes habituais em PT
  moey: {
    banco: 'moey',
    data: ['Data Movimento', 'Data mov.', 'Data', 'Data Valor', 'Data valor'],
    descricao: ['Descrição', 'Descricao', 'Descritivo', 'Movimento'],
    valor: ['Montante', 'Valor', 'Montante (EUR)', 'Importância'],
    debito: ['Débito', 'Debito'],
    credito: ['Crédito', 'Credito'],
    saldo: ['Saldo', 'Saldo Contabilístico', 'Saldo disponível'],
  },
};

function achaColuna(cabecalho: string[], nomes?: string[]) {
  if (!nomes) return -1;
  const norm = cabecalho.map(normalizarTexto);
  for (const n of nomes) {
    const i = norm.indexOf(normalizarTexto(n));
    if (i >= 0) return i;
  }
  return -1;
}

/** Procura a linha de cabeçalho (os extratos às vezes têm linhas de título antes). */
export function acharCabecalho(linhas: unknown[][], formato: FormatoBanco) {
  for (let i = 0; i < Math.min(linhas.length, 30); i++) {
    const cab = linhas[i].map((c) => String(c ?? ''));
    if (achaColuna(cab, formato.data) >= 0 && achaColuna(cab, formato.descricao) >= 0) return i;
  }
  return -1;
}

export function reconhecerBanco(linhas: unknown[][]): Banco | undefined {
  for (const f of [FORMATOS.revolut, FORMATOS.moey]) {
    const i = acharCabecalho(linhas, f);
    if (i < 0) continue;
    const cab = linhas[i].map((c) => String(c ?? ''));
    if (f.banco === 'revolut' && achaColuna(cab, ['Product', 'Produto']) < 0) continue;
    return f.banco;
  }
  return undefined;
}

/** Converte uma tabela (linhas × colunas, de CSV ou Excel) em movimentos normalizados. */
export function lerTabela(linhas: unknown[][], banco: Banco): MovimentoLido[] {
  const f = FORMATOS[banco];
  const iCab = acharCabecalho(linhas, f);
  if (iCab < 0) throw new Error(`Não encontrei as colunas de data e descrição de um extrato ${banco}.`);
  const cab = linhas[iCab].map((c) => String(c ?? ''));
  const col = {
    data: achaColuna(cab, f.data),
    desc: achaColuna(cab, f.descricao),
    valor: achaColuna(cab, f.valor),
    deb: achaColuna(cab, f.debito),
    cred: achaColuna(cab, f.credito),
    saldo: achaColuna(cab, f.saldo),
    comissao: achaColuna(cab, f.comissao),
    estado: achaColuna(cab, f.estado?.colunas),
  };
  if (col.valor < 0 && (col.deb < 0 || col.cred < 0)) throw new Error('Não encontrei a coluna do valor.');

  const out: MovimentoLido[] = [];
  for (const linha of linhas.slice(iCab + 1)) {
    const cel = (i: number) => (i >= 0 ? linha[i] : undefined);
    const dataBruta = cel(col.data);
    if (dataBruta === undefined || dataBruta === null || String(dataBruta).trim() === '') continue;
    if (col.estado >= 0 && f.estado) {
      const e = normalizarTexto(String(cel(col.estado) ?? ''));
      if (!f.estado.aceites.includes(e)) continue; // ex.: REVERTED, PENDING
    }
    const vazio = (v: unknown) => v === undefined || v === null || String(v).trim() === '';
    let valor: number;
    if (col.valor >= 0 && !vazio(cel(col.valor))) valor = normalizarValor(cel(col.valor) as string | number);
    else {
      const d = vazio(cel(col.deb)) ? 0 : Math.abs(normalizarValor(cel(col.deb) as string | number));
      const c = vazio(cel(col.cred)) ? 0 : Math.abs(normalizarValor(cel(col.cred) as string | number));
      valor = c - d;
    }
    // Na Revolut a comissão vem à parte: a saída real é valor - comissão
    if (col.comissao >= 0 && !vazio(cel(col.comissao))) valor -= Math.abs(normalizarValor(cel(col.comissao) as string | number));
    out.push({
      data: normalizarData(dataBruta as string | number),
      descricao: String(cel(col.desc) ?? '').trim(),
      valor: Math.round(valor * 100) / 100,
      saldo: vazio(cel(col.saldo)) ? undefined : normalizarValor(cel(col.saldo) as string | number),
    });
  }
  return out;
}
