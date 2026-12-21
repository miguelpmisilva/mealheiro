import type { Movimento } from '../domain/tipos';
import { arredondar } from '../importacao/normalizar';

// Os resumos calculam-se a partir dos movimentos; nada disto é guardado.

export interface Filtro {
  /** AAAA-MM */
  mes?: string;
  /** undefined = as duas contas juntas */
  contaId?: number;
}

/** Partes de um movimento que contam no resumo (respeitando divisões e transferências). */
export function partesQueContam(m: Movimento, transfId: number): Array<{ categoriaId: number; valor: number }> {
  if (m.tipo === 'transferencia') {
    // Só a comissão de uma transferência própria conta como gasto
    return (m.divisoes ?? []).filter((d) => d.categoriaId !== transfId);
  }
  return m.divisoes?.length ? m.divisoes : [{ categoriaId: m.categoriaId, valor: m.valor }];
}

export const mesDe = (data: string) => data.slice(0, 7);

export function mesAnterior(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

function filtrar(movs: Movimento[], f: Filtro) {
  return movs.filter((m) => (!f.mes || mesDe(m.data) === f.mes) && (f.contaId === undefined || m.contaId === f.contaId));
}

export interface ResumoMes {
  mes: string;
  recebido: number;
  gasto: number; // positivo
  saldo: number;
  porCategoria: Map<number, number>; // gasto líquido por categoria (positivo = gastei)
  top5: Movimento[];
}

export function resumoDoMes(movs: Movimento[], f: Filtro & { mes: string }, transfId: number): ResumoMes {
  const doMes = filtrar(movs, f);
  let recebido = 0;
  let gasto = 0;
  const porCategoria = new Map<number, number>();
  for (const m of doMes) {
    for (const p of partesQueContam(m, transfId)) {
      if (p.valor > 0) recebido += p.valor;
      else gasto += -p.valor;
      if (p.valor < 0 || m.tipo === 'gasto') {
        // reembolsos dentro de uma categoria de gasto abatem ao gasto dessa categoria
        porCategoria.set(p.categoriaId, (porCategoria.get(p.categoriaId) ?? 0) - p.valor);
      }
    }
  }
  for (const [k, v] of porCategoria) porCategoria.set(k, arredondar(v));
  const top5 = doMes
    .filter((m) => m.tipo === 'gasto')
    .sort((a, b) => a.valor - b.valor)
    .slice(0, 5);
  return { mes: f.mes, recebido: arredondar(recebido), gasto: arredondar(gasto), saldo: arredondar(recebido - gasto), porCategoria, top5 };
}

/** Diferença por categoria face ao mês anterior (ex.: Restaurantes +35 €). */
export function compararComAnterior(atual: ResumoMes, anterior: ResumoMes) {
  const ids = new Set([...atual.porCategoria.keys(), ...anterior.porCategoria.keys()]);
  return [...ids]
    .map((categoriaId) => {
      const a = atual.porCategoria.get(categoriaId) ?? 0;
      const b = anterior.porCategoria.get(categoriaId) ?? 0;
      return { categoriaId, atual: a, anterior: b, diferenca: arredondar(a - b) };
    })
    .sort((x, y) => Math.abs(y.diferenca) - Math.abs(x.diferenca));
}

export function mesesComMovimentos(movs: Movimento[]) {
  return [...new Set(movs.map((m) => mesDe(m.data)))].sort();
}

/** Ecrã Evolução: entradas/saídas mês a mês, gasto por categoria e média mensal. */
export function evolucao(movs: Movimento[], contaId: number | undefined, transfId: number) {
  const meses = mesesComMovimentos(movs);
  const porMes = meses.map((mes) => resumoDoMes(movs, { mes, contaId }, transfId));
  const categorias = new Set(porMes.flatMap((r) => [...r.porCategoria.keys()]));
  const media = new Map<number, number>();
  for (const c of categorias) {
    const total = porMes.reduce((s, r) => s + (r.porCategoria.get(c) ?? 0), 0);
    media.set(c, arredondar(total / Math.max(1, porMes.length)));
  }
  return { meses, porMes, media };
}
