import { useEffect, useRef } from 'react';
import { TODOS } from './estado';
import { mesCurto } from './dados';

/** Meses em "comprimidos" que se deslizam com o dedo, do mais antigo ao mais recente. */
export function SeletorMeses({ meses, valor, onChange, comTodos = true }: {
  meses: string[]; valor: string; onChange: (m: string) => void; comTodos?: boolean;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  // Mostra sempre o mês escolhido (no fim da fila, à direita, ficam os mais recentes)
  useEffect(() => {
    caixa.current?.querySelector('.ativo')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [valor]);
  return (
    <div className="meses" ref={caixa}>
      {comTodos && (
        <button className={valor === TODOS ? 'ativo' : ''} onClick={() => onChange(TODOS)}>Tudo</button>
      )}
      {meses.map((m, i) => {
        const ano = m.slice(0, 4);
        const mostraAno = i === 0 || meses[i - 1].slice(0, 4) !== ano;
        return (
          <button key={m} className={valor === m ? 'ativo' : ''} onClick={() => onChange(m)}>
            {mesCurto(m).replace('.', '')}{mostraAno && <small> {ano}</small>}
          </button>
        );
      })}
    </div>
  );
}
