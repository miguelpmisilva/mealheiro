import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/baseDados';
import type { Categoria } from '../domain/tipos';

export const euro = (n: number) => n.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
export const nomeMes = (mes: string) =>
  new Date(`${mes}-15`).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });

/** Dados base partilhados pelos ecrãs, sempre atualizados com a base de dados. */
export function useDados() {
  const movimentos = useLiveQuery(() => db.movimentos.orderBy('data').reverse().toArray(), []);
  const categorias = useLiveQuery(() => db.categorias.toArray(), []);
  const contas = useLiveQuery(() => db.contas.toArray(), []);
  const regras = useLiveQuery(() => db.regras.toArray(), []);
  const pronto = !!(movimentos && categorias && contas && regras);
  const porId = new Map<number, Categoria>((categorias ?? []).map((c) => [c.id!, c]));
  const sistema = (s: NonNullable<Categoria['sistema']>) => categorias?.find((c) => c.sistema === s)?.id ?? -1;
  return {
    pronto,
    movimentos: movimentos ?? [],
    categorias: categorias ?? [],
    contas: contas ?? [],
    regras: regras ?? [],
    categoria: (id: number) => porId.get(id),
    transfId: sistema('transferencias-proprias'),
    porCategorizarId: sistema('por-categorizar'),
  };
}
