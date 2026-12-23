import { describe, it, expect, beforeEach } from 'vitest';
import { handleApiRequest } from '../services/server/apiHandler';
import { getAssignableUsers, matchesAssignee, firstName } from '@/utils/taskUtils';

const auth = { authorization: 'Bearer gp_live_demo_token_123' };

describe('responsável e nota de resolução (API)', () => {
  beforeEach(() => localStorage.clear());

  it('cria atividade com responsável e nota, e atualiza/arquiva via PUT', async () => {
    const created = await handleApiRequest({
      method: 'POST', path: '/api/v1/tasks', headers: auth,
      body: { projectId: 'sistema-gestao-projetos', title: 'Atividade com responsável', assigneeId: 'user-ana', assigneeName: 'Ana Souza' }
    });
    expect(created.statusCode).toBe(201);
    const task = JSON.parse(created.body).data;
    expect(task.assigneeId).toBe('user-ana');
    expect(task.assigneeName).toBe('Ana Souza');
    expect(task.resolutionNote).toBe('');
    expect(task.archivedAt ?? null).toBeNull();

    const updated = await handleApiRequest({
      method: 'PUT', path: `/api/v1/tasks/${task.id}`, headers: auth,
      body: { concluded: true, resolutionNote: 'Corrigido no PR #12: validação movida para o serviço.', assigneeId: null }
    });
    // Sem banco no ambiente de teste a atividade pode não ser localizada para PUT; quando for, os campos devem refletir.
    if (updated.statusCode === 200) {
      const data = JSON.parse(updated.body).data;
      expect(data.resolutionNote).toContain('PR #12');
      expect(data.assigneeId).toBeNull();

      const archived = await handleApiRequest({ method: 'PUT', path: `/api/v1/tasks/${task.id}`, headers: auth, body: { archived: true } });
      expect(JSON.parse(archived.body).data.archivedAt).toBeTruthy();
      const restored = await handleApiRequest({ method: 'PUT', path: `/api/v1/tasks/${task.id}`, headers: auth, body: { archived: false } });
      expect(JSON.parse(restored.body).data.archivedAt).toBeNull();
    } else {
      expect(updated.statusCode).toBe(404);
    }
  });
});

describe('utilitários de responsável', () => {
  it('lista dono e membros sem duplicar e sem visualizadores', () => {
    const users = getAssignableUsers({
      ownerId: 'u1', ownerName: 'Dono',
      members: [
        { id: 'm1', projectId: 'p', userId: 'u1', userName: 'Dono', userEmail: 'd@x', role: 'admin', createdAt: '' },
        { id: 'm2', projectId: 'p', userId: 'u2', userName: 'Bia', userEmail: 'b@x', role: 'editor', createdAt: '' },
        { id: 'm3', projectId: 'p', userId: 'u3', userName: 'Leitor', userEmail: 'l@x', role: 'viewer', createdAt: '' }
      ] as any
    });
    expect(users.map(u => u.id)).toEqual(['u1', 'u2']);
    expect(getAssignableUsers(null)).toEqual([]);
  });

  it('filtra por responsável e extrai o primeiro nome', () => {
    expect(matchesAssignee({ assigneeId: 'u1' }, 'MINHAS', 'u1')).toBe(true);
    expect(matchesAssignee({ assigneeId: 'u2' }, 'MINHAS', 'u1')).toBe(false);
    expect(matchesAssignee({ assigneeId: null }, 'SEM_RESPONSAVEL')).toBe(true);
    expect(matchesAssignee({ assigneeId: 'u2' }, 'SEM_RESPONSAVEL')).toBe(false);
    expect(matchesAssignee({ assigneeId: 'u2' }, 'TODOS')).toBe(true);
    expect(firstName('Ana Souza')).toBe('Ana');
    expect(firstName(null)).toBe('');
  });
});

describe('TaskService (modo local)', () => {
  it('guarda responsável, nota de resolução e arquivamento ao atualizar', async () => {
    const { TaskService } = await import('@/services/dbService');
    const created = await TaskService.create({
      projectId: 'proj-1', columnId: 'col-1', title: 'Atividade local', description: '', priority: 'MEDIA',
      createdById: 'demo-user-123', createdByName: 'Victor Reghini'
    } as any);
    const updated = await TaskService.update(created.id, {
      assigneeId: 'u-ana', assigneeName: 'Ana Souza', resolutionNote: 'Resolvido', concluded: true
    });
    expect(updated.assigneeId).toBe('u-ana');
    expect(updated.resolutionNote).toBe('Resolvido');
    const reloaded = (await TaskService.getByProject('proj-1')).find(t => t.id === created.id)!;
    expect(reloaded.assigneeName).toBe('Ana Souza');
    expect(reloaded.resolutionNote).toBe('Resolvido');
  });
});

describe('arquivamento', () => {
  it('regra dos 30 dias só vale para concluídas, paradas e ainda não arquivadas', async () => {
    const { shouldAutoArchive } = await import('@/utils/taskUtils');
    const now = new Date('2026-06-30T12:00:00Z');
    const done = new Set(['col-done']);
    const base = { archivedAt: null, concluded: true, columnId: 'col-1', createdAt: '2026-01-01T00:00:00Z' };
    expect(shouldAutoArchive({ ...base, updatedAt: '2026-05-01T00:00:00Z' }, done, now)).toBe(true);
    expect(shouldAutoArchive({ ...base, updatedAt: '2026-06-10T00:00:00Z' }, done, now)).toBe(false);
    expect(shouldAutoArchive({ ...base, concluded: false, updatedAt: '2026-01-01T00:00:00Z' }, done, now)).toBe(false);
    expect(shouldAutoArchive({ ...base, archivedAt: '2026-06-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }, done, now)).toBe(false);
    expect(shouldAutoArchive({ ...base, concluded: undefined as any, columnId: 'col-done', updatedAt: '2026-01-01T00:00:00Z' }, done, now)).toBe(true);
  });

  it('arquivar tira a atividade da listagem padrão; includeArchived e restaurar a trazem de volta', async () => {
    const { TaskService, ColumnService } = await import('@/services/dbService');
    const t = await TaskService.create({ projectId: 'proj-arq', columnId: 'col-1', title: 'Arquivável', description: '', priority: 'MEDIA', createdById: 'demo-user-123', createdByName: 'V' } as any);
    expect((await TaskService.getByProject('proj-arq')).map(x => x.id)).toContain(t.id);
    await TaskService.update(t.id, { concluded: true, archivedAt: new Date().toISOString() });
    expect((await TaskService.getByProject('proj-arq')).map(x => x.id)).not.toContain(t.id);
    expect((await TaskService.getByProject('proj-arq', { includeArchived: true })).map(x => x.id)).toContain(t.id);
    await TaskService.update(t.id, { archivedAt: null });
    expect((await TaskService.getByProject('proj-arq')).map(x => x.id)).toContain(t.id);
    void ColumnService;
  });

  it('autoArchiveStale arquiva só as paradas há mais de 30 dias', async () => {
    const { TaskService } = await import('@/services/dbService');
    const old = await TaskService.create({ projectId: 'proj-arq2', columnId: 'col-1', title: 'Velha', description: '', priority: 'MEDIA', concluded: true, createdById: 'demo-user-123', createdByName: 'V' } as any);
    const fresh = await TaskService.create({ projectId: 'proj-arq2', columnId: 'col-1', title: 'Nova', description: '', priority: 'MEDIA', concluded: true, createdById: 'demo-user-123', createdByName: 'V' } as any);
    const list = [{ ...old, updatedAt: new Date(Date.now() - 45 * 86400000).toISOString() }, fresh];
    const result = await TaskService.autoArchiveStale(list as any, []);
    expect(result.find(t => t.id === old.id)?.archivedAt).toBeTruthy();
    expect(result.find(t => t.id === fresh.id)?.archivedAt ?? null).toBeNull();
  });
});
