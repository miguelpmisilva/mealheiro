// Passo 2 do fluxo: datas em AAAA-MM-DD e valores em euros com sinal (negativo = gasto).

/** Aceita DD-MM-AAAA, DD/MM/AAAA, AAAA-MM-DD, "AAAA-MM-DD HH:MM:SS" e números de série do Excel. */
export function normalizarData(entrada: string | number | Date): string {
  if (entrada instanceof Date) return isoLocal(entrada);
  if (typeof entrada === 'number') {
    // Data de série do Excel (dias desde 1899-12-30)
    const ms = Math.round((entrada - 25569) * 86400 * 1000);
    return new Date(ms).toISOString().slice(0, 10);
  }
  const s = entrada.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  throw new Error(`Data não reconhecida: "${entrada}"`);
}

function isoLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Converte "1.234,56", "-12,30 €", "1,234.56", "12.3" ou números para número.
 * Deteta o separador decimal pela última vírgula/ponto.
 */
export function normalizarValor(entrada: string | number): number {
  if (typeof entrada === 'number') return arredondar(entrada);
  let s = entrada.replace(/[€\s\u00a0]|EUR/gi, '');
  const negativo = /^\(.*\)$/.test(s) || s.startsWith('-') || s.endsWith('-');
  s = s.replace(/[()+-]/g, '');
  const ultimaVirgula = s.lastIndexOf(',');
  const ultimoPonto = s.lastIndexOf('.');
  if (ultimaVirgula > ultimoPonto) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  if (!Number.isFinite(n) || s === '') throw new Error(`Valor não reconhecido: "${entrada}"`);
  return arredondar(negativo ? -n : n);
}

export function arredondar(n: number) {
  return Math.round(n * 100) / 100;
}

/** Maiúsculas, sem acentos e com espaços simples: base para comparar descrições. */
export function normalizarTexto(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}
