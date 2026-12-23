import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  persistProject, persistTask, persistColumn, persistDocument, persistSuggestion, persistBugReport,
  deleteCloudSqlSuggestion, deleteCloudSqlTask, getUserByApiToken, validateTaskPermission, getPool
} from '../services/server/cloudSqlDb';
import { listLedgerEntries, createLedgerEntry, updateLedgerEntry, deleteLedgerEntry, listIntegrationCredentials, saveIntegrationCredential, deleteIntegrationCredential, recordIntegrationResult } from '../services/server/cloudSqlDb';
import { filterSyncPayload } from '../services/server/access';

const now = new Date().toISOString();
const proj = (id: string, ownerId: string, visibility = 'PUBLIC') => ({ id, slug: id, name: id, description: 'd', ownerId, ownerName: ownerId, visibility, status: 'EM_ANDAMENTO', technologies: [], links: [], members: [], createdAt: now, updatedAt: now }) as any;
const col = (id: string, projectId: string, name = id) => ({ id, projectId, name, key: id, position: 0, createdAt: now, updatedAt: now }) as any;
const task = (id: string, projectId: string, extra: any = {}) => ({ id, projectId, columnId: 'c-dono', title: 't-' + id, description: 'orig', position: 0, priority: 'MEDIA', createdById: 'dono', createdByName: 'Dono', createdAt: now, updatedAt: now, ...extra }) as any;
const sug = (id: string, projectId: string, extra: any = {}) => ({ id, projectId, authorName: 'Ana', title: 's', description: 'd', status: 'ABERTO', createdAt: now, updatedAt: now, ...extra }) as any;
const rejects = async (fn: () => Promise<unknown>) => { let err: any; try { await fn(); } catch (e) { err = e; } expect(err?.message || '').toMatch(/Acesso negado|não encontrado/); };

/**
 * Teste contra um Postgres REAL e DESCARTÁVEL (cria projetos/atividades de teste). Só roda quando pedido:
 *   PGSSL=false DATABASE_URL=postgresql://postgres@127.0.0.1:55432/gestor?sslmode=disable \
 *   ALLOW_LIVE_DB_TESTS=true npx vitest run src/test/db-identity.live.test.ts
 * (o esquema vem de scripts/neon_schema.sql). NUNCA aponte para o banco de produção.
 */
describe.skipIf(process.env.ALLOW_LIVE_DB_TESTS !== 'true' || !process.env.DATABASE_URL)('camada de banco com identidade verificada (Postgres real)', () => {
  beforeAll(async () => {
    await persistProject(proj('p-dono', 'dono'), 'dono');
    await persistProject(proj('p-priv', 'dono', 'PRIVATE'), 'dono');
    await persistColumn(col('c-dono', 'p-dono'), 'dono');
    await persistTask(task('t-dono', 'p-dono'), 'dono');
    await persistProject(proj('p-outro', 'outro'), 'outro');
    await persistColumn(col('c-outro', 'p-outro'), 'outro');
  });
  afterAll(async () => { await getPool()?.end(); });

  it('tokens de demonstração são ignorados quando há banco', async () => {
    expect(await getUserByApiToken('gp_live_demo_token_123')).toBeNull();
    expect(await getUserByApiToken('gp_test_qualquer')).toBeNull();
  });

  it('não dá para criar projeto em nome de outra pessoa', async () => {
    await rejects(() => persistProject(proj('p-falso', 'dono'), 'invasor'));
  });

  it('estranho não altera atividade existente, mesmo declarando createdById/assigneeId = ele mesmo', async () => {
    await rejects(() => persistTask(task('t-dono', 'p-dono', { title: 'HACK', createdById: 'invasor', assigneeId: 'invasor' }), 'invasor'));
    const r = await getPool()!.query('SELECT title FROM task WHERE id=$1', ['t-dono']);
    expect(r.rows[0].title).toBe('t-t-dono');
  });

  it('estranho não consegue "mover" a atividade para o projeto dele', async () => {
    await rejects(() => persistTask(task('t-dono', 'p-outro', { createdById: 'invasor' }), 'invasor'));
  });

  it('estranho não cria atividade em projeto alheio', async () => {
    await rejects(() => persistTask(task('t-nova', 'p-dono'), 'invasor'));
    expect((await getPool()!.query('SELECT 1 FROM task WHERE id=$1', ['t-nova'])).rowCount).toBe(0);
  });

  it('atividade nova: autoria passa a ser de quem gravou (não do corpo)', async () => {
    await persistTask(task('t-outro', 'p-outro', { createdById: 'dono', columnId: 'c-outro' }), 'outro');
    expect((await getPool()!.query('SELECT created_by_id FROM task WHERE id=$1', ['t-outro'])).rows[0].created_by_id).toBe('outro');
  });

  it('dono continua editando e apagando as próprias atividades', async () => {
    await persistTask(task('t-dono', 'p-dono', { title: 'novo título' }), 'dono');
    expect((await getPool()!.query('SELECT title FROM task WHERE id=$1', ['t-dono'])).rows[0].title).toBe('novo título');
  });

  it('coluna e documento: reivindicar o id de outro projeto não permite sobrescrever', async () => {
    await persistDocument({ id: 'd1', projectId: 'p-dono', title: 'doc', content: 'original', type: 'markdown', position: 0, createdAt: now, updatedAt: now } as any, 'dono');
    await rejects(() => persistDocument({ id: 'd1', projectId: 'p-outro', title: 'doc', content: 'HACK', type: 'markdown', position: 0, createdAt: now, updatedAt: now } as any, 'outro'));
    await rejects(() => persistColumn(col('c-dono', 'p-outro', 'HACK'), 'outro'));
    expect((await getPool()!.query('SELECT content FROM project_document WHERE id=$1', ['d1'])).rows[0].content).toBe('original');
    expect((await getPool()!.query('SELECT name FROM project_column WHERE id=$1', ['c-dono'])).rows[0].name).toBe('c-dono');
  });

  describe('sugestões e bugs', () => {
    it('visitante envia em projeto público (autoria nula, status inicial) mas não sobrescreve nem muda o status', async () => {
      await persistSuggestion(sug('s1', 'p-dono', { authorUserId: 'dono', status: 'ACEITO' }), null);
      let row = (await getPool()!.query('SELECT author_user_id, status FROM suggestion WHERE id=$1', ['s1'])).rows[0];
      expect(row.author_user_id).toBeNull();
      expect(row.status).toBe('ABERTO');
      await persistSuggestion(sug('s1', 'p-dono', { title: 'HACK', status: 'RESOLVIDO' }), null);
      row = (await getPool()!.query('SELECT title, status FROM suggestion WHERE id=$1', ['s1'])).rows[0];
      expect(row.title).toBe('s');
      expect(row.status).toBe('ABERTO');
    });

    it('a equipe do projeto muda o status; um estranho logado não', async () => {
      await persistSuggestion(sug('s1', 'p-dono', { status: 'ACEITO' }), 'dono');
      expect((await getPool()!.query('SELECT status FROM suggestion WHERE id=$1', ['s1'])).rows[0].status).toBe('ACEITO');
      await persistSuggestion(sug('s1', 'p-dono', { status: 'REJEITADO' }), 'estranho');
      expect((await getPool()!.query('SELECT status FROM suggestion WHERE id=$1', ['s1'])).rows[0].status).toBe('ACEITO');
    });

    it('projeto privado não recebe sugestão nem bug de fora, mas a equipe pode', async () => {
      await rejects(() => persistSuggestion(sug('s2', 'p-priv'), null));
      await rejects(() => persistBugReport({ id: 'b2', projectId: 'p-priv', authorName: 'x', title: 't', description: 'd', severity: 'MEDIA', status: 'ABERTO', createdAt: now, updatedAt: now } as any, 'estranho'));
      await persistSuggestion(sug('s2', 'p-priv'), 'dono');
      expect((await getPool()!.query('SELECT 1 FROM suggestion WHERE id=$1', ['s2'])).rowCount).toBe(1);
    });

    it('excluir exige ser da equipe (ou o autor); visitante e estranho não', async () => {
      await rejects(() => deleteCloudSqlSuggestion('s1', null));
      await rejects(() => deleteCloudSqlSuggestion('s1', 'estranho'));
      await deleteCloudSqlSuggestion('s1', 'dono');
      expect((await getPool()!.query('SELECT 1 FROM suggestion WHERE id=$1', ['s1'])).rowCount).toBe(0);
    });
  });

  it('excluir atividade alheia é negado (dados do banco, não do corpo)', async () => {
    await rejects(() => deleteCloudSqlTask('t-dono', 'invasor'));
    expect((await getPool()!.query('SELECT 1 FROM task WHERE id=$1', ['t-dono'])).rowCount).toBe(1);
  });

  it('sync-all: o estranho só importa o que pode gravar', async () => {
    const { data, dropped } = await filterSyncPayload({
      projects: [proj('p-dono', 'dono'), proj('p-meu', 'invasor'), proj('p-fake', 'dono')],
      columns: [col('x1', 'p-dono'), col('x2', 'p-meu')],
      tasks: [task('t-dono', 'p-dono'), task('t-meu', 'p-meu', { createdById: 'invasor' })],
      ideas: [{ id: 'i1', ownerId: 'dono' }, { id: 'i2', ownerId: 'invasor' }],
      documents: [], suggestions: [], bugs: []
    }, 'invasor');
    expect(data.projects!.map((p: any) => p.id)).toEqual(['p-meu']);
    expect(data.columns!.map((c: any) => c.id)).toEqual(['x2']);
    expect(data.tasks!.map((t: any) => t.id)).toEqual(['t-meu']);
    expect(data.ideas!.map((i: any) => i.id)).toEqual(['i2']);
    expect(dropped).toBe(5);
  });

  it('validateTaskPermission: sem identidade, negado', async () => {
    expect((await validateTaskPermission(task('t-dono', 'p-dono'), null)).allowed).toBe(false);
  });

  it('credenciais de integração: cada dona/o só enxerga as próprias; regravar troca o segredo; erro fica registrado', async () => {
    await saveIntegrationCredential('dono', 'stripe', 'v1.a.b.c', 'Conta real', '…1234');
    await saveIntegrationCredential('outro', 'stripe', 'v1.x.y.z', 'Modo de teste', '…9999');
    const dono = await listIntegrationCredentials('dono');
    expect(dono).toHaveLength(1);
    expect(dono![0]).toMatchObject({ provider: 'stripe', secretEnc: 'v1.a.b.c', hint: '…1234', lastError: null });
    expect((await listIntegrationCredentials('outro'))![0].secretEnc).toBe('v1.x.y.z');

    await recordIntegrationResult('dono', 'stripe', 'Stripe: token recusado');
    expect((await listIntegrationCredentials('dono'))![0].lastError).toBe('Stripe: token recusado');
    await saveIntegrationCredential('dono', 'stripe', 'v1.novo.b.c', 'Conta real', '…5678');
    const again = (await listIntegrationCredentials('dono'))![0];
    expect(again).toMatchObject({ secretEnc: 'v1.novo.b.c', hint: '…5678', lastError: null });

    await deleteIntegrationCredential('dono', 'stripe');
    expect(await listIntegrationCredentials('dono')).toEqual([]);
    expect(await listIntegrationCredentials('outro')).toHaveLength(1);
  });

  it('data de conclusão: nasce ao concluir (hora do servidor), persiste e some ao reabrir', async () => {
    const q = async () => (await getPool()!.query('SELECT concluded, concluded_at FROM task WHERE id=$1', ['t-conclusao'])).rows[0];
    await persistTask(task('t-conclusao', 'p-dono'), 'dono');
    expect((await q()).concluded_at).toBeNull();

    await persistTask(task('t-conclusao', 'p-dono', { concluded: true, concludedAt: '1999-01-01T00:00:00Z' }), 'dono');
    const first = (await q()).concluded_at as Date;
    expect(first).toBeInstanceOf(Date);

    await new Promise(r => setTimeout(r, 20));
    await persistTask(task('t-conclusao', 'p-dono', { concluded: true, title: 'editada' }), 'dono');
    expect(((await q()).concluded_at as Date).getTime()).toBe(first.getTime()); // editar não muda a data

    await persistTask(task('t-conclusao', 'p-dono', { concluded: false }), 'dono');
    expect((await q()).concluded_at).toBeNull();

    await persistTask(task('t-conclusao', 'p-dono', { concluded: true }), 'dono');
    expect(((await q()).concluded_at as Date).getTime()).toBeGreaterThan(first.getTime());
  });

  it('registro manual: valores e datas voltam como foram gravados; só o dono lê, altera e apaga', async () => {
    const base = { kind: 'cost' as const, name: 'Firebase', tool: 'Firebase / Google Cloud', amount: 42.5, currency: 'BRL', recurrence: 'monthly' as const, startDate: '2026-01-31', endDate: null, projectId: null, notes: 'Blaze' };
    const a = await createLedgerEntry('dono', 'led_a', base);
    expect(a).toMatchObject({ id: 'led_a', amount: 42.5, startDate: '2026-01-31', endDate: null, notes: 'Blaze' });
    await createLedgerEntry('outro', 'led_b', { ...base, name: 'Do outro' });

    const dono = await listLedgerEntries('dono');
    expect(dono!.map(r => r.id)).toEqual(['led_a']);
    expect(typeof dono![0].amount).toBe('number');

    expect(await updateLedgerEntry('outro', 'led_a', { ...base, name: 'invadido' })).toBeNull();
    const up = await updateLedgerEntry('dono', 'led_a', { ...base, amount: 50, endDate: '2026-12-31' });
    expect(up).toMatchObject({ amount: 50, endDate: '2026-12-31', startDate: '2026-01-31' });

    expect(await deleteLedgerEntry('outro', 'led_a')).toBe(false);
    expect(await deleteLedgerEntry('dono', 'led_a')).toBe(true);
    expect(await deleteLedgerEntry('dono', 'led_a')).toBe(false);
    expect((await listLedgerEntries('outro'))!.map(r => r.id)).toEqual(['led_b']);
    await expect(createLedgerEntry('dono', 'led_c', { ...base, amount: -1 })).rejects.toThrow();
  });
});
