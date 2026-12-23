import type { StripeMonth, StripeSummary } from '../../../types/integrations';
import { FetchLike, IntegrationError, defaultFetch, getJson } from './http';

const API = 'https://api.stripe.com/v1';
const MAX_PAGES = 10;

const ZERO_DECIMAL = new Set(['bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga', 'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf']);
const toMajor = (amount: number, currency: string) => (ZERO_DECIMAL.has(currency) ? amount : amount / 100);
const auth = (key: string) => ({ Authorization: `Bearer ${key}` });

/** Aceita chave restrita (rk_) ou secreta (sk_); chave publicável não lê nada. */
export function validateStripeKey(key: string): string | null {
  if (/^pk_/.test(key)) return 'Essa é a chave publicável (pk_). Use uma chave restrita (rk_…) com permissão de leitura.';
  if (!/^(rk|sk)_(live|test)_[A-Za-z0-9]{10,}$/.test(key)) return 'Chave inválida. Ela começa com rk_live_ (ou rk_test_) e é criada em Stripe → Desenvolvedores → Chaves de API.';
  return null;
}

export async function testStripe(key: string, fetchImpl: FetchLike = defaultFetch): Promise<{ label: string }> {
  const balance = await getJson(fetchImpl, `${API}/balance`, auth(key), 'Stripe');
  return { label: balance?.livemode ? 'Conta real' : 'Modo de teste' };
}

const monthKey = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 7);

/** Mensalização de um preço recorrente. */
export function monthlyFactor(interval: string, count = 1): number {
  const n = Math.max(1, count || 1);
  switch (interval) {
    case 'day': return 30 / n;
    case 'week': return 52 / 12 / n;
    case 'month': return 1 / n;
    case 'year': return 1 / (12 * n);
    default: return 0;
  }
}

export async function fetchStripe(key: string, fetchImpl: FetchLike = defaultFetch, now: Date = new Date()): Promise<StripeSummary> {
  const notes: string[] = [];
  const balance = await getJson(fetchImpl, `${API}/balance`, auth(key), 'Stripe');
  const livemode = Boolean(balance?.livemode);

  // 12 meses, incluindo o atual.
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const fromUnix = Math.floor(from.getTime() / 1000);
  const perCurrency = new Map<string, Map<string, StripeMonth>>();
  let truncated = false;

  try {
    let after: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = `${API}/balance_transactions?limit=100&created[gte]=${fromUnix}${after ? `&starting_after=${after}` : ''}`;
      const res = await getJson(fetchImpl, url, auth(key), 'Stripe');
      const rows: any[] = res?.data ?? [];
      for (const t of rows) {
        const cur = String(t.currency || 'usd').toLowerCase();
        const month = monthKey(t.created);
        const byMonth = perCurrency.get(cur) ?? new Map<string, StripeMonth>();
        const m = byMonth.get(month) ?? { month, gross: 0, fees: 0, refunds: 0, net: 0 };
        const type = String(t.type);
        if (type === 'charge' || type === 'payment') {
          m.gross += toMajor(t.amount, cur);
          m.fees += toMajor(t.fee || 0, cur);
        } else if (type === 'refund' || type === 'payment_refund') {
          m.refunds += toMajor(-t.amount, cur);
          m.fees += toMajor(t.fee || 0, cur); // taxa devolvida vem negativa
        }
        byMonth.set(month, m);
        perCurrency.set(cur, byMonth);
      }
      if (!res?.has_more || rows.length === 0) break;
      after = rows[rows.length - 1].id;
      if (page === MAX_PAGES - 1) truncated = true;
    }
  } catch (err) {
    if (err instanceof IntegrationError && err.status === 403) notes.push('A chave não tem permissão para ler as transações (Saldo → Leitura). Receita por mês indisponível.');
    else throw err;
  }

  // Moeda principal: a de maior volume bruto.
  const volume = (cur: string) => [...(perCurrency.get(cur)?.values() ?? [])].reduce((s, m) => s + m.gross, 0);
  const currencies = [...perCurrency.keys()].sort((a, b) => volume(b) - volume(a));
  const currency = currencies[0] ?? String(balance?.available?.[0]?.currency || 'brl').toLowerCase();
  const otherCurrencies = currencies.slice(1).map(c => c.toUpperCase());
  if (otherCurrencies.length) notes.push(`Há movimento em outras moedas (${otherCurrencies.join(', ')}); só ${currency.toUpperCase()} está somado.`);

  const months: StripeMonth[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + i, 1));
    const key = d.toISOString().slice(0, 7);
    const m = perCurrency.get(currency)?.get(key) ?? { month: key, gross: 0, fees: 0, refunds: 0, net: 0 };
    months.push({ ...m, net: m.gross - m.fees - m.refunds });
  }
  if (truncated) notes.push('Muitas transações: os meses mais antigos podem estar incompletos.');

  // Receita recorrente das assinaturas ativas.
  let mrr: number | null = null;
  let activeSubscriptions: number | null = null;
  try {
    let after: string | undefined;
    let total = 0, count = 0;
    for (let page = 0; page < 5; page++) {
      const res = await getJson(fetchImpl, `${API}/subscriptions?status=active&limit=100${after ? `&starting_after=${after}` : ''}`, auth(key), 'Stripe');
      const rows: any[] = res?.data ?? [];
      for (const sub of rows) {
        count += 1;
        for (const item of sub.items?.data ?? []) {
          const price = item.price;
          if (!price?.recurring || String(price.currency).toLowerCase() !== currency) continue;
          total += toMajor(price.unit_amount || 0, currency) * (item.quantity ?? 1) * monthlyFactor(price.recurring.interval, price.recurring.interval_count);
        }
      }
      if (!res?.has_more || rows.length === 0) break;
      after = rows[rows.length - 1].id;
    }
    mrr = Math.round(total * 100) / 100;
    activeSubscriptions = count;
  } catch (err) {
    if (err instanceof IntegrationError && err.status === 403) notes.push('A chave não tem permissão para ler assinaturas; receita recorrente indisponível.');
    else throw err;
  }

  const sum = (rows: any[] | undefined) => (rows ?? []).filter(r => String(r.currency).toLowerCase() === currency).reduce((s, r) => s + toMajor(r.amount, currency), 0);
  return {
    provider: 'stripe', currency: currency.toUpperCase(), livemode, months, mrr, activeSubscriptions,
    available: sum(balance?.available), pending: sum(balance?.pending), truncated, otherCurrencies, notes
  };
}
