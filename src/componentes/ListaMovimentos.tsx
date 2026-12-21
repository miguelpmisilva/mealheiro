import type { Movimento } from '../domain/tipos';
import { euro, useDados } from './dados';
import { Bola } from './Bola';

/** Agrupa por dia, do mais recente para o mais antigo (a lista já vem ordenada assim). */
function porDia(movs: Movimento[]) {
  const grupos = new Map<string, Movimento[]>();
  for (const m of movs) grupos.set(m.data, [...(grupos.get(m.data) ?? []), m]);
  return [...grupos];
}

/** "2026-12-02" → "quarta, 2/12" (com o ano se não for o ano corrente) */
export const nomeDia = (data: string) => {
  const d = new Date(`${data}T12:00:00`);
  const semana = d.toLocaleDateString('pt-PT', { weekday: 'long' }).replace('-feira', '');
  const ano = d.getFullYear() === new Date().getFullYear() ? '' : `/${d.getFullYear()}`;
  return `${semana}, ${d.getDate()}/${d.getMonth() + 1}${ano}`;
};

/** Lista de movimentos por dia, com o total de cada dia. Tocar abre a ficha do movimento. */
export function ListaMovimentos({ movimentos, onAbrir, limite = 400 }: {
  movimentos: Movimento[]; onAbrir: (m: Movimento) => void; limite?: number;
}) {
  const d = useDados();
  const conta = (id: number) => d.contas.find((c) => c.id === id)?.nome;
  if (!movimentos.length) return <p className="vazio centro">Não há movimentos aqui.</p>;
  return (
    <div className="dias">
      {porDia(movimentos.slice(0, limite)).map(([dia, doDia]) => {
        const totalDia = doDia.filter((m) => m.tipo !== 'transferencia').reduce((s, m) => s + m.valor, 0);
        return (
          <section className="dia" key={dia}>
            <h3><span>{nomeDia(dia)}</span>{totalDia !== 0 && <span className={totalDia > 0 ? 'positivo' : ''}>{totalDia > 0 ? '+' : ''}{euro(totalDia)}</span>}</h3>
            <ul>
              {doDia.map((m) => {
                const cat = d.categoria(m.categoriaId);
                return (
                  <li key={m.id}>
                    <button className="mov" onClick={() => onAbrir(m)}>
                      <Bola categoria={cat} />
                      <span className="meio">
                        <span className="nome">{m.comerciante || m.descricao}</span>
                        <span className="sub">
                          {m.tipo === 'transferencia' ? (m.porRever ? 'Transferência? (rever)' : 'Entre as tuas contas') : cat?.nome}
                          {m.divisoes && m.tipo !== 'transferencia' && ' · dividido'}
                          {d.contas.length > 1 && ` · ${conta(m.contaId)}`}
                        </span>
                      </span>
                      <span className={`valor-mov ${m.valor > 0 ? 'entrada' : ''} ${m.tipo === 'transferencia' ? 'neutro' : ''}`}>
                        {m.valor > 0 ? '+' : ''}{euro(m.valor)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {movimentos.length > limite && <p className="vazio centro">A mostrar os primeiros {limite}. Escolhe um mês para ver o resto.</p>}
    </div>
  );
}
