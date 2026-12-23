import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { generateKeyPairSync, createSign } from 'node:crypto';

const SECRET_TASK = {
  id: 't1', projectId: 'p1', columnId: 'c1', title: 'Atividade', position: 0, priority: 'MEDIA',
  description: 'Público.\n\n:::sensivel\nsenha=1234\n:::', createdById: 'dono', createdByName: 'Dono', createdAt: '', updatedAt: ''
};

vi.mock('../services/server/cloudSqlDb', async importOriginal => {
  const real = await importOriginal<typeof import('../services/server/cloudSqlDb')>();
  return {
    ...real,
    fetchCloudSqlTasks: vi.fn(async () => [SECRET_TASK]),
    fetchCloudSqlProjects: vi.fn(async () => [{ id: 'p1', ownerId: 'dono', visibility: 'PUBLIC', links: [] }]),
    fetchViewableProjectIds: vi.fn(async (_ids: string[], uid: string) => ({ ids: new Set(uid === 'dono' ? ['p1'] : []) }))
  };
});

import { handleApiRequest } from '../services/server/apiHandler';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (uid: string) => {
  const nowSec = Math.floor(Date.now() / 1000);
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ aud: 'proj-teste', iss: 'https://securetoken.google.com/proj-teste', sub: uid, iat: nowSec, exp: nowSec + 3600 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};

const get = async (headers: Record<string, string>) => {
  const res = await handleApiRequest({ method: 'GET', path: '/api/v1/cloudsql/tasks', headers, queryParams: { projectId: 'p1' } });
  return { status: res.statusCode, text: res.body };
};

describe('GET /api/v1/cloudsql/tasks com texto sensível', () => {
  const realFetch = globalThis.fetch;
  beforeAll(() => {
    process.env.FIREBASE_PROJECT_ID = 'proj-teste';
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=60' } })) as any;
  });
  afterAll(() => { globalThis.fetch = realFetch; delete process.env.FIREBASE_PROJECT_ID; });

  it('visitante anônimo não recebe o trecho sensível', async () => {
    const r = await get({});
    expect(r.status).toBe(200);
    expect(r.text).toContain('Público.');
    expect(r.text).not.toMatch(/1234|sensivel/i);
  });

  it('forjar X-User-Id do dono NÃO libera', async () => {
    expect((await get({ 'X-User-Id': 'dono' })).text).not.toContain('1234');
  });

  it('ID token falso ou de outro usuário não libera', async () => {
    expect((await get({ 'X-Firebase-Token': 'a.b.c' })).text).not.toContain('1234');
    expect((await get({ 'X-Firebase-Token': idToken('estranho') })).text).not.toContain('1234');
  });

  it('ID token verificado do dono recebe o texto completo', async () => {
    const r = await get({ 'X-Firebase-Token': idToken('dono') });
    expect(r.text).toContain('senha=1234');
  });

  it('token de API do usuário (demo) segue a mesma regra de vínculo', async () => {
    // usuário demo não é dono de p1 no mock
    expect((await get({ authorization: 'Bearer gp_live_demo_token_123' })).text).not.toContain('1234');
  });
});
