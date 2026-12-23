import type { HostingerSubscription, HostingerSummary } from '../../../types/integrations';
import { FetchLike, defaultFetch, getJson } from './http';

const API = 'https://developers.hostinger.com/api';
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export function validateHostingerToken(token: string): string | null {
  if (!/^[A-Za-z0-9._\-|]{20,}$/.test(token)) return 'Token inválido. Crie um em hPanel → Conta → API (copie ao criar: ele só aparece uma vez).';
  return null;
}

export async function testHostinger(token: string, fetchImpl: FetchLike = defaultFetch): Promise<{ label: string }> {
  const subs = await getJson(fetchImpl, `${API}/billing/v1/subscriptions`, auth(token), 'Hostinger');
  const n = Array.isArray(subs) ? subs.length : 0;
  return { label: `${n} assinatura${n === 1 ? '' : 's'}` };
}

/** Meses cobertos por um período de cobrança (ex.: 12 "month" = 12; 1 "year" = 12). */
export function monthsInPeriod(period: number, unit: string): number {
  const n = Math.max(1, Number(period) || 1);
  switch (String(unit).toLowerCase()) {
    case 'day': return n / 30;
    case 'week': return (n * 7) / 30;
    case 'month': return n;
    case 'year': return n * 12;
    default: return n;
  }
}

const periodLabel = (period: number, unit: string) => {
  const names: Record<string, [string, string]> = { day: ['dia', 'dias'], week: ['semana', 'semanas'], month: ['mês', 'meses'], year: ['ano', 'anos'] };
  const [one, many] = names[String(unit).toLowerCase()] ?? [unit, unit];
  return period === 1 ? `a cada ${one}` : `a cada ${period} ${many}`;
};

export function normalizeHostingerSubscription(raw: any): HostingerSubscription {
  const months = monthsInPeriod(raw.billing_period, raw.billing_period_unit);
  // Preços vêm em centavos. A renovação é o que vai ser cobrado de novo; sem ela, vale o preço atual.
  const periodPrice = (Number(raw.renewal_price ?? raw.total_price) || 0) / 100;
  const status = String(raw.status || '');
  return {
    id: String(raw.id),
    name: String(raw.name || raw.id),
    status,
    currency: String(raw.currency_code || 'USD').toUpperCase(),
    periodPrice,
    periodLabel: periodLabel(Number(raw.billing_period) || 1, raw.billing_period_unit),
    monthlyCost: Math.round((periodPrice / months) * 100) / 100,
    autoRenew: Boolean(raw.is_auto_renewed),
    nextBillingAt: raw.next_billing_at || null,
    expiresAt: raw.expires_at || null,
    counts: (status === 'active' || status === 'in_trial') && Boolean(raw.is_auto_renewed)
  };
}

export async function fetchHostinger(token: string, fetchImpl: FetchLike = defaultFetch): Promise<HostingerSummary> {
  const raw = await getJson(fetchImpl, `${API}/billing/v1/subscriptions`, auth(token), 'Hostinger');
  const subscriptions = (Array.isArray(raw) ? raw : []).map(normalizeHostingerSubscription)
    .sort((a, b) => Number(b.counts) - Number(a.counts) || b.monthlyCost - a.monthlyCost);
  const totals = new Map<string, number>();
  for (const s of subscriptions) if (s.counts) totals.set(s.currency, (totals.get(s.currency) ?? 0) + s.monthlyCost);
  const notes: string[] = [];
  if (subscriptions.some(s => !s.autoRenew && s.status === 'active')) notes.push('Assinaturas sem renovação automática não entram no custo mensal.');
  if (totals.size > 1) notes.push('Há assinaturas em mais de uma moeda; os totais não são somados entre si.');
  return { provider: 'hostinger', subscriptions, monthlyTotals: [...totals.entries()].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })), notes };
}
