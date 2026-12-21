import { useState } from 'react';
import { Importar } from './Importar';
import { Definicoes } from './Definicoes';

/** Tudo o que não é do dia a dia: importar extratos, categorias, regras e cópia de segurança. */
export function Mais() {
  const [aba, setAba] = useState<'importar' | 'categorias'>('importar');
  return (
    <>
      <div className="segmentos">
        <button className={aba === 'importar' ? 'ativo' : ''} onClick={() => setAba('importar')}>📥 Importar extratos</button>
        <button className={aba === 'categorias' ? 'ativo' : ''} onClick={() => setAba('categorias')}>🏷️ Categorias e regras</button>
      </div>
      {aba === 'importar' ? <Importar /> : <Definicoes />}
    </>
  );
}
