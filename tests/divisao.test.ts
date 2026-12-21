import { describe, expect, it } from 'vitest';
import { construirDivisao, falta } from '../src/categorizacao/divisao';
import { resumoDoMes } from '../src/resumos/calculos';
import type { Movimento } from '../src/domain/tipos';

describe('dividir um movimento', () => {
  it('converte as partes com o sinal do gasto', () => {
    expect(falta(-60, [{ categoriaId: 3, valor: 40 }])).toBe(20);
    expect(construirDivisao(-60, [{ categoriaId: 3, valor: 40 }, { categoriaId: 2, valor: 20 }])).toEqual({
      divisoes: [{ categoriaId: 3, valor: -40 }, { categoriaId: 2, valor: -20 }],
    });
  });
  it('recusa divisões que não batem certo', () => {
    expect(construirDivisao(-60, [{ categoriaId: 3, valor: 40 }, { categoriaId: 2, valor: 10 }])).toEqual({ erro: 'Faltam distribuir 10,00 €.' });
    expect(construirDivisao(-60, [{ categoriaId: 3, valor: 60 }])).toHaveProperty('erro');
    expect(construirDivisao(-60, [{ categoriaId: 3, valor: 30 }, { categoriaId: 3, valor: 30 }])).toHaveProperty('erro');
    expect(construirDivisao(-60, [{ categoriaId: 3, valor: 30 }, { categoriaId: 0, valor: 30 }])).toHaveProperty('erro');
  });
  it('o resumo conta cada parte na sua categoria', () => {
    const m: Movimento = {
      id: 1, data: '2026-11-10', descricao: 'CONTINENTE', comerciante: 'Continente', valor: -60, categoriaId: 3,
      contaId: 1, importacaoId: 1, tipo: 'gasto', chave: 'x', divisoes: [{ categoriaId: 3, valor: -40 }, { categoriaId: 2, valor: -20 }],
    };
    const r = resumoDoMes([m], { mes: '2026-11' }, 99);
    expect(r.gasto).toBe(60);
    expect(r.porCategoria.get(3)).toBe(40);
    expect(r.porCategoria.get(2)).toBe(20);
  });
});
