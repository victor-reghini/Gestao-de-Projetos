import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { generateKeyPairSync, createSign } from 'node:crypto';

const PUB = { id: 'p-pub', ownerId: 'dono', ownerName: 'Dono', visibility: 'PUBLIC', name: 'Público', slug: 'publico', links: [{ url: 'https://a', isPrivate: false }, { url: 'https://segredo', isPrivate: true }], members: [{ userId: 'm1', email: 'membro@x.com', role: 'editor' }], techProfile: { cost: 99 } };
const PRIV = { id: 'p-priv', ownerId: 'dono', ownerName: 'Dono', visibility: 'PRIVATE', name: 'Privado', slug: 'privado', links: [], members: [] };
const task = (id: string, projectId: string) => ({ id, projectId, columnId: 'c', title: id, position: 0, priority: 'MEDIA', createdById: 'dono', createdByName: 'Dono', createdAt: '', updatedAt: '' });
const sug = (id: string, projectId: string) => ({ id, projectId, authorName: 'Ana', authorEmail: 'ana@x.com', title: 't', description: 'd', status: 'ABERTO', createdAt: '', updatedAt: '' });

const db = vi.hoisted(() => ({
  persistTask: vi.fn(async () => {}), persistSuggestion: vi.fn(async () => {}), persistCloudSqlSystemSettings: vi.fn(async (s: any) => s),
  syncUserToCloudSql: vi.fn(async () => ({ isSuperUser: false })), deleteCloudSqlTask: vi.fn(async () => {}),
  generateUserApiToken: vi.fn(async () => 'gp_novo'), getUserApiToken: vi.fn(async () => 'gp_atual'), revokeUserApiToken: vi.fn(async () => {})
}));

vi.mock('../services/server/cloudSqlDb', async importOriginal => {
  const real = await importOriginal<typeof import('../services/server/cloudSqlDb')>();
  return {
    ...real,
    ...db,
    fetchCloudSqlProjects: vi.fn(async (uid?: string) => (uid ? [PUB, PRIV].filter(p => p.ownerId === uid) : [PUB, PRIV])),
    fetchCloudSqlProjectByIdOrSlug: vi.fn(async (k: string) => [PUB, PRIV].find(p => p.id === k || p.slug === k) || null),
    fetchCloudSqlTasks: vi.fn(async () => [task('t-pub', 'p-pub'), task('t-priv', 'p-priv')]),
    fetchCloudSqlSuggestions: vi.fn(async () => [sug('s-pub', 'p-pub'), sug('s-priv', 'p-priv')]),
    fetchCloudSqlColumns: vi.fn(async () => []), fetchCloudSqlDocuments: vi.fn(async () => []), fetchCloudSqlBugs: vi.fn(async () => []),
    fetchCloudSqlIdeas: vi.fn(async (uid?: string) => [{ id: 'i1', ownerId: 'dono', visibility: 'PRIVATE' }, { id: 'i2', ownerId: 'dono', visibility: 'PUBLIC' }].filter(i => !uid || i.ownerId === uid)),
    fetchViewableProjectIds: vi.fn(async (ids: string[], uid: string) => ({ ids: new Set(uid === 'dono' ? ids : []) })),
    checkCloudSqlSuperUser: vi.fn(async (uid?: string) => uid === 'admin'),
    getUserByApiToken: vi.fn(async (t: string) => (t === 'gp_do_dono' ? { id: 'dono', name: 'Dono', email: 'd@x.com', isSuperUser: false } : null))
  };
});

import { handleApiRequest } from '../services/server/apiHandler';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (uid: string, extra: object = {}) => {
  const nowSec = Math.floor(Date.now() / 1000);
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ aud: 'proj-teste', iss: 'https://securetoken.google.com/proj-teste', sub: uid, iat: nowSec, exp: nowSec + 3600, ...extra })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const call = (method: string, path: string, opts: { headers?: Record<string, string>; body?: any; query?: Record<string, string> } = {}) =>
  handleApiRequest({ method, path: `/api/v1/${path}`, headers: opts.headers || {}, body: opts.body, queryParams: opts.query }).then(r => ({ status: r.statusCode, json: r.body ? JSON.parse(r.body) : null, text: r.body }));

const FORGED = { 'X-User-Id': 'dono' };
const AS_DONO = { 'X-Firebase-Token': idToken('dono') };

describe('identidade verificada na API', () => {
  const realFetch = globalThis.fetch;
  beforeAll(() => {
    process.env.FIREBASE_PROJECT_ID = 'proj-teste';
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=60' } })) as any;
  });
  afterAll(() => { globalThis.fetch = realFetch; delete process.env.FIREBASE_PROJECT_ID; });
  beforeEach(() => vi.clearAllMocks());

  describe('escritas', () => {
    it.each(['sync-task', 'sync-column', 'sync-project', 'sync-idea', 'sync-document', 'delete-task', 'delete-column', 'delete-project', 'delete-idea', 'delete-document', 'delete-suggestion', 'delete-bug', 'sync-all', 'sync-user', 'system-settings'])(
      '%s sem identidade verificada devolve 401 (X-User-Id e requestingUserId forjados não valem)', async action => {
        const r = await call('POST', `cloudsql/${action}`, { headers: FORGED, body: { id: 'x', taskId: 'x', requestingUserId: 'dono', userId: 'dono', settings: {} }, query: { userId: 'dono' } });
        expect(r.status).toBe(401);
        expect(db.persistTask).not.toHaveBeenCalled();
        expect(db.deleteCloudSqlTask).not.toHaveBeenCalled();
      });

    it('token falso, de outro projeto ou malformado também é 401', async () => {
      expect((await call('POST', 'cloudsql/sync-task', { headers: { 'X-Firebase-Token': 'a.b.c' }, body: task('t', 'p-pub') })).status).toBe(401);
      expect((await call('POST', 'cloudsql/sync-task', { headers: { Authorization: 'Bearer gp_inventado' }, body: task('t', 'p-pub') })).status).toBe(401);
    });

    it('com ID token válido grava como o dono do token, ignorando requestingUserId do corpo', async () => {
      const r = await call('POST', 'cloudsql/sync-task', { headers: AS_DONO, body: { ...task('t1', 'p-pub'), requestingUserId: 'admin' } });
      expect(r.status).toBe(200);
      expect(db.persistTask).toHaveBeenCalledWith(expect.anything(), 'dono');
    });

    it('sync-user grava só o próprio cadastro (id vem do token, não do corpo)', async () => {
      await call('POST', 'cloudsql/sync-user', { headers: { 'X-Firebase-Token': idToken('ana', { email: 'ana@x.com', email_verified: true }) }, body: { id: 'dono', email: 'dono@x.com', name: 'Ana' } });
      expect(db.syncUserToCloudSql).toHaveBeenCalledWith(expect.objectContaining({ id: 'ana', email: 'ana@x.com' }), 'ana');
    });

    it('configurações do sistema: o e-mail só vale se for verificado', async () => {
      await call('POST', 'cloudsql/system-settings', { headers: { 'X-Firebase-Token': idToken('x', { email: 'admin@x.com', email_verified: false }) }, body: { settings: {} } });
      expect(db.persistCloudSqlSystemSettings).toHaveBeenLastCalledWith(expect.anything(), { id: 'x', email: undefined });
      await call('POST', 'cloudsql/system-settings', { headers: { 'X-Firebase-Token': idToken('x', { email: 'admin@x.com', email_verified: true }) }, body: { settings: {} } });
      expect(db.persistCloudSqlSystemSettings).toHaveBeenLastCalledWith(expect.anything(), { id: 'x', email: 'admin@x.com' });
    });

    it('envio de sugestão continua aberto a visitantes (sem login), com autoria nula', async () => {
      const r = await call('POST', 'cloudsql/sync-suggestion', { body: sug('novo', 'p-pub') });
      expect(r.status).toBe(200);
      expect(db.persistSuggestion).toHaveBeenCalledWith(expect.anything(), undefined);
    });
  });

  describe('token de API', () => {
    it('ver/gerar/revogar exige login de verdade; userId forjado e token de API não servem', async () => {
      for (const headers of [{}, FORGED, { Authorization: 'Bearer gp_do_dono' }] as Record<string, string>[]) {
        expect((await call('GET', 'user/api-token', { headers, query: { userId: 'dono' } })).status).toBe(401);
        expect((await call('POST', 'user/api-token', { headers, body: { userId: 'dono', action: 'generate' } })).status).toBe(401);
      }
      expect(db.generateUserApiToken).not.toHaveBeenCalled();
      expect(db.getUserApiToken).not.toHaveBeenCalled();
    });

    it('logado, só mexe no PRÓPRIO token (userId do corpo é ignorado)', async () => {
      const r = await call('POST', 'user/api-token', { headers: { 'X-Firebase-Token': idToken('ana') }, body: { userId: 'dono', action: 'generate' } });
      expect(r.status).toBe(200);
      expect(db.generateUserApiToken).toHaveBeenCalledWith('ana', 'ana');
    });
  });

  describe('leituras', () => {
    it('visitante e X-User-Id forjado só recebem projetos PÚBLICOS, sem membros nem ficha técnica nem links privados', async () => {
      for (const headers of [{}, FORGED]) {
        const r = await call('GET', 'cloudsql/projects', { headers, query: { userId: 'dono' } });
        expect(r.json.data.map((p: any) => p.id)).toEqual(['p-pub']);
        expect(r.text).not.toMatch(/membro@x\.com|segredo|"techProfile"/);
      }
    });

    it('o dono, com token, recebe os projetos dele (inclusive o privado)', async () => {
      const r = await call('GET', 'cloudsql/projects', { headers: AS_DONO });
      expect(r.json.data.map((p: any) => p.id).sort()).toEqual(['p-priv', 'p-pub']);
    });

    it('projeto privado por id/slug: 404 para visitante, forjado e para outro usuário logado; 200 para o dono', async () => {
      for (const headers of [{}, FORGED, { 'X-Firebase-Token': idToken('estranho') }] as Record<string, string>[]) {
        expect((await call('GET', 'cloudsql/projects', { headers, query: { id: 'p-priv' } })).status).toBe(404);
        expect((await call('GET', 'projects/privado', { headers })).status).toBe(404);
      }
      expect((await call('GET', 'cloudsql/projects', { headers: AS_DONO, query: { id: 'p-priv' } })).status).toBe(200);
    });

    it('atividades de projeto privado não saem para quem não é do projeto', async () => {
      for (const headers of [{}, FORGED, { 'X-Firebase-Token': idToken('estranho') }] as Record<string, string>[]) {
        const r = await call('GET', 'cloudsql/tasks', { headers });
        expect(r.json.data.map((t: any) => t.id)).toEqual(['t-pub']);
      }
      const dono = await call('GET', 'cloudsql/tasks', { headers: AS_DONO });
      expect(dono.json.data.map((t: any) => t.id).sort()).toEqual(['t-priv', 't-pub']);
    });

    it('e-mail de quem enviou sugestão só aparece para o time do projeto', async () => {
      const visitante = await call('GET', 'cloudsql/suggestions', { headers: FORGED });
      expect(visitante.text).not.toContain('ana@x.com');
      expect(visitante.json.data.map((s: any) => s.id)).toEqual(['s-pub']);
      expect((await call('GET', 'cloudsql/suggestions', { headers: AS_DONO })).text).toContain('ana@x.com');
    });

    it('ideias: visitante só vê as PÚBLICAS; forjar o dono não adianta', async () => {
      const r = await call('GET', 'cloudsql/ideas', { headers: FORGED, query: { userId: 'dono' } });
      expect(r.json.data.map((i: any) => i.id)).toEqual(['i2']);
      expect((await call('GET', 'cloudsql/ideas', { headers: AS_DONO })).json.data).toHaveLength(2);
    });

    it('/all aplica os mesmos filtros', async () => {
      const r = await call('GET', 'cloudsql/all', { headers: FORGED, query: { userId: 'dono' } });
      expect(r.json.data.projects.map((p: any) => p.id)).toEqual(['p-pub']);
      expect(r.json.data.tasks.map((t: any) => t.id)).toEqual(['t-pub']);
      expect(r.text).not.toContain('membro@x.com');
    });

    it('superusuário só existe com token verificado (userId na query não vale)', async () => {
      expect((await call('GET', 'cloudsql/user-status', { query: { userId: 'admin' } })).json.isSuperUser).toBe(false);
      expect((await call('GET', 'cloudsql/user-status', { headers: FORGED, query: { userId: 'admin' } })).json.isSuperUser).toBe(false);
      expect((await call('GET', 'cloudsql/user-status', { headers: { 'X-Firebase-Token': idToken('admin') } })).json.isSuperUser).toBe(true);
    });
  });
});
