import { useSyncExternalStore } from 'react';

/**
 * Escolhas partilhadas entre ecrãs (mês e conta), para não ter de as repetir em cada ecrã.
 * Ficam só em memória: ao abrir a app começa no último mês completo.
 */
export const TODOS = 'todos';
type Estado = { mes?: string; contaId?: number };
let estado: Estado = {};
const ouvintes = new Set<() => void>();

export function mudarEstado(novo: Partial<Estado>) {
  estado = { ...estado, ...novo };
  ouvintes.forEach((f) => f());
}

export function useEstado() {
  return useSyncExternalStore(
    (f) => { ouvintes.add(f); return () => ouvintes.delete(f); },
    () => estado,
  );
}

/** Navegar para outro ecrã (as rotas são #/ecra ou #/ecra/id). */
export const irPara = (rota: string) => { location.hash = `#/${rota}`; };
