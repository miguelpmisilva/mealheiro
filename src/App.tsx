import { useEffect, useState } from 'react';
import { Resumo } from './ecras/Resumo';
import { Evolucao } from './ecras/Evolucao';
import { Movimentos } from './ecras/Movimentos';
import { Importar } from './ecras/Importar';
import { Definicoes } from './ecras/Definicoes';
import { Icone } from './componentes/Icone';

const ECRAS = {
  resumo: { titulo: 'Resumo do mês', curto: 'Resumo', Componente: Resumo },
  evolucao: { titulo: 'Evolução', curto: 'Evolução', Componente: Evolucao },
  movimentos: { titulo: 'Movimentos', curto: 'Movimentos', Componente: Movimentos },
  importar: { titulo: 'Importar extratos', curto: 'Importar', Componente: Importar },
  definicoes: { titulo: 'Categorias e regras', curto: 'Ajustes', Componente: Definicoes },
} as const;
type Ecra = keyof typeof ECRAS;

const ecraDoHash = (): Ecra => {
  const h = location.hash.replace('#/', '') as Ecra;
  return h in ECRAS ? h : 'resumo';
};

export function App() {
  const [ecra, setEcra] = useState<Ecra>(ecraDoHash);
  useEffect(() => {
    const f = () => setEcra(ecraDoHash());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  useEffect(() => { scrollTo(0, 0); }, [ecra]);
  const { Componente, titulo } = ECRAS[ecra];
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca"><span className="porco">🐷</span> Mealheiro</div>
        <nav>
          {(Object.keys(ECRAS) as Ecra[]).map((k) => (
            <a key={k} href={`#/${k}`} className={k === ecra ? 'ativo' : ''}>
              <Icone nome={k} />
              <span className="nome-longo">{ECRAS[k].titulo}</span>
              <span className="nome-curto">{ECRAS[k].curto}</span>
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
          <Componente />
        </main>
      </div>
    </div>
  );
}
