import { useEffect, useState } from 'react';
import { Resumo } from './ecras/Resumo';
import { Evolucao } from './ecras/Evolucao';
import { Movimentos } from './ecras/Movimentos';
import { ImportarERegras } from './ecras/ImportarERegras';

const ECRAS = {
  resumo: { titulo: 'Resumo do mês', Componente: Resumo },
  evolucao: { titulo: 'Evolução', Componente: Evolucao },
  movimentos: { titulo: 'Movimentos', Componente: Movimentos },
  importar: { titulo: 'Importar e regras', Componente: ImportarERegras },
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
  const { Componente } = ECRAS[ecra];
  return (
    <div className="app">
      <header>
        <h1>🐷 Mealheiro</h1>
        <nav>
          {(Object.keys(ECRAS) as Ecra[]).map((k) => (
            <a key={k} href={`#/${k}`} className={k === ecra ? 'ativo' : ''}>
              {ECRAS[k].titulo}
            </a>
          ))}
        </nav>
      </header>
      <main>
        <Componente />
      </main>
    </div>
  );
}
