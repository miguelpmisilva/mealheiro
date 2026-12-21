import { describe, expect, it } from 'vitest';
import { encontrarRegra } from '../src/categorizacao/regras';
import { separarDuplicados } from '../src/importacao/duplicados';

describe('regras', () => {
  const regras = [
    { id: 1, textoAProcurar: 'UBER', categoriaId: 5, prioridade: 4 },
    { id: 2, textoAProcurar: 'UBER EATS', categoriaId: 4, prioridade: 9 },
    { id: 3, textoAProcurar: 'NOS ', categoriaId: 2, prioridade: 3 },
  ];
  it('a mais específica ganha', () => {
    expect(encontrarRegra('Uber Eats Lisboa', regras)?.categoriaId).toBe(4);
    expect(encontrarRegra('UBER *TRIP', regras)?.categoriaId).toBe(5);
  });
  it('palavra inteira e sem regra', () => {
    expect(encontrarRegra('DD NOS COMUNICACOES', regras)?.categoriaId).toBe(2);
    expect(encontrarRegra('NOSSA LOJA', regras)).toBeUndefined();
  });
});

describe('duplicados', () => {
  it('ignora o que já existe e mantém iguais no mesmo ficheiro', () => {
    const cafe = { data: '2026-11-01', descricao: 'CAFE', valor: -0.8 };
    const r1 = separarDuplicados([cafe, cafe], 1, new Set());
    expect(r1.novos).toHaveLength(2);
    const r2 = separarDuplicados([cafe, cafe, { ...cafe, data: '2026-11-02' }], 1, new Set(r1.novos.map((n) => n.chave)));
    expect(r2.duplicados).toBe(2);
    expect(r2.novos).toHaveLength(1);
  });
});
