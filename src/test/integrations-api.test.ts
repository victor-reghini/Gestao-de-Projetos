import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { generateKeyPairSync, createSign } from 'node:crypto';

const store = vi.hoisted(() => new Map<string, any>());
const k = (o: string, p: string) => `${o}|${p}`;

vi.mock('../services/server/cloudSqlDb', async importOriginal => {
  const real = await importOriginal<typeof import('../services/server/cloudSqlDb')>();
  return {
    ...real,
    listIntegrationCredentials: vi.fn(async (owner: string) => [...store.values()].filter(r => r.owner === owner).map(r => r.row)),
    saveIntegrationCredential: vi.fn(async (owner: string, provider: string, secretEnc: string, label: string, hint: string) => {
      store.set(k(owner, provider), { owner, row: { provider, secretEnc, label, hint, connectedAt: new Date().toISOString(), lastSyncAt: null, lastError: null } });
    }),
    deleteIntegrationCredential: vi.fn(async (owner: string, provider: string) => { store.delete(k(owner, provider)); }),
    recordIntegrationResult: vi.fn(async (owner: string, provider: string, error: string | null) => {
      const e = store.get(k(owner, provider)); if (e) e.row.lastError = error;
    }),
    getUserByApiToken: vi.fn(async (t: string) => (t === 'gp_do_dono' ? { id: 'dono', name: 'Dono', email: 'd@x.com', isSuperUser: false } : null))
  };
});

import { handleApiRequest } from '../services/server/apiHandler';

/** Chave de mentira montada em tempo de execução (o literal inteiro no código dispara o bloqueio de segredos do GitHub). */
const fakeKey = (kind: string, mode: string, rest: string) => [kind, mode, rest].join('_');

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (uid: string) => {
  const n = Math.floor(Date.now() / 1000);
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ aud: 'proj-teste', iss: 'https://securetoken.google.com/proj-teste', sub: uid, iat: n, exp: n + 3600 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const call = (method: string, path: string, opts: { headers?: Record<string, string>; body?: any; query?: Record<string, string> } = {}) =>
  handleApiRequest({ method, path: `/api/v1/${path}`, headers: opts.headers || {}, body: opts.body, queryParams: opts.query }).then(r => ({ status: r.statusCode, json: r.body ? JSON.parse(r.body) : null, text: r.body || '' }));

const AS = (uid: string) => ({ 'X-Firebase-Token': idToken(uid) });
const STRIPE_KEY = fakeKey('rk', 'live', 'abcdefghijklmnopqrstuvwx');

describe('API de integrações', () => {
  const realFetch = globalThis.fetch;
  let provider: (url: string) => { status?: number; body: unknown };
  beforeAll(() => {
    process.env.FIREBASE_PROJECT_ID = 'proj-teste';
    process.env.INTEGRATIONS_SECRET = 'segredo-de-teste';
    globalThis.fetch = vi.fn(async (url: any) => {
      const u = String(url);
      if (u.includes('securetoken') || u.includes('googleapis.com')) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=60' } });
      const r = provider(u);
      return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
    }) as any;
  });
  afterAll(() => { globalThis.fetch = realFetch; delete process.env.FIREBASE_PROJECT_ID; delete process.env.INTEGRATIONS_SECRET; });
  beforeEach(() => {
    store.clear();
    provider = url => url.includes('/v1/balance_transactions') ? { body: { has_more: false, data: [] } }
      : url.includes('/v1/subscriptions') ? { body: { has_more: false, data: [] } }
      : url.includes('/v1/balance') ? { body: { livemode: true, available: [{ amount: 100, currency: 'brl' }], pending: [] } }
      : { status: 404, body: {} };
  });

  it.each([
    ['GET', 'integrations'], ['POST', 'integrations/save'], ['POST', 'integrations/remove'], ['GET', 'integrations/data']
  ])('%s %s exige login de verdade: sem identidade, X-User-Id forjado e token de API dão 401', async (method, path) => {
    const body = { provider: 'stripe', secret: STRIPE_KEY };
    expect((await call(method, path, { body })).status).toBe(401);
    expect((await call(method, path, { body, headers: { 'X-User-Id': 'dono' }, query: { userId: 'dono' } })).status).toBe(401);
    expect((await call(method, path, { body, headers: { Authorization: 'Bearer gp_do_dono' } })).status).toBe(401);
  });

  it('lista tudo desconectado no começo, e informa que há cofre', async () => {
    const r = await call('GET', 'integrations', { headers: AS('dono') });
    expect(r.status).toBe(200);
    expect(r.json.data.map((s: any) => [s.provider, s.connected])).toEqual([['stripe', false], ['hostinger', false], ['netlify', false]]);
    expect(r.json.canStore).toBe(true);
  });

  it('salva depois de testar no provedor; o segredo fica cifrado e nunca volta na resposta', async () => {
    const r = await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: STRIPE_KEY } });
    expect(r.status).toBe(200);
    expect(r.json.data).toMatchObject({ provider: 'stripe', connected: true, label: 'Conta real', hint: '…uvwx' });
    expect(r.text).not.toContain(STRIPE_KEY);

    const saved = store.get(k('dono', 'stripe')).row;
    expect(saved.secretEnc).not.toContain('abcdefghijklmnop');
    expect(saved.secretEnc.startsWith('v1.')).toBe(true);

    const list = await call('GET', 'integrations', { headers: AS('dono') });
    expect(list.text).not.toContain(STRIPE_KEY);
    expect(list.text).not.toContain(saved.secretEnc);
    expect(list.json.data[0]).toMatchObject({ connected: true, hint: '…uvwx' });
  });

  it('token recusado pelo provedor não é salvo', async () => {
    provider = () => ({ status: 401, body: {} });
    const r = await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: STRIPE_KEY } });
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/recusado/);
    expect(store.size).toBe(0);
  });

  it('formato inválido, provedor desconhecido e token vazio dão 400', async () => {
    expect((await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: fakeKey('pk', 'live', 'abcdefghijklmnop') } })).status).toBe(400);
    expect((await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'paypal', secret: 'x' } })).status).toBe(400);
    expect((await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: '  ' } })).status).toBe(400);
  });

  it('cada pessoa só vê e consulta as próprias integrações', async () => {
    await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: STRIPE_KEY } });
    const other = await call('GET', 'integrations', { headers: AS('outro') });
    expect(other.json.data.every((s: any) => !s.connected)).toBe(true);
    expect((await call('GET', 'integrations/data', { headers: AS('outro') })).json.data).toEqual([]);
    await call('POST', 'integrations/remove', { headers: AS('outro'), body: { provider: 'stripe' } });
    expect(store.has(k('dono', 'stripe'))).toBe(true);
  });

  it('data: consulta o provedor com o segredo decifrado e devolve o resumo', async () => {
    await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: STRIPE_KEY } });
    const r = await call('GET', 'integrations/data', { headers: AS('dono') });
    expect(r.status).toBe(200);
    expect(r.json.data[0]).toMatchObject({ provider: 'stripe', ok: true });
    expect(r.json.data[0].data.available).toBe(1);
    expect(r.text).not.toContain(STRIPE_KEY);
  });

  it('data: erro do provedor vira resultado com ok=false e fica registrado; não derruba a resposta', async () => {
    await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: STRIPE_KEY } });
    provider = () => ({ status: 401, body: {} });
    const r = await call('GET', 'integrations/data', { headers: AS('dono') });
    expect(r.json.data[0]).toMatchObject({ ok: false });
    expect(store.get(k('dono', 'stripe')).row.lastError).toMatch(/recusado/);
  });

  it('data: se a chave do servidor mudou, pede para informar o token de novo', async () => {
    await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: STRIPE_KEY } });
    process.env.INTEGRATIONS_SECRET = 'outra-chave';
    const r = await call('GET', 'integrations/data', { headers: AS('dono') });
    process.env.INTEGRATIONS_SECRET = 'segredo-de-teste';
    expect(r.json.data[0].ok).toBe(false);
    expect(r.json.data[0].error).toMatch(/informe-o novamente/i);
  });

  it('remove apaga o token', async () => {
    await call('POST', 'integrations/save', { headers: AS('dono'), body: { provider: 'stripe', secret: STRIPE_KEY } });
    expect((await call('POST', 'integrations/remove', { headers: AS('dono'), body: { provider: 'stripe' } })).status).toBe(200);
    expect(store.size).toBe(0);
  });
});
