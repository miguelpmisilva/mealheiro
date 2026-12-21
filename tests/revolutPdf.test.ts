import { describe, expect, it } from 'vitest';
import { eExtratoRevolut, lerExtratoRevolutPdf, type ItemPdf } from '../src/importacao/bancos/revolutPdf';
import { detetarTransferencias, eDeTerceiro } from '../src/transferencias/detetar';

// Página como o pdf.js a devolve (posições como no extrato real; nomes e valores inventados)
const cabecalho: ItemPdf[] = [
  { x: 419, y: 764, s: 'Extrato de EUR' },
  { x: 393, y: 736, s: 'Revolut Bank UAB Sucursal em Portugal' },
  { x: 39, y: 692, s: 'ANA MARIA SOUSA' },
  { x: 39, y: 361, s: 'Operações da conta de 1 de janeiro de 2026 a 21 de dezembro de 2026' },
  { x: 42, y: 338, s: 'Data' }, { x: 42, y: 325, s: 'Lançamento' }, { x: 104, y: 331, s: 'Data-Valor' },
  { x: 165, y: 331, s: 'Descrição' }, { x: 335, y: 331, s: 'Dinheiro retirado' },
  { x: 417, y: 331, s: 'Dinheiro recebido' }, { x: 530, y: 338, s: 'Saldo' }, { x: 501, y: 325, s: 'contabilístico' },
];
const mov = (y: number, d1: string, d2: string, desc: string[], col: 'ret' | 'rec', valor: string, saldo: string, detalhes: string[] = []): ItemPdf[] => [
  { x: 42, y, s: d1 }, { x: 42, y: y - 13, s: '2026' }, { x: 104, y, s: d2 }, { x: 104, y: y - 13, s: '2026' },
  ...desc.map((s, i) => ({ x: 165, y: y - 13 * i, s })),
  { x: col === 'ret' ? 335 : 417, y, s: valor }, { x: 528 - saldo.length, y, s: saldo },
  ...detalhes.map((s, i) => ({ x: 165, y: y - 25 - 10 * i, s })),
];
const pagina1: ItemPdf[] = [
  ...cabecalho,
  ...mov(305, '14 de jan. de', '14 de jan. de', ['Transferência imediata intrabancária de', 'JOAO PEDRO'], 'rec', '10,00€', '10,00€', ['Referência: From Joao', 'De: JOAO PEDRO']),
  ...mov(254, '14 de jan. de', '16 de jan. de', ['Betclic'], 'ret', '10,00€', '0,00€', ['Para: Betclic 4000002', 'Cartão: 400000******0000']),
  ...mov(202, '2 de mar. de', '2 de mar. de', ['Carregamento de ANA SOUSA'], 'rec', '1.250,00€', '1.250,00€'),
  ...mov(150, '3 de mar. de', '3 de mar. de', ['Para EUR Poupança de Acesso Imediato'], 'ret', '200,00€', '1.050,00€', ['Poupanças criadas 14 de ago. de 2026']),
  { x: 85, y: 106, s: 'Comunicar perda ou roubo do cartão' },
  { x: 230, y: 99, s: 'Conservatória do Registo Comercial de Lisboa' },
];
const pagina2: ItemPdf[] = [
  { x: 39, y: 700, s: 'Operações de Poupança de Acesso Imediato de 1 de janeiro de 2026 a 21 de dezembro de' },
  ...cabecalho.filter((i) => !/^(Extrato|Operações|ANA)/.test(i.s)),
  ...mov(305, '3 de mar. de', '3 de mar. de', ['Para EUR Poupança de Acesso Imediato'], 'rec', '200,00€', '200,00€'),
];

describe('extrato Revolut em PDF', () => {
  const r = lerExtratoRevolutPdf([pagina1, pagina2]);
  it('reconhece o extrato e o titular', () => {
    expect(eExtratoRevolut([pagina1])).toBe(true);
    expect(r.titular).toBe('ANA MARIA SOUSA');
  });
  it('lê o sinal pela coluna e ignora detalhes, rodapé e a secção da poupança', () => {
    expect(r.saldosQueNaoBatem).toBe(0);
    expect(r.movimentos.map((m) => [m.data, m.descricao, m.valor])).toEqual([
      ['2026-01-14', 'Transferência imediata intrabancária de JOAO PEDRO', 10],
      ['2026-01-16', 'Betclic', -10],
      ['2026-03-02', 'Carregamento de ANA SOUSA', 1250],
      ['2026-03-03', 'Para EUR Poupança de Acesso Imediato', -200],
    ]);
    expect(r.movimentos[3].transferenciaPropria).toBe(true);
  });
});

describe('transferências com nomes', () => {
  const pistas = { nome: 'Ana Maria Sousa' };
  it('dinheiro de/para outra pessoa não é transferência própria', () => {
    expect(eDeTerceiro('Trf imediata JOAO PEDRO', pistas)).toBe(true);
    expect(eDeTerceiro('Carregamento de ANA SOUSA', pistas)).toBe(false);
    expect(eDeTerceiro('IPS/R3140971415-ANA MARIA S', pistas)).toBe(false);
  });
  it('emparelha Moey → Revolut pelo nome e ignora pagamentos a terceiros', () => {
    const pares = detetarTransferencias(
      [
        { id: 1, contaId: 1, data: '2026-03-02', valor: -1250, descricao: 'Trf imediata ANA MARIA SOUSA' },
        { id: 2, contaId: 2, data: '2026-03-02', valor: 1250, descricao: 'Carregamento de ANA SOUSA' },
        { id: 3, contaId: 1, data: '2026-03-05', valor: -20, descricao: 'Trf imediata JOAO PEDRO' },
        { id: 4, contaId: 2, data: '2026-03-05', valor: 20, descricao: 'Transferência imediata intrabancária de JOAO PEDRO' },
      ],
      pistas,
    );
    expect(pares).toEqual([{ saidaId: 1, entradaId: 2, confianca: 'alta', comissao: 0 }]);
  });
});
