/**
 * Depois de um deploy, uma aba aberta continua com o HTML antigo, que aponta para arquivos com hash
 * (ex.: assets/flowDiagram-ABC123.js) que não existem mais. O carregamento dinâmico falha com
 * "Failed to fetch dynamically imported module". A saída é recarregar para pegar a versão nova.
 */

const KEY = 'gestao:chunk-reload-at';
const WINDOW_MS = 60_000; // no máximo uma recarga por minuto, para nunca entrar em loop se o erro for outro

export const isChunkLoadError = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(msg);
};

/** Recarrega a página uma vez (por janela de tempo). Retorna true se recarregou. */
export function reloadOnceForNewVersion(storage: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage, reload: () => void = () => window.location.reload(), now = Date.now()): boolean {
  const last = Number(storage.getItem(KEY) || 0);
  if (now - last < WINDOW_MS) return false;
  storage.setItem(KEY, String(now));
  reload();
  return true;
}

export function installChunkErrorRecovery(target: Window = window): void {
  target.addEventListener('vite:preloadError', event => {
    if (reloadOnceForNewVersion()) event.preventDefault();
  });
}
