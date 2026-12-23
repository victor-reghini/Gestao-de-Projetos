import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { generateKeyPairSync, createSign } from 'node:crypto';

const store = vi.hoisted(() => new Map<string, any>());

vi.mock('../services/server/cloudSqlDb', async importOriginal => {
  const real = await importOriginal<typeof import('../services/server/cloudSqlDb')>();
  const row = (id: string, v: any) => ({ id, ...v, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' });
  return {
    ...real,
    listLedgerEntries: vi.fn(async (owner: string) => [...store.values()].filter(r => r.owner === owner).map(r => r.row)),
    createLedgerEntry: vi.fn(async (owner: string, id: string, v: any) => { const r = row(id, v); store.set(id, { owner, row: r }); return r; }),
    updateLedgerEntry: vi.fn(async (owner: string, id: string, v: any) => {
      const e = store.get(id); if (!e || e.owner !== owner) return null;
      e.row = { ...e.row, ...v, updatedAt: '2026-02-02T00:00:00.000Z' }; return e.row;
    }),
    deleteLedgerEntry: vi.fn(async (owner: string, id: string) => { const e = store.get(id); if (!e || e.owner !== owner) return false; store.delete(id); return true; }),
    getUserByApiToken: vi.fn(async (t: string) => (t === 'gp_do_dono' ? { id: 'dono', name: 'Dono', email: 'd@x.com', isSuperUser: false } : null))
  };
});

import { handleApiRequest } from '../services/server/apiHandler';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (uid: string) => {
  const n = Math.floor(Date.now() / 1000);
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ aud: 'proj-teste', iss: 'https://securetoken.google.com/proj-teste', sub: uid, iat: n, exp: n + 3600 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const call = (method: string, path: string, opts: { headers?: Record<string, string>; body?: any; query?: Record<string, string> } = {}) =>
  handleApiRequest({ method, path: `/api/v1/${path}`, headers: opts.headers || {}, body: opts.body, queryParams: opts.query }).then(r => ({ status: r.statusCode, json: r.body ? JSON.parse(r.body) : null }));
const AS = (uid: string) => ({ 'X-Firebase-Token': idToken(uid) });
const valid = { kind: 'cost', name: 'Firebase', tool: 'Firebase / Google Cloud', amount: 42.5, currency: 'BRL', recurrence: 'monthly', startDate: '2026-01-05' };

describe('API do registro manual de custos', () => {
  const realFetch = globalThis.fetch;
  beforeAll(() => {
    process.env.FIREBASE_PROJECT_ID = 'proj-teste';
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=60' } })) as any;
  });
  afterAll(() => { globalThis.fetch = realFetch; delete process.env.FIREBASE_PROJECT_ID; });
  beforeEach(() => store.clear());

  it.each([['GET', 'ledger'], ['POST', 'ledger'], ['PUT', 'ledger/x'], ['DELETE', 'ledger/x']])(
    '%s %s: sem login de verdade (nada, X-User-Id forjado ou token de API) dá 401', async (method, path) => {
      expect((await call(method, path, { body: valid })).status).toBe(401);
      expect((await call(method, path, { body: valid, headers: { 'X-User-Id': 'dono' }, query: { userId: 'dono' } })).status).toBe(401);
      expect((await call(method, path, { body: valid, headers: { Authorization: 'Bearer gp_do_dono' } })).status).toBe(401);
      expect(store.size).toBe(0);
    });

  it('cria, lista, edita e exclui o próprio lançamento', async () => {
    const created = await call('POST', 'ledger', { headers: AS('dono'), body: valid });
    expect(created.status).toBe(201);
    const id = created.json.data.id as string;
    expect(id).toMatch(/^led_/);
    expect(created.json.data).toMatchObject({ name: 'Firebase', amount: 42.5, currency: 'BRL', endDate: null });

    expect((await call('GET', 'ledger', { headers: AS('dono') })).json.data).toHaveLength(1);

    const edited = await call('PUT', `ledger/${id}`, { headers: AS('dono'), body: { ...valid, amount: '50,00', endDate: '2026-12-31' } });
    expect(edited.status).toBe(200);
    expect(edited.json.data).toMatchObject({ amount: 50, endDate: '2026-12-31' });

    expect((await call('DELETE', `ledger/${id}`, { headers: AS('dono') })).status).toBe(200);
    expect((await call('GET', 'ledger', { headers: AS('dono') })).json.data).toEqual([]);
  });

  it('valida: dados inválidos dão 400 e nada é gravado', async () => {
    for (const patch of [{ amount: -1 }, { name: '' }, { kind: 'x' }, { startDate: '2026-13-01' }, { currency: 'REAL' }]) {
      const r = await call('POST', 'ledger', { headers: AS('dono'), body: { ...valid, ...patch } });
      expect(r.status).toBe(400);
      expect(r.json.error).toBeTruthy();
    }
    expect(store.size).toBe(0);
  });

  it('ninguém vê, altera ou apaga o lançamento de outra pessoa', async () => {
    const id = (await call('POST', 'ledger', { headers: AS('dono'), body: valid })).json.data.id;
    expect((await call('GET', 'ledger', { headers: AS('outro') })).json.data).toEqual([]);
    expect((await call('PUT', `ledger/${id}`, { headers: AS('outro'), body: { ...valid, name: 'invadido' } })).status).toBe(404);
    expect((await call('DELETE', `ledger/${id}`, { headers: AS('outro') })).status).toBe(404);
    expect(store.get(id).row.name).toBe('Firebase');
  });

  it('o dono vem do token, não do corpo da requisição', async () => {
    const r = await call('POST', 'ledger', { headers: AS('dono'), body: { ...valid, ownerId: 'outro', owner_id: 'outro' } });
    expect(r.status).toBe(201);
    expect(store.get(r.json.data.id).owner).toBe('dono');
    expect(r.json.data.ownerId).toBeUndefined();
  });
});
