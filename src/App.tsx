import { useEffect, useState } from 'react';
import { Inicio } from './ecras/Inicio';
import { Evolucao } from './ecras/Evolucao';
import { Movimentos } from './ecras/Movimentos';
import { Categorias } from './ecras/Categorias';
import { Mais } from './ecras/Mais';
import { Icone, type NomeIcone } from './componentes/Icone';

const ECRAS = {
  inicio: { titulo: 'Início', icone: 'resumo' },
  movimentos: { titulo: 'Movimentos', icone: 'movimentos' },
  categorias: { titulo: 'Categorias', icone: 'categorias' },
  evolucao: { titulo: 'Evolução', icone: 'evolucao' },
  mais: { titulo: 'Mais', icone: 'mais' },
} as const satisfies Record<string, { titulo: string; icone: NomeIcone }>;
type Ecra = keyof typeof ECRAS;

// Rotas antigas continuam a funcionar
const ANTIGAS: Record<string, string> = { resumo: 'inicio', importar: 'mais', definicoes: 'mais' };

function lerRota(): { ecra: Ecra; id?: number } {
  const [nome, id] = location.hash.replace('#/', '').split('/');
  if (nome === 'categoria' && id) return { ecra: 'categorias', id: Number(id) };
  const e = (ANTIGAS[nome] ?? nome) as Ecra;
  return { ecra: e in ECRAS ? e : 'inicio' };
}

export function App() {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const f = () => setRota(lerRota());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  useEffect(() => { scrollTo(0, 0); }, [rota.ecra, rota.id]);

  const titulo = rota.ecra === 'categorias' && rota.id !== undefined ? 'Categoria' : ECRAS[rota.ecra].titulo;
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca"><span className="porco">🐷</span> Mealheiro</div>
        <nav>
          {(Object.keys(ECRAS) as Ecra[]).map((k) => (
            <a key={k} href={`#/${k}`} className={k === rota.ecra ? 'ativo' : ''}>
              <Icone nome={ECRAS[k].icone} />
              <span>{ECRAS[k].titulo}</span>
            </a>
          ))}
        </nav>
        <p className="privado">🔒 Os teus dados ficam só neste aparelho.</p>
      </aside>
      <div className="corpo">
        <header>
          <span className="porco">🐷</span>
          <h1>{titulo}</h1>
        </header>
        <main>
          {rota.ecra === 'inicio' && <Inicio />}
          {rota.ecra === 'movimentos' && <Movimentos />}
          {rota.ecra === 'categorias' && <Categorias key={rota.id ?? 'lista'} id={rota.id} />}
          {rota.ecra === 'evolucao' && <Evolucao />}
          {rota.ecra === 'mais' && <Mais />}
        </main>
      </div>
    </div>
  );
}
