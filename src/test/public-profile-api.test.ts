import { describe, it, expect, vi } from 'vitest';

vi.mock('../services/server/cloudSqlDb', async importOriginal => {
  const real = await importOriginal<typeof import('../services/server/cloudSqlDb')>();
  return {
    ...real,
    fetchPublicProfile: vi.fn(async (id: string) => {
      if (id === 'u1') return {
        user: { id: 'u1', name: 'Ana', avatarUrl: null, memberSince: null },
        projects: [{ id: 'p1', ownerId: 'u1', name: 'Aberto', slug: 'aberto', description: 'd', shortDescription: 'ok [[sensivel: x]]', visibility: 'PUBLIC', status: 'EM_ANDAMENTO', technologies: [], links: [], members: [{ userEmail: 'privado@x.com' }], createdAt: '', updatedAt: '' }],
        ideas: []
      };
      if (id === 'vazio') return { user: { id: 'vazio', name: 'V', avatarUrl: null, memberSince: null }, projects: [], ideas: [] };
      if (id === 'off') return null;
      return 'not_found';
    })
  };
});

import { handleApiRequest } from '../services/server/apiHandler';
const get = (id: string) => handleApiRequest({ method: 'GET', path: `/api/v1/users/${id}/public`, headers: {} });

describe('GET /api/v1/users/:id/public', () => {
  it('devolve só o perfil público, sem e-mail nem membros, para qualquer visitante', async () => {
    const res = await get('u1');
    expect(res.statusCode).toBe(200);
    expect(res.body).not.toMatch(/privado@x\.com|members|sensivel/);
    expect(JSON.parse(res.body).data.projects[0].slug).toBe('aberto');
  });
  it('404 igual para usuário inexistente e para quem não publicou nada (não revela existência)', async () => {
    const a = await get('desconhecido');
    const b = await get('vazio');
    expect(a.statusCode).toBe(404);
    expect(b.statusCode).toBe(404);
    expect(a.body).toBe(b.body);
  });
  it('503 quando o banco está fora', async () => {
    expect((await get('off')).statusCode).toBe(503);
  });
});
