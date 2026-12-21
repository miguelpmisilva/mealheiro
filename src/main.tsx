import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos.css';
import { vigiarAtualizacoes } from './atualizar';

// Pede ao browser para não apagar os dados guardados (importante no iPhone)
navigator.storage?.persist?.().catch(() => undefined);

// Atualiza o programa sozinho quando há uma versão nova no site
vigiarAtualizacoes();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
