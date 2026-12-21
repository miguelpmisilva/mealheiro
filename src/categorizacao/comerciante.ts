import { normalizarTexto } from '../importacao/normalizar';

// "COMPRA 1234 PINGO DOCE LISBOA" → "Pingo Doce"

const PREFIXOS = [
  'TRANSFERENCIA IMEDIATA SEPA PARA', 'TRANSFERENCIA IMEDIATA INTRABANCARIA DE', 'TRANSFERENCIA IMEDIATA INTRABANCARIA PARA',
  'TRANSFERENCIA IMEDIATA SEPA', 'CARREGAMENTO COM APPLE PAY ATRAVES DE', 'CARREGAMENTO DE',
  'TRF CREDITO INTRAB BENEF DIFERENTES', 'TRF IMEDIATA', 'TRSF P', 'IPS', 'LEVANT',
  'COMPRA', 'COMPRAS', 'PAGAMENTO', 'PAG', 'PAG.', 'DD', 'DEB', 'DEBITO', 'DEBITO DIRETO',
  'TRF', 'TRANSF', 'TRANSFERENCIA', 'MB WAY', 'MBWAY', 'CARTAO', 'CARD', 'POS', 'TPA', 'CONTACTLESS',
];

const LOCAIS = [
  'LISBOA', 'PORTO', 'COIMBRA', 'BRAGA', 'AVEIRO', 'FARO', 'SETUBAL', 'AMADORA', 'ODIVELAS',
  'OEIRAS', 'CASCAIS', 'SINTRA', 'LOURES', 'ALMADA', 'MATOSINHOS', 'GAIA', 'MAIA', 'LEIRIA',
  'EVORA', 'VISEU', 'FUNCHAL', 'PT', 'PRT', 'POR', 'PORTUGAL',
];

const SIGLAS = new Set(['EDP', 'MEO', 'NOS', 'BP', 'CTT', 'IKEA', 'HBO', 'TVDE', 'EPAL', 'CP']);

export function limparComerciante(descricao: string): string {
  let s = normalizarTexto(descricao);
  // códigos, referências e datas
  s = s.replace(/\b\d{2}[/-]\d{2}([/-]\d{2,4})?\b/g, ' ');
  s = s.replace(/\*+\d+/g, ' ');
  // Códigos e referências: palavras em que pelo menos 40 % são algarismos (ex.: R3100000001, BK10000, P10000)
  s = s.replace(/\b[A-Z0-9]*\d[A-Z0-9]*\b/g, (w) => ((w.match(/\d/g)?.length ?? 0) / w.length >= 0.4 ? ' ' : w));
  s = s.replace(/\.COM\b/g, ' ');
  s = s.replace(/[^A-Z&' ]/g, ' ').replace(/\s+/g, ' ').trim();

  let palavras = s.split(' ').filter(Boolean);
  let mudou = true;
  while (mudou && palavras.length > 1) {
    mudou = false;
    for (const p of PREFIXOS) {
      const pp = p.split(' ');
      if (pp.every((w, i) => palavras[i] === w) && palavras.length > pp.length) {
        palavras = palavras.slice(pp.length);
        mudou = true;
      }
    }
  }
  while (palavras.length > 1 && LOCAIS.includes(palavras[palavras.length - 1])) palavras.pop();

  const nome = palavras.join(' ');
  if (!nome) return descricao.trim();
  return nome
    .split(' ')
    .map((w) => (SIGLAS.has(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ');
}
