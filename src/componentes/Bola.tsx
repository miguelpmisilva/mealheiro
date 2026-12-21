import type { Categoria } from '../domain/tipos';

/** Ícone redondo da categoria, com a cor dela por trás. */
export function Bola({ categoria, tamanho = 40 }: { categoria?: Categoria; tamanho?: number }) {
  return (
    <span className="bola" style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.46, background: `${categoria?.cor ?? '#607d8b'}33` }}>
      {categoria?.icone ?? '•'}
    </span>
  );
}

/** Barra fina de progresso (0 a 1). */
export function Barra({ parte, cor }: { parte: number; cor?: string }) {
  return (
    <span className="barra"><span style={{ width: `${Math.max(0, Math.min(1, parte)) * 100}%`, background: cor }} /></span>
  );
}
