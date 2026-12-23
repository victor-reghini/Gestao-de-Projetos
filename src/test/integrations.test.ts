import { describe, it, expect } from 'vitest';
import { decryptSecret, encryptSecret, isSecretBoxAvailable, SecretBoxError } from '@/services/server/secretBox';
import { fetchStripe, monthlyFactor, validateStripeKey, testStripe } from '@/services/server/integrations/stripe';
import { fetchHostinger, monthsInPeriod, normalizeHostingerSubscription, validateHostingerToken } from '@/services/server/integrations/hostinger';
import { fetchNetlify, validateNetlifyToken } from '@/services/server/integrations/netlify';
import { loadSummary, verifyCredential, IntegrationError } from '@/services/server/integrations';
import type { FetchLike } from '@/services/server/integrations/http';

/** Chave de mentira montada em tempo de execução (o literal inteiro no código dispara o bloqueio de segredos do GitHub). */
const fakeKey = (kind: string, mode: string, rest: string) => [kind, mode, rest].join('_');

/** fetch falso: responde por prefixo de URL e guarda o que foi chamado. */
function fakeFetch(routes: Record<string, { status?: number; body?: unknown } | ((url: string) => { status?: number; body?: unknown })>) {
  const calls: { url: string; headers?: Record<string, string> }[] = [];
  const impl: FetchLike = async (url, init) => {
    calls.push({ url, headers: init?.headers });
    const key = Object.keys(routes).find(k => url.startsWith(k));
    if (!key) return { ok: false, status: 404, json: async () => ({}) };
    const r = typeof routes[key] === 'function' ? (routes[key] as any)(url) : routes[key];
    const status = r.status ?? 200;
    return { ok: status >= 200 && status < 300, status, json: async () => r.body };
  };
  return { impl, calls };
}

describe('cofre de segredos', () => {
  const env = { INTEGRATIONS_SECRET: 'chave-de-teste' } as NodeJS.ProcessEnv;
  it('cifra e decifra, sem deixar o texto às claras', () => {
    const box = encryptSecret(fakeKey('rk', 'live', 'segredo123'), 'u1:stripe', env);
    expect(box.startsWith('v1.')).toBe(true);
    expect(box).not.toContain('segredo123');
    expect(decryptSecret(box, 'u1:stripe', env)).toBe(fakeKey('rk', 'live', 'segredo123'));
  });
  it('cada cifragem é diferente (IV aleatório)', () => {
    expect(encryptSecret('x', 'c', env)).not.toBe(encryptSecret('x', 'c', env));
  });
  it('não abre com outro contexto (dono/provedor), outra chave ou dado adulterado', () => {
    const box = encryptSecret('segredo', 'u1:stripe', env);
    expect(() => decryptSecret(box, 'u2:stripe', env)).toThrow(SecretBoxError);
    expect(() => decryptSecret(box, 'u1:stripe', { INTEGRATIONS_SECRET: 'outra' } as NodeJS.ProcessEnv)).toThrow(SecretBoxError);
    const parts = box.split('.'); parts[3] = Buffer.from('adulterado').toString('base64url');
    expect(() => decryptSecret(parts.join('.'), 'u1:stripe', env)).toThrow(SecretBoxError);
    expect(() => decryptSecret('lixo', 'u1:stripe', env)).toThrow(SecretBoxError);
  });
  it('na falta de INTEGRATIONS_SECRET usa DATABASE_URL; sem nenhum, recusa', () => {
    const viaDb = { DATABASE_URL: 'postgres://x' } as NodeJS.ProcessEnv;
    expect(decryptSecret(encryptSecret('a', 'c', viaDb), 'c', viaDb)).toBe('a');
    expect(isSecretBoxAvailable({} as NodeJS.ProcessEnv)).toBe(false);
    expect(() => encryptSecret('a', 'c', {} as NodeJS.ProcessEnv)).toThrow(/Sem chave/);
  });
});

describe('validação de formato dos tokens', () => {
  it('Stripe: recusa chave publicável e lixo, aceita restrita e secreta', () => {
    expect(validateStripeKey(fakeKey('pk', 'live', 'abcdefghijklmnop'))).toMatch(/publicável/);
    expect(validateStripeKey('qualquer coisa')).toMatch(/inválida/i);
    expect(validateStripeKey(fakeKey('rk', 'live', 'abcdefghijklmnopqrstuv'))).toBeNull();
    expect(validateStripeKey(fakeKey('sk', 'test', 'abcdefghijklmnopqrstuv'))).toBeNull();
  });
  it('Hostinger e Netlify: recusam token curto/com espaço', () => {
    expect(validateHostingerToken('curto')).not.toBeNull();
    expect(validateHostingerToken('a'.repeat(40))).toBeNull();
    expect(validateNetlifyToken('tem espaço aqui e é longo o bastante')).not.toBeNull();
    expect(validateNetlifyToken('nfp_' + 'a'.repeat(30))).toBeNull();
  });
});

describe('Stripe', () => {
  const KEY = fakeKey('rk', 'live', 'abcdefghijklmnopqrstuv');
  const NOW = new Date('2026-12-23T12:00:00Z');
  const unix = (d: string) => Math.floor(new Date(d).getTime() / 1000);

  it('mensaliza preços recorrentes', () => {
    expect(monthlyFactor('month')).toBe(1);
    expect(monthlyFactor('year')).toBeCloseTo(1 / 12);
    expect(monthlyFactor('month', 3)).toBeCloseTo(1 / 3);
    expect(monthlyFactor('week')).toBeCloseTo(52 / 12);
    expect(monthlyFactor('???')).toBe(0);
  });

  it('soma receita bruta, taxas, reembolsos e líquido por mês, ignorando repasses', async () => {
    const { impl, calls } = fakeFetch({
      'https://api.stripe.com/v1/balance_transactions': { body: { has_more: false, data: [
        { id: 'a', type: 'charge', amount: 10000, fee: 400, currency: 'brl', created: unix('2026-12-02') },
        { id: 'b', type: 'charge', amount: 5000, fee: 250, currency: 'brl', created: unix('2026-12-10') },
        { id: 'c', type: 'refund', amount: -2000, fee: 0, currency: 'brl', created: unix('2026-12-11') },
        { id: 'd', type: 'payout', amount: -9000, fee: 0, currency: 'brl', created: unix('2026-12-12') },
        { id: 'e', type: 'charge', amount: 3000, fee: 100, currency: 'brl', created: unix('2026-11-20') },
        { id: 'f', type: 'charge', amount: 999, fee: 10, currency: 'usd', created: unix('2026-12-03') }
      ] } },
      'https://api.stripe.com/v1/subscriptions': { body: { has_more: false, data: [
        { id: 's1', items: { data: [{ quantity: 2, price: { currency: 'brl', unit_amount: 2900, recurring: { interval: 'month', interval_count: 1 } } }] } },
        { id: 's2', items: { data: [{ quantity: 1, price: { currency: 'brl', unit_amount: 12000, recurring: { interval: 'year', interval_count: 1 } } }] } }
      ] } },
      'https://api.stripe.com/v1/balance': { body: { livemode: true, available: [{ amount: 12345, currency: 'brl' }], pending: [{ amount: 500, currency: 'brl' }] } }
    });
    const s = await fetchStripe(KEY, impl, NOW);
    expect(s.currency).toBe('BRL');
    expect(s.months).toHaveLength(12);
    expect(s.months[11]).toMatchObject({ month: '2026-12', gross: 150, fees: 6.5, refunds: 20 });
    expect(s.months[11].net).toBeCloseTo(123.5);
    expect(s.months[10]).toMatchObject({ month: '2026-11', gross: 30 });
    expect(s.months[0].month).toBe('2026-01');
    expect(s.mrr).toBe(68);               // 2 × 29 + 120/12
    expect(s.activeSubscriptions).toBe(2);
    expect(s.available).toBe(123.45);
    expect(s.pending).toBe(5);
    expect(s.otherCurrencies).toEqual(['USD']);
    expect(s.notes.join(' ')).toMatch(/outras moedas/);
    expect(calls.every(c => c.headers?.Authorization === `Bearer ${KEY}`)).toBe(true);
  });

  it('chave sem permissão para assinaturas ainda traz a receita, com aviso', async () => {
    const { impl } = fakeFetch({
      'https://api.stripe.com/v1/balance_transactions': { body: { has_more: false, data: [] } },
      'https://api.stripe.com/v1/subscriptions': { status: 403, body: {} },
      'https://api.stripe.com/v1/balance': { body: { livemode: false, available: [], pending: [] } }
    });
    const s = await fetchStripe(KEY, impl, NOW);
    expect(s.mrr).toBeNull();
    expect(s.notes.join(' ')).toMatch(/assinaturas/);
  });

  it('token recusado vira mensagem clara, sem vazar a chave', async () => {
    const { impl } = fakeFetch({ 'https://api.stripe.com/v1/balance': { status: 401, body: { error: KEY } } });
    const err = await testStripe(KEY, impl).catch(e => e);
    expect(err).toBeInstanceOf(IntegrationError);
    expect(err.message).toMatch(/recusado/);
    expect(err.message).not.toContain(KEY);
  });

  it('pagina as transações', async () => {
    let n = 0;
    const { impl } = fakeFetch({
      'https://api.stripe.com/v1/balance_transactions': url => {
        n += 1;
        return n === 1
          ? { body: { has_more: true, data: [{ id: 'x1', type: 'charge', amount: 100, fee: 0, currency: 'brl', created: unix('2026-12-01') }] } }
          : { body: { has_more: false, data: [{ id: 'x2', type: 'charge', amount: 200, fee: 0, currency: 'brl', created: unix('2026-12-01') }] } };
      },
      'https://api.stripe.com/v1/subscriptions': { body: { has_more: false, data: [] } },
      'https://api.stripe.com/v1/balance': { body: { livemode: true, available: [], pending: [] } }
    });
    const s = await fetchStripe(KEY, impl, NOW);
    expect(n).toBe(2);
    expect(s.months[11].gross).toBe(3);
  });
});

describe('Hostinger', () => {
  it('converte centavos e períodos em custo mensal', () => {
    expect(monthsInPeriod(1, 'year')).toBe(12);
    expect(monthsInPeriod(12, 'month')).toBe(12);
    const s = normalizeHostingerSubscription({ id: 'a', name: 'Cloud Startup', status: 'active', billing_period: 12, billing_period_unit: 'month', currency_code: 'brl', total_price: 29880, renewal_price: 49880, is_auto_renewed: true });
    expect(s.periodPrice).toBe(498.8);
    expect(s.monthlyCost).toBe(41.57);
    expect(s.currency).toBe('BRL');
    expect(s.periodLabel).toBe('a cada 12 meses');
    expect(s.counts).toBe(true);
  });

  it('só conta assinaturas ativas com renovação automática e soma por moeda', async () => {
    const { impl, calls } = fakeFetch({ 'https://developers.hostinger.com/api/billing/v1/subscriptions': { body: [
      { id: '1', name: 'Hosting', status: 'active', billing_period: 1, billing_period_unit: 'month', currency_code: 'BRL', total_price: 1990, renewal_price: 1990, is_auto_renewed: true },
      { id: '2', name: 'Domínio', status: 'active', billing_period: 1, billing_period_unit: 'year', currency_code: 'BRL', total_price: 4800, renewal_price: 4800, is_auto_renewed: true },
      { id: '3', name: 'Velho', status: 'cancelled', billing_period: 1, billing_period_unit: 'month', currency_code: 'BRL', total_price: 9900, renewal_price: 9900, is_auto_renewed: false },
      { id: '4', name: 'Manual', status: 'active', billing_period: 1, billing_period_unit: 'year', currency_code: 'BRL', total_price: 6000, renewal_price: 6000, is_auto_renewed: false },
      { id: '5', name: 'VPS', status: 'active', billing_period: 1, billing_period_unit: 'month', currency_code: 'USD', total_price: 500, renewal_price: 500, is_auto_renewed: true }
    ] } });
    const h = await fetchHostinger('t'.repeat(30), impl);
    expect(h.monthlyTotals).toEqual([{ currency: 'BRL', amount: 23.9 }, { currency: 'USD', amount: 5 }]);
    expect(h.subscriptions.filter(s => s.counts).map(s => s.id).sort()).toEqual(['1', '2', '5']);
    expect(h.notes.join(' ')).toMatch(/renovação automática/);
    expect(h.notes.join(' ')).toMatch(/moeda/);
    expect(calls[0].headers?.Authorization).toBe(`Bearer ${'t'.repeat(30)}`);
  });
});

describe('Netlify', () => {
  it('resume planos, uso e minutos de build, tolerando falha em uma consulta', async () => {
    const { impl } = fakeFetch({
      'https://api.netlify.com/api/v1/accounts': { body: [
        { id: 'a1', name: 'Minha equipe', slug: 'eu', type_name: 'Free', billing_period: 'monthly', capabilities: { sites: { used: 12, included: 500 }, collaborators: { used: 1, included: 1 } } },
        { id: 'a2', name: 'Outra', type_name: 'Pro' }
      ] },
      'https://api.netlify.com/api/v1/a1/builds/status': { body: [{ minutes: { current: 120, included_minutes: '300', previous: 80, period_end_date: '2026-12-31T00:00:00Z' } }] },
      'https://api.netlify.com/api/v1/a2/builds/status': { status: 403, body: {} }
    });
    const n = await fetchNetlify('n'.repeat(30), impl);
    expect(n.accounts[0]).toMatchObject({ name: 'Minha equipe', plan: 'Free', sites: { used: 12, included: 500 }, buildMinutes: { used: 120, included: 300, previous: 80 } });
    expect(n.accounts[1].buildMinutes).toBeUndefined();
    expect(n.notes.join(' ')).toMatch(/Outra/);
    expect(n.notes.join(' ')).toMatch(/fatura/);
  });
});

describe('fachada', () => {
  it('verifyCredential valida o formato antes de chamar a rede', async () => {
    const { impl, calls } = fakeFetch({});
    await expect(verifyCredential('stripe', fakeKey('pk', 'live', 'abcdefghijklmnop'), impl)).rejects.toThrow(/publicável/);
    expect(calls).toHaveLength(0);
  });
  it('loadSummary devolve erro amigável em vez de lançar', async () => {
    const { impl } = fakeFetch({ 'https://developers.hostinger.com': { status: 401, body: {} } });
    const r = await loadSummary('hostinger', 't'.repeat(30), impl);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/recusado/);
  });
  it('erro de rede não vaza detalhes', async () => {
    const boom: FetchLike = async () => { throw new Error('ECONNRESET token=abc'); };
    const r = await loadSummary('netlify', 'n'.repeat(30), boom);
    expect(r.ok).toBe(false);
    expect(r.error).not.toContain('abc');
  });
});
