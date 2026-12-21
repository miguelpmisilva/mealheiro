import { describe, expect, it } from 'vitest';
import { detetarTransferencias } from '../src/transferencias/detetar';

describe('transferências próprias', () => {
  it('par claro é marcado com confiança alta', () => {
    const pares = detetarTransferencias([
      { id: 1, contaId: 1, data: '2026-11-03', valor: -100, descricao: 'COMPRA REVOLUT**1234' },
      { id: 2, contaId: 2, data: '2026-11-04', valor: 100, descricao: 'Top-Up by *5678' },
    ]);
    expect(pares).toEqual([{ saidaId: 1, entradaId: 2, confianca: 'alta', comissao: 0 }]);
  });
  it('separa a comissão', () => {
    const [p] = detetarTransferencias([
      { id: 1, contaId: 1, data: '2026-11-03', valor: -50.5, descricao: 'CARREGAMENTO REVOLUT' },
      { id: 2, contaId: 2, data: '2026-11-03', valor: 50, descricao: 'Top-Up' },
    ]);
    expect(p.comissao).toBe(0.5);
    expect(p.confianca).toBe('alta');
  });
  it('sem sinais vai para revisão; mais de 3 dias ou mesma conta não é par', () => {
    const pares = detetarTransferencias([
      { id: 1, contaId: 1, data: '2026-11-03', valor: -20, descricao: 'X' },
      { id: 2, contaId: 2, data: '2026-11-05', valor: 20, descricao: 'Y' },
      { id: 3, contaId: 1, data: '2026-11-03', valor: -30, descricao: 'TRF' },
      { id: 4, contaId: 2, data: '2026-11-09', valor: 30, descricao: 'TRF' },
      { id: 5, contaId: 1, data: '2026-11-04', valor: 40, descricao: 'TRF' },
    ]);
    expect(pares).toEqual([{ saidaId: 1, entradaId: 2, confianca: 'duvida', comissao: 0 }]);
  });
  it('MB WAY a um amigo não é transferência própria', () => {
    const pares = detetarTransferencias([
      { id: 1, contaId: 1, data: '2026-11-03', valor: -15, descricao: 'MB WAY RUI' },
      { id: 2, contaId: 2, data: '2026-11-03', valor: 15.2, descricao: 'Reembolso' },
    ]);
    expect(pares).toEqual([]);
  });
});
