import type { LedgerEntry, LedgerInput } from '@/types/ledger';
import { getFreshAuthHeaders } from '@/services/cloudSqlService';
import { getEncryptedLocalData, setEncryptedLocalData } from '@/services/storageCrypto';
import { validateLedgerInput } from '@/utils/ledger';

/**
 * Registro manual de custos e receitas.
 * Logado: fica no servidor, só do dono. Modo demonstração: fica só neste navegador (criptografado).
 */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const LOCAL_KEY = 'ledger';
const newId = () => `led_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

async function api(path: string, init: { method?: string; body?: unknown } = {}): Promise<Result<any>> {
  try {
    const res = await fetch(`/api/v1/ledger${path}`, {
      method: init.method ?? 'GET',
      headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(await getFreshAuthHeaders()) },
      body: init.body ? JSON.stringify(init.body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      return { ok: false, error: res.status === 401 ? 'Entre com sua conta para usar o registro de custos.' : json?.error || 'Não foi possível concluir a operação.' };
    }
    return { ok: true, value: json };
  } catch {
    return { ok: false, error: 'Sem conexão com o servidor.' };
  }
}

export const LedgerService = {
  async list(demo: boolean): Promise<Result<LedgerEntry[]>> {
    if (demo) return { ok: true, value: getEncryptedLocalData<LedgerEntry>(LOCAL_KEY, []) };
    const r = await api('');
    return r.ok ? { ok: true, value: r.value.data as LedgerEntry[] } : r;
  },

  async create(demo: boolean, input: LedgerInput): Promise<Result<LedgerEntry>> {
    if (demo) {
      const v = validateLedgerInput(input);
      if (!v.ok) return v;
      const now = new Date().toISOString();
      const entry: LedgerEntry = { ...v.value, id: newId(), createdAt: now, updatedAt: now };
      setEncryptedLocalData<LedgerEntry>(LOCAL_KEY, [entry, ...getEncryptedLocalData<LedgerEntry>(LOCAL_KEY, [])]);
      return { ok: true, value: entry };
    }
    const r = await api('', { method: 'POST', body: input });
    return r.ok ? { ok: true, value: r.value.data as LedgerEntry } : r;
  },

  async update(demo: boolean, id: string, input: LedgerInput): Promise<Result<LedgerEntry>> {
    if (demo) {
      const v = validateLedgerInput(input);
      if (!v.ok) return v;
      const all = getEncryptedLocalData<LedgerEntry>(LOCAL_KEY, []);
      const old = all.find(e => e.id === id);
      if (!old) return { ok: false, error: 'Lançamento não encontrado.' };
      const entry: LedgerEntry = { ...old, ...v.value, updatedAt: new Date().toISOString() };
      setEncryptedLocalData<LedgerEntry>(LOCAL_KEY, all.map(e => (e.id === id ? entry : e)));
      return { ok: true, value: entry };
    }
    const r = await api(`/${encodeURIComponent(id)}`, { method: 'PUT', body: input });
    return r.ok ? { ok: true, value: r.value.data as LedgerEntry } : r;
  },

  async remove(demo: boolean, id: string): Promise<Result<true>> {
    if (demo) {
      setEncryptedLocalData<LedgerEntry>(LOCAL_KEY, getEncryptedLocalData<LedgerEntry>(LOCAL_KEY, []).filter(e => e.id !== id));
      return { ok: true, value: true };
    }
    const r = await api(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return r.ok ? { ok: true, value: true } : r;
  }
};
