import { describe, expect, it } from 'vitest';
import { normalizarData, normalizarValor } from '../src/importacao/normalizar';
import { limparComerciante } from '../src/categorizacao/comerciante';

describe('normalizar', () => {
  it('datas', () => {
    expect(normalizarData('05/11/2026')).toBe('2026-11-05');
    expect(normalizarData('5-1-26')).toBe('2026-01-05');
    expect(normalizarData('2026-11-05 14:32:01')).toBe('2026-11-05');
    expect(normalizarData(46000)).toBe('2025-12-09');
  });
  it('valores', () => {
    expect(normalizarValor('1.234,56')).toBe(1234.56);
    expect(normalizarValor('-12,30 €')).toBe(-12.3);
    expect(normalizarValor('1,234.56')).toBe(1234.56);
    expect(normalizarValor('-4.5')).toBe(-4.5);
    expect(normalizarValor('(10,00)')).toBe(-10);
  });
  it('comerciante limpo', () => {
    expect(limparComerciante('COMPRA 1234 PINGO DOCE LISBOA')).toBe('Pingo Doce');
    expect(limparComerciante('PAG. EDP COMERCIAL 123456')).toBe('EDP Comercial');
  });
});
