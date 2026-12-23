import type { NetlifyAccountSummary, NetlifySummary } from '../../../types/integrations';
import { FetchLike, IntegrationError, defaultFetch, getJson } from './http';

const API = 'https://api.netlify.com/api/v1';
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export function validateNetlifyToken(token: string): string | null {
  if (!/^[A-Za-z0-9_\-.]{20,}$/.test(token)) return 'Token inválido. Crie um em Netlify → User settings → Applications → Personal access tokens.';
  return null;
}

export async function testNetlify(token: string, fetchImpl: FetchLike = defaultFetch): Promise<{ label: string }> {
  const user = await getJson(fetchImpl, `${API}/user`, auth(token), 'Netlify');
  return { label: String(user?.email || user?.full_name || 'Conta Netlify') };
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : (v as number);
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};
const usage = (c: any): { used: number; included?: number } | undefined =>
  c && num(c.used) !== undefined ? { used: num(c.used)!, included: num(c.included) } : undefined;

export async function fetchNetlify(token: string, fetchImpl: FetchLike = defaultFetch): Promise<NetlifySummary> {
  const accountsRaw = await getJson(fetchImpl, `${API}/accounts`, auth(token), 'Netlify');
  const notes: string[] = [];
  const accounts: NetlifyAccountSummary[] = [];

  for (const a of Array.isArray(accountsRaw) ? accountsRaw : []) {
    const summary: NetlifyAccountSummary = {
      id: String(a.id),
      name: String(a.name || a.slug || a.id),
      plan: String(a.type_name || a.type || 'Plano não informado'),
      billingPeriod: a.billing_period || undefined,
      sites: usage(a.capabilities?.sites),
      collaborators: usage(a.capabilities?.collaborators)
    };
    try {
      const status = await getJson(fetchImpl, `${API}/${a.id}/builds/status`, auth(token), 'Netlify');
      const minutes = (Array.isArray(status) ? status[0] : status)?.minutes;
      const used = num(minutes?.current);
      if (used !== undefined) {
        summary.buildMinutes = { used, included: num(minutes.included_minutes_with_packs) ?? num(minutes.included_minutes), previous: num(minutes.previous), periodEnd: minutes.period_end_date || undefined };
      }
    } catch (err) {
      if (!(err instanceof IntegrationError)) throw err;
      notes.push(`Minutos de build de "${summary.name}" indisponíveis (${err.message.replace(/^Netlify: /, '')})`);
    }
    accounts.push(summary);
  }
  notes.push('A Netlify não informa o valor da fatura pela API: o custo continua vindo da ficha técnica dos projetos.');
  return { provider: 'netlify', accounts, notes };
}
