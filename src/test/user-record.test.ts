import { describe, it, expect, vi, beforeEach } from 'vitest';

const queries = vi.hoisted(() => [] as { sql: string; params: unknown[] }[]);

vi.mock('pg', () => {
  class Pool {
    on() {}
    async query(sql: string, params: unknown[] = []) {
      queries.push({ sql, params });
      return { rows: [{ id: 'x', project_id: 'p1', owner_id: 'u1' }], rowCount: 1 };
    }
  }
  return { default: { Pool }, Pool };
});

// o pool só é criado fora do ambiente de teste; o `pg` acima é falso, nada sai da máquina
vi.stubEnv('NODE_ENV', 'development');
vi.stubEnv('DATABASE_URL', 'postgres://teste/teste');
const { persistProject, persistTask, persistIdea } = await import('../services/server/cloudSqlDb');

const userWrites = () => queries.filter(q => /INSERT INTO "public"\."user"/.test(q.sql));
const now = new Date().toISOString();

describe('gravar dados não altera o cadastro de quem já existe', () => {
  beforeEach(() => { queries.length = 0; });

  it.each([
    ['projeto', () => persistProject({ id: 'p1', ownerId: 'u1', ownerName: 'Ana', name: 'P', slug: 'p', description: '', visibility: 'PRIVATE', status: 'EM_ANDAMENTO', technologies: [], links: [], createdAt: now, updatedAt: now })],
    ['atividade', () => persistTask({ id: 't1', projectId: 'p1', columnId: 'c1', title: 'T', description: '', priority: 'MEDIA', position: 0, createdById: 'u1', createdByName: 'Ana', createdAt: now, updatedAt: now })],
    ['ideia', () => persistIdea({ id: 'i1', ownerId: 'u1', ownerName: 'Ana', title: 'I', createdAt: now, updatedAt: now } as any)]
  ])('%s: só insere o usuário se ainda não existir', async (_, save) => {
    await save();
    expect(userWrites()).toHaveLength(1);
    expect(userWrites()[0].sql).toContain('ON CONFLICT (id) DO NOTHING');
    expect(userWrites()[0].params).toEqual(['u1', 'Ana', 'u1@example.com']);
  });
});
