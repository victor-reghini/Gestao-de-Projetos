export type FetchLike = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

export class IntegrationError extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

/** GET JSON com limite de tempo. Mensagens não incluem o token nem a resposta bruta. */
export async function getJson(fetchImpl: FetchLike, url: string, headers: Record<string, string>, label: string, timeoutMs = 10000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { headers: { Accept: 'application/json', ...headers }, signal: controller.signal });
    if (res.status === 401) throw new IntegrationError(`${label}: token recusado (inválido, expirado ou revogado).`, 401);
    if (res.status === 403) throw new IntegrationError(`${label}: o token não tem permissão para esta consulta.`, 403);
    if (res.status === 429) throw new IntegrationError(`${label}: limite de consultas atingido, tente de novo em instantes.`, 429);
    if (!res.ok) throw new IntegrationError(`${label}: resposta inesperada (HTTP ${res.status}).`, res.status);
    return await res.json();
  } catch (err: any) {
    if (err instanceof IntegrationError) throw err;
    if (err?.name === 'AbortError') throw new IntegrationError(`${label}: sem resposta em ${timeoutMs / 1000}s.`);
    throw new IntegrationError(`${label}: não foi possível conectar.`);
  } finally {
    clearTimeout(timer);
  }
}

export const defaultFetch: FetchLike = (url, init) => fetch(url, init as RequestInit) as any;
