import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { MealheiroDB, categoriaDeSistema } from '../src/db/baseDados';
import { lerCsv } from '../src/importacao/ficheiros';
import { lerTabela, reconhecerBanco } from '../src/importacao/bancos/formatos';
import { desfazerImportacao, guardarImportacao } from '../src/importacao/importar';
import { compararComAnterior, resumoDoMes } from '../src/resumos/calculos';

const REVOLUT = `Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
TOPUP,Current,2026-11-03 10:00:00,2026-11-03 10:00:05,Top-Up by *1234,100.00,0.00,EUR,COMPLETED,100.00
CARD_PAYMENT,Current,2026-11-04 12:00:00,2026-11-05 09:00:00,Uber Eats,-18.40,0.00,EUR,COMPLETED,81.60
CARD_PAYMENT,Current,2026-11-06 12:00:00,,Netflix,-7.99,0.00,EUR,PENDING,
`;

const MOEY = `Extrato Moey
Data Movimento;Data Valor;Descrição;Débito;Crédito;Saldo
01/11/2026;01/11/2026;TRF SALARIO EMPRESA LDA;;1.500,00;1.600,00
03/11/2026;03/11/2026;COMPRA 1234 REVOLUT*1234 DUBLIN;100,00;;1.500,00
10/11/2026;10/11/2026;COMPRA 5678 PINGO DOCE LISBOA;42,10;;1.457,90
15/10/2026;15/10/2026;COMPRA 5678 PINGO DOCE LISBOA;30,00;;1.700,00
20/11/2026;20/11/2026;LOJA DESCONHECIDA;12,00;;1.445,90
`;

describe('importação ponta a ponta', () => {
  it('reconhece os bancos e lê os formatos', () => {
    expect(reconhecerBanco(lerCsv(REVOLUT))).toBe('revolut');
    expect(reconhecerBanco(lerCsv(MOEY))).toBe('moey');
    const rev = lerTabela(lerCsv(REVOLUT), 'revolut');
    expect(rev).toHaveLength(2); // a PENDING fica de fora
    const moey = lerTabela(lerCsv(MOEY), 'moey');
    expect(moey[0]).toEqual({ data: '2026-11-01', descricao: 'TRF SALARIO EMPRESA LDA', valor: 1500, saldo: 1600 });
    expect(moey[1].valor).toBe(-100);
  });

  it('importa, deteta transferências, ignora duplicados e resume o mês', async () => {
    const db = new MealheiroDB(`teste-${Math.random()}`);
    await db.open();
    const moeyId = (await db.contas.where('banco').equals('moey').first())!.id!;
    const revId = (await db.contas.where('banco').equals('revolut').first())!.id!;
    const transfId = await categoriaDeSistema('transferencias-proprias', db);
    const porCat = await categoriaDeSistema('por-categorizar', db);

    const r1 = await guardarImportacao(lerTabela(lerCsv(MOEY), 'moey'), { contaId: moeyId, banco: 'moey', ficheiro: 'moey.csv' }, db);
    expect(r1.novos).toBe(5);
    const r2 = await guardarImportacao(lerTabela(lerCsv(REVOLUT), 'revolut'), { contaId: revId, banco: 'revolut', ficheiro: 'rev.csv' }, db);
    expect(r2.transferencias).toBe(1);
    expect(r2.transferenciasPorRever).toBe(0);

    const r3 = await guardarImportacao(lerTabela(lerCsv(MOEY), 'moey'), { contaId: moeyId, banco: 'moey', ficheiro: 'moey.csv' }, db);
    expect(r3).toMatchObject({ novos: 0, duplicados: 5 });

    const movs = await db.movimentos.toArray();
    const nov = resumoDoMes(movs, { mes: '2026-11' }, transfId);
    expect(nov.recebido).toBe(1500);
    expect(nov.gasto).toBe(72.5); // 42,10 + 18,40 + 12; a transferência de 100 não conta
    expect(nov.porCategoria.get(porCat)).toBe(12);
    const out = resumoDoMes(movs, { mes: '2026-10' }, transfId);
    const supermercado = (await db.categorias.where('nome').equals('Supermercado').first())!.id!;
    expect(compararComAnterior(nov, out).find((c) => c.categoriaId === supermercado)?.diferenca).toBe(12.1);

    await desfazerImportacao(r2.importacaoId, db);
    const saida = (await db.movimentos.toArray()).find((m) => m.valor === -100)!;
    expect(saida.tipo).toBe('gasto');
  });
});
