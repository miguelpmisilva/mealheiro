import { describe, expect, it } from 'vitest';
import { eExtratoMoey, lerExtratoMoeyPdf } from '../src/importacao/bancos/moeyPdf';
import { agruparLinhas } from '../src/importacao/ficheiros';
import { limparComerciante } from '../src/categorizacao/comerciante';
import { contemNome } from '../src/transferencias/detetar';

// Linhas como o pdf.js as devolve de um extrato Moey (dados inventados)
const LINHAS = [
  'Nome / Name Data de Emissão',
  'CONTA MOEY / MOEY ACCOUNT',
  'DATA LANÇAMENTO / DATA VALOR DESCRIÇÃO MOVIMENTOS (+/-) SALDO CONTABILÍSTICO',
  '01-01-2026 / 30-12-2025 COMPRA MEU SUPER FOZ 4000001 12,92 - 187,08',
  '01-01-2026 / 01-01-2026 IPS/R3100000001-JOAO SILVA 5,80 + 192,88',
  '01-01-2026 / 01-01-2026 Trsf.p/Main Goal 5,80 - 187,08',
  '02-01-2026 / 02-01-2026 Levant Main Goal 5,80 + 192,88',
  '05-01-2026 / 05-01-2026 LEVANT Avenida Repu 1000001/01 20,00 - 172,88',
  '08-01-2026 / 08-01-2026 Trf crédito intrab benef diferentes ANA',
  'ZXXXX000',
  '08-01-2026 / 08-01-2026 Trf crédito intrab benef diferentes MARIA 14,00 - 158,88',
  'CRISTINA SOUSA',
  '19/05/2026 / 17/05/2026 COMPRA GALP P10000 LI 4000001 159,09 - -0,21',
  '20/05/2026 / 20/05/2026 IPS/R3100000002-ORDENADO 1.200,00 + 1.199,79',
  'SALDO FINAL 1.199,79',
  'CONTA POUPANÇA / SAVINGS',
  '01-01-2026 / 01-01-2026 TRSF.P/MAIN GOAL 5,80 + 5,80',
];

describe('extrato Moey em PDF', () => {
  const r = lerExtratoMoeyPdf(LINHAS);
  it('reconhece o extrato', () => expect(eExtratoMoey(LINHAS)).toBe(true));
  it('lê os movimentos da conta à ordem e ignora a secção da poupança', () => {
    expect(r.movimentos).toHaveLength(8);
    expect(r.saldosQueNaoBatem).toBe(0);
    expect(r.movimentos[0]).toMatchObject({ data: '2025-12-30', valor: -12.92, saldo: 187.08 });
    expect(r.movimentos[7]).toMatchObject({ data: '2026-05-20', valor: 1200, saldo: 1199.79 });
    expect(r.movimentos[6].saldo).toBe(-0.21);
  });
  it('junta nomes partidos em duas linhas', () => {
    expect(r.movimentos[5].descricao).toBe('Trf crédito intrab benef diferentes MARIA CRISTINA SOUSA');
  });
  it('marca as idas e vindas da poupança, mas não os levantamentos no multibanco', () => {
    expect(r.movimentos.map((m) => !!m.transferenciaPropria)).toEqual([false, false, true, true, false, false, false, false]);
  });
  it('limpa as descrições do Moey', () => {
    expect(limparComerciante('IPS/R3100000001-JOAO SILVA')).toBe('Joao Silva');
    expect(limparComerciante('Trf crédito intrab benef diferentes MARIA CRISTINA SOUSA')).toBe('Maria Cristina Sousa');
    expect(limparComerciante('COMPRA MEU SUPER FOZ 4000001')).toBe('Meu Super Foz');
  });
});

describe('ler PDFs', () => {
  it('agrupa linhas com alturas ligeiramente diferentes', () => {
    expect(agruparLinhas([{ x: 200, y: 100.4, s: 'B' }, { x: 10, y: 100, s: 'A' }, { x: 10, y: 88, s: 'C' }])).toEqual(['A B', 'C']);
  });
  it('reconhece o meu nome mesmo cortado', () => {
    expect(contemNome('IPS/R3150550053-ANA SOUSA E', 'Ana Sousa e Silva')).toBe(true);
    expect(contemNome('TRF IMEDIATA RUI SOUSA E SILVA', 'Ana Sousa e Silva')).toBe(false);
  });
});
