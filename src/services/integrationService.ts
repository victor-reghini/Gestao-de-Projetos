import type { IntegrationProvider, IntegrationResult, IntegrationStatus } from '@/types/integrations';
import { getFreshAuthHeaders } from '@/services/cloudSqlService';

/** Cliente das integrações financeiras. O segredo só viaja do formulário para o servidor, uma vez. */

export interface IntegrationList { statuses: IntegrationStatus[]; canStore: boolean }
export type Outcome<T> = { ok: true; value: T } | { ok: false; error: string; status?: number };

async function request(path: string, init: { method?: string; body?: unknown } = {}): Promise<Outcome<any>> {
  try {
    const res = await fetch(`/api/v1/integrations${path}`, {
      method: init.method ?? 'GET',
      headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(await getFreshAuthHeaders()) },
      body: init.body ? JSON.stringify(init.body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      const msg = res.status === 401 ? 'Entre com sua conta (o modo demonstração não guarda integrações).'
        : res.status === 503 ? (json?.error || 'Banco de dados indisponível no momento.')
        : json?.error || json?.message || 'Não foi possível concluir a operação.';
      return { ok: false, error: msg, status: res.status };
    }
    return { ok: true, value: json };
  } catch {
    return { ok: false, error: 'Sem conexão com o servidor.' };
  }
}

export const IntegrationService = {
  async list(): Promise<Outcome<IntegrationList>> {
    const r = await request('');
    return r.ok ? { ok: true, value: { statuses: r.value.data as IntegrationStatus[], canStore: Boolean(r.value.canStore) } } : r;
  },

  async save(provider: IntegrationProvider, secret: string): Promise<Outcome<IntegrationStatus>> {
    const r = await request('/save', { method: 'POST', body: { provider, secret } });
    return r.ok ? { ok: true, value: r.value.data as IntegrationStatus } : r;
  },

  async remove(provider: IntegrationProvider): Promise<Outcome<true>> {
    const r = await request('/remove', { method: 'POST', body: { provider } });
    return r.ok ? { ok: true, value: true } : r;
  },

  async data(provider?: IntegrationProvider): Promise<Outcome<IntegrationResult[]>> {
    const r = await request(`/data${provider ? `?provider=${provider}` : ''}`);
    return r.ok ? { ok: true, value: r.value.data as IntegrationResult[] } : r;
  }
};
