/**
 * ID token do Firebase do usuário logado, guardado para os cabeçalhos das chamadas à API.
 * O servidor o verifica (X-Firebase-Token) para decidir se entrega textos sensíveis.
 */
let cachedToken: string | null = null;

export function setCachedIdToken(token: string | null): void {
  cachedToken = token;
}

function isExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now() + 5000;
  } catch {
    return true;
  }
}

export function getCachedIdToken(): string | null {
  return cachedToken && !isExpired(cachedToken) ? cachedToken : null;
}
