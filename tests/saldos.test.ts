import { describe, expect, it } from 'vitest';
import { movidoParaPoupanca, resumoDoMes, saldoNasContas, verificarExtratos } from '../src/resumos/calculos';
import type { Movimento } from '../src/domain/tipos';

let id = 0;
const mov = (importacaoId: number, data: string, valor: number, saldo: number, extra: Partial<Movimento> = {}): Movimento => ({
  id: ++id, data, descricao: 'X', comerciante: 'X', valor, saldo, categoriaId: 3, contaId: 1, importacaoId,
  tipo: valor < 0 ? 'gasto' : 'rendimento', chave: String(id), ...extra,
});

// Dois extratos seguidos (outubro e novembro). Em novembro, a data-valor de uma linha é anterior à da linha antes dela.
const outubro = [mov(1, '2026-10-01', 1000, 1100), mov(1, '2026-10-20', -300, 800)];
const novembro = [
  mov(2, '2026-11-02', -50, 750),
  mov(2, '2026-11-30', -100, 650, { tipo: 'transferencia' }), // para a poupança
  mov(2, '2026-11-29', -20, 630),
];

describe('saldos reais e verificação dos extratos', () => {
  it('o dinheiro na conta é o saldo da última linha do extrato mais recente', () => {
    expect(saldoNasContas([...novembro, ...outubro], [1])).toEqual([{ contaId: 1, saldo: 630, data: '2026-11-30' }]);
  });
  it('confere linha a linha e a ligação entre extratos', () => {
    const v = verificarExtratos([...outubro, ...novembro]);
    expect(v.extratos.every((e) => e.linhasQueNaoBatem === 0)).toBe(true);
    expect(v.lacunas).toEqual([]);
  });
  it('avisa quando falta um extrato ou uma linha foi mal lida', () => {
    const dezembro = [mov(3, '2026-12-05', -10, 500), mov(3, '2026-12-06', -10, 400)];
    const v = verificarExtratos([...outubro, ...novembro, ...dezembro]);
    expect(v.lacunas).toEqual([{ contaId: 1, depoisDe: '2026-11-30', antesDe: '2026-12-05', diferenca: -120 }]);
    expect(v.extratos.find((e) => e.importacaoId === 3)!.linhasQueNaoBatem).toBe(1);
  });
  it('resumo de todos os meses e explicação da poupança', () => {
    const todos = [...outubro, ...novembro];
    const r = resumoDoMes(todos, { mes: '' }, 99);
    expect(r).toMatchObject({ recebido: 1000, gasto: 370, saldo: 630 });
    expect(movidoParaPoupanca(todos, { mes: '' }, r)).toBe(-100);
    const nov = resumoDoMes(todos, { mes: '2026-11' }, 99);
    expect(nov.saldo).toBe(-70);
    expect(movidoParaPoupanca(todos, { mes: '2026-11' }, nov)).toBe(-100);
  });
});

describe('meses incompletos', () => {
  it('avisa quando falta o extrato de uma conta e abre no último mês completo', async () => {
    const { contasIncompletas, ultimoMesCompleto } = await import('../src/resumos/calculos');
    const movs = [
      mov(1, '2026-10-05', -1, 9), mov(1, '2026-11-29', -1, 8),
      mov(9, '2026-10-02', -1, 9, { contaId: 2 }), mov(9, '2026-12-07', -1, 8, { contaId: 2 }),
    ];
    expect(contasIncompletas(movs, '2026-11', [1, 2])).toEqual([]);
    expect(contasIncompletas(movs, '2026-12', [1, 2]).map((c) => c.contaId)).toEqual([1, 2]);
    expect(ultimoMesCompleto(movs, [1, 2])).toBe('2026-11');
    // Uma conta que acabou a zero e parada não torna o mês incompleto
    const parada = [...movs.slice(0, 2), mov(9, '2026-10-02', -1, 1, { contaId: 2 }), mov(9, '2026-11-05', -1, 0, { contaId: 2 })];
    expect(contasIncompletas(parada, '2026-11', [1, 2])).toEqual([]);
  });
});

describe('detalhe por comerciante', () => {
  it('soma os gastos de cada loja e conta as vezes', async () => {
    const { gastosPorComerciante } = await import('../src/resumos/calculos');
    const movs = [
      mov(1, '2026-11-02', -10, 0, { comerciante: 'Pingo Doce' }),
      mov(1, '2026-11-03', -5.5, 0, { comerciante: 'Pingo Doce' }),
      mov(1, '2026-11-04', -30, 0, { comerciante: 'Glovo', categoriaId: 4 }),
      mov(1, '2026-11-05', 100, 0, { comerciante: 'Salário' }),
    ];
    expect(gastosPorComerciante(movs, { mes: '2026-11' }, 99)).toEqual([
      { comerciante: 'Glovo', total: 30, vezes: 1 },
      { comerciante: 'Pingo Doce', total: 15.5, vezes: 2 },
    ]);
    expect(gastosPorComerciante(movs, { mes: '', categoriaId: 4 }, 99)).toHaveLength(1);
  });
});
