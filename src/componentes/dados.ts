import { useEffect, useState } from 'react';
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

/** "2026-11-26" → "26 nov." */
export const dataCurta = (data: string) =>
  new Date(`${data}T12:00:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' });

/** "2026-11-26" → "26/11/2026" */
export const dataNormal = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`;

/** Mês curto para os eixos dos gráficos: "2026-11" → "nov." */
export const mesCurto = (mes: string) => new Date(`${mes}-15`).toLocaleDateString('pt-PT', { month: 'short' });

const CONSULTA_TELEMOVEL = '(max-width: 760px)';

/** Verdadeiro quando o ecrã é estreito (telemóvel). Atualiza ao rodar o aparelho. */
export function useTelemovel() {
  const [estreito, setEstreito] = useState(() => matchMedia(CONSULTA_TELEMOVEL).matches);
  useEffect(() => {
    const m = matchMedia(CONSULTA_TELEMOVEL);
    const f = () => setEstreito(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return estreito;
}

/** Aspeto das caixinhas dos gráficos no tema escuro. */
export const ESTILO_TOOLTIP = {
  contentStyle: { background: '#262d29', border: '1px solid #2c3430', borderRadius: 12, color: '#f1f4f2' },
  itemStyle: { color: '#f1f4f2' },
  labelStyle: { color: '#97a19c' },
  cursor: { fill: 'rgba(255,255,255,.04)' },
};
