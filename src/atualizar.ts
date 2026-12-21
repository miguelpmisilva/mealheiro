/**
 * No iPhone, a app no ecrã principal fica com a versão antiga guardada.
 * Ao abrir (e ao voltar à app), vamos buscar o index.html à internet e, se o programa
 * mudou, recarregamos. Os dados não são tocados: só o programa é atualizado.
 */
const programaAtual = () =>
  document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src') ?? '';

export async function procurarAtualizacao() {
  if (!import.meta.env.PROD || !navigator.onLine) return;
  try {
    // cache: 'reload' vai sempre à rede e atualiza a cópia guardada pelo browser
    const html = await (await fetch(location.pathname, { cache: 'reload' })).text();
    const novo = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/)?.[1];
    if (!novo || novo === programaAtual()) return;
    // Evita recarregar sem fim se algo correr mal
    if (sessionStorage.getItem('mealheiro.atualizado') === novo) return;
    sessionStorage.setItem('mealheiro.atualizado', novo);
    location.reload();
  } catch {
    // Sem internet: fica a versão que já está
  }
}

export function vigiarAtualizacoes() {
  procurarAtualizacao();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') procurarAtualizacao();
  });
}
