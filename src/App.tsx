import { useEffect, useState } from 'react';
import { Resumo } from './ecras/Resumo';
import { Evolucao } from './ecras/Evolucao';
import { Movimentos } from './ecras/Movimentos';
import { ImportarERegras } from './ecras/ImportarERegras';

const ECRAS = {
  resumo: { titulo: 'Resumo do mês', curto: 'Resumo', icone: '📊', Componente: Resumo },
  evolucao: { titulo: 'Evolução', curto: 'Evolução', icone: '📈', Componente: Evolucao },
  movimentos: { titulo: 'Movimentos', curto: 'Movimentos', icone: '🧾', Componente: Movimentos },
  importar: { titulo: 'Importar e regras', curto: 'Importar', icone: '📥', Componente: ImportarERegras },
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
      <header>
        <h1><span className="porco">🐷</span> Mealheiro</h1>
        <span className="titulo-ecra">{titulo}</span>
      </header>
      <main>
        <Componente />
      </main>
      <nav>
        {(Object.keys(ECRAS) as Ecra[]).map((k) => (
          <a key={k} href={`#/${k}`} className={k === ecra ? 'ativo' : ''}>
            <span className="icone">{ECRAS[k].icone}</span>
            <span className="nome-longo">{ECRAS[k].titulo}</span>
            <span className="nome-curto">{ECRAS[k].curto}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
