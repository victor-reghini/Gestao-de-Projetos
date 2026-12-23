/**
 * ID token do Firebase do usuário logado, guardado para os cabeçalhos das chamadas à API.
 * O servidor o verifica (X-Firebase-Token) para decidir se entrega textos sensíveis.
 */
let cachedToken: string | null = null;
let tokenProvider: (() => Promise<string | null>) | null = null;

/** Quem sabe pedir um token novo ao Firebase (o AuthContext registra isto). */
export function setIdTokenProvider(fn: (() => Promise<string | null>) | null): void {
  tokenProvider = fn;
}

/** Token em dia: renova pelo Firebase se o do cache venceu ou ainda não chegou (ex.: logo após o login). */
export async function getFreshIdToken(): Promise<string | null> {
  const cached = getCachedIdToken();
  if (cached) return cached;
  if (!tokenProvider) return null;
  try {
    const t = await tokenProvider();
    if (t) cachedToken = t;
    return t;
  } catch {
    return null;
  }
}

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
