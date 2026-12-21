import Dexie, { type Table } from 'dexie';
import type { Categoria, Conta, Importacao, Movimento, Regra } from '../domain/tipos';
import { CATEGORIAS_INICIAIS, REGRAS_INICIAIS, REGRAS_V2 } from '../domain/categoriasIniciais';

/**
 * Base de dados local no browser (IndexedDB). Nada sai do computador.
 * As tabelas da Fase 2 (Plano, Dívida, Pagamento, Orçamento, Subscrição)
 * entram numa versão seguinte do esquema.
 */
export class MealheiroDB extends Dexie {
  contas!: Table<Conta, number>;
  categorias!: Table<Categoria, number>;
  regras!: Table<Regra, number>;
  importacoes!: Table<Importacao, number>;
  movimentos!: Table<Movimento, number>;

  constructor(nome = 'mealheiro') {
    super(nome);
    this.version(1).stores({
      contas: '++id, banco',
      categorias: '++id, nome, sistema',
      regras: '++id, categoriaId, textoAProcurar',
      importacoes: '++id, contaId, dataImportacao',
      movimentos: '++id, data, contaId, categoriaId, importacaoId, tipo, &chave',
    });
    // v2: regras novas a partir dos extratos reais do Moey
    this.version(2)
      .stores({})
      .upgrade((tx) => acrescentarRegras(tx, REGRAS_V2));
    this.on('populate', (tx) => this.semear(tx));
  }

  private async semear(tx: import('dexie').Transaction) {
    await tx.table('contas').bulkAdd([
      { nome: 'Moey', banco: 'moey' },
      { nome: 'Revolut', banco: 'revolut' },
    ]);
    const ids = (await tx.table('categorias').bulkAdd(CATEGORIAS_INICIAIS, { allKeys: true })) as number[];
    const porNome = new Map(CATEGORIAS_INICIAIS.map((c, i) => [c.nome, ids[i]]));
    await tx.table('regras').bulkAdd(
      [...REGRAS_INICIAIS, ...REGRAS_V2].map(([texto, cat]) => ({
        textoAProcurar: texto,
        categoriaId: porNome.get(cat)!,
        prioridade: texto.trim().length,
      })),
    );
  }
}

/** Acrescenta regras sem duplicar as que já existem e só se a categoria ainda existir com esse nome. */
async function acrescentarRegras(tx: import('dexie').Transaction, regras: Array<[string, string]>) {
  const categorias = await tx.table('categorias').toArray();
  const existentes = new Set((await tx.table('regras').toArray()).map((r) => r.textoAProcurar));
  for (const [texto, nome] of regras) {
    const cat = categorias.find((c) => c.nome === nome);
    if (cat && !existentes.has(texto)) await tx.table('regras').add({ textoAProcurar: texto, categoriaId: cat.id, prioridade: texto.trim().length });
  }
}

export const db = new MealheiroDB();

export async function categoriaDeSistema(sistema: NonNullable<Categoria['sistema']>, base = db) {
  const c = await base.categorias.where('sistema').equals(sistema).first();
  if (!c?.id) throw new Error(`Categoria de sistema em falta: ${sistema}`);
  return c.id;
}

/** Cópia de segurança manual: toda a base de dados num ficheiro JSON. */
export async function exportarCopia(base = db): Promise<Blob> {
  const dados = {
    versao: 1,
    exportadoEm: new Date().toISOString(),
    contas: await base.contas.toArray(),
    categorias: await base.categorias.toArray(),
    regras: await base.regras.toArray(),
    importacoes: await base.importacoes.toArray(),
    movimentos: await base.movimentos.toArray(),
  };
  return new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
}

export async function restaurarCopia(json: string, base = db) {
  const dados = JSON.parse(json);
  await base.transaction('rw', base.tables, async () => {
    for (const t of base.tables) await t.clear();
    await base.contas.bulkAdd(dados.contas);
    await base.categorias.bulkAdd(dados.categorias);
    await base.regras.bulkAdd(dados.regras);
    await base.importacoes.bulkAdd(dados.importacoes);
    await base.movimentos.bulkAdd(dados.movimentos);
  });
}
