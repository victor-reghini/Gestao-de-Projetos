import { Project, ProjectColumn, Task, Idea, ProjectDocument, Suggestion, BugReport, SystemSettings } from '@/types';
import { getCachedIdToken, getFreshIdToken } from '@/services/authToken';
import { getActiveStorageUserId } from './storageCrypto';

export interface CloudSqlStatus {
  connected: boolean;
  configured: boolean;
  message: string;
  host?: string;
  counts?: {
    projects: number;
    columns: number;
    tasks: number;
    ideas?: number;
  };
}

const IS_TEST = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';

function getAuthHeaders(): Record<string, string> {
  const uid = getActiveStorageUserId();
  const headers: Record<string, string> = uid ? { 'X-User-Id': uid } : {};
  const idToken = getCachedIdToken();
  if (idToken) headers['X-Firebase-Token'] = idToken;
  return headers;
}

/** Igual a getAuthHeaders, mas garante um token em dia (usar nas ações que dependem de login: salvar, token de API etc.). */
export async function getFreshAuthHeaders(): Promise<Record<string, string>> {
  const headers = getAuthHeaders();
  if (!headers['X-Firebase-Token']) {
    const t = await getFreshIdToken();
    if (t) headers['X-Firebase-Token'] = t;
  }
  return headers;
}

export const CloudSqlService = {
  // Check connection status of the database (Neon)
  async getStatus(): Promise<CloudSqlStatus> {
    if (IS_TEST) {
      return {
        connected: false,
        configured: false,
        message: 'Ambiente de testes (offline)'
      };
    }

    try {
      const res = await fetch('/api/v1/cloudsql/status', {
        headers: { 'Accept': 'application/json', ...(await getFreshAuthHeaders()) }
      });
      if (res.ok) {
        const data = await res.json();
        return data;
      }
      return {
        connected: false,
        configured: false,
        message: 'API do NeonDB não respondeu.'
      };
    } catch {
      return {
        connected: false,
        configured: false,
        message: 'Servidor local sem conexão com NeonDB.'
      };
    }
  },

  // Read operations from the database
  async fetchProjects(userId?: string): Promise<Project[] | null> {
    if (IS_TEST) return null;
    try {
      // quem pede é identificado pelo token; o userId (se vier) não é enviado
      void userId;
      const res = await fetch('/api/v1/cloudsql/projects', {
        headers: { ...(await getFreshAuthHeaders()) }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchProjectByIdOrSlug(idOrSlug: string): Promise<Project | null> {
    if (IS_TEST) return null;
    try {
      const res = await fetch(`/api/v1/cloudsql/projects?id=${encodeURIComponent(idOrSlug)}`, { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchColumns(projectId?: string): Promise<ProjectColumn[] | null> {
    if (IS_TEST) return null;
    try {
      const url = projectId 
        ? `/api/v1/cloudsql/columns?projectId=${encodeURIComponent(projectId)}`
        : '/api/v1/cloudsql/columns';
      const res = await fetch(url, { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchTasks(projectId?: string): Promise<Task[] | null> {
    if (IS_TEST) return null;
    try {
      const url = projectId 
        ? `/api/v1/cloudsql/tasks?projectId=${encodeURIComponent(projectId)}`
        : '/api/v1/cloudsql/tasks';
      const res = await fetch(url, { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchIdeas(userId?: string): Promise<Idea[] | null> {
    if (IS_TEST) return null;
    try {
      void userId;
      const res = await fetch('/api/v1/cloudsql/ideas', {
        headers: { ...(await getFreshAuthHeaders()) }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchDocuments(projectId?: string): Promise<ProjectDocument[] | null> {
    if (IS_TEST) return null;
    try {
      const url = projectId 
        ? `/api/v1/cloudsql/documents?projectId=${encodeURIComponent(projectId)}`
        : '/api/v1/cloudsql/documents';
      const res = await fetch(url, { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchSuggestions(projectId?: string): Promise<Suggestion[] | null> {
    if (IS_TEST) return null;
    try {
      const url = projectId 
        ? `/api/v1/cloudsql/suggestions?projectId=${encodeURIComponent(projectId)}`
        : '/api/v1/cloudsql/suggestions';
      const res = await fetch(url, { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchBugs(projectId?: string): Promise<BugReport[] | null> {
    if (IS_TEST) return null;
    try {
      const url = projectId 
        ? `/api/v1/cloudsql/bugs?projectId=${encodeURIComponent(projectId)}`
        : '/api/v1/cloudsql/bugs';
      const res = await fetch(url, { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  async fetchAll(): Promise<{
    projects: Project[];
    columns: ProjectColumn[];
    tasks: Task[];
    ideas: Idea[];
    documents: ProjectDocument[];
    suggestions: Suggestion[];
    bugs: BugReport[];
  } | null> {
    if (IS_TEST) return null;
    try {
      const res = await fetch('/api/v1/cloudsql/all', { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        if (json.success === false || json.data === null || json.data === undefined) return null;
        return json.data;
      }
      return null;
    } catch {
      return null;
    }
  },

  // Task operations
  async syncTask(task: Task): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/sync-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ...task, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteTask(taskId: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/delete-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ taskId, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Column operations
  async syncColumn(column: ProjectColumn): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/sync-column', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ...column, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteColumn(columnId: string, projectId?: string, fallbackColumnId?: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/delete-column', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ columnId, projectId, fallbackColumnId, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Project operations
  async syncProject(project: Project): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/sync-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ...project, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteProject(projectId: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/delete-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ projectId, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Idea operations
  async syncIdea(idea: Idea): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/sync-idea', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ...idea, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteIdea(ideaId: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/delete-idea', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ideaId, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Document operations
  async syncDocument(doc: ProjectDocument): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/sync-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ...doc, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteDocument(docId: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/delete-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ docId, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Suggestion operations
  async syncSuggestion(sug: Suggestion): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/sync-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ...sug, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteSuggestion(sugId: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/delete-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ sugId, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // BugReport operations
  async syncBugReport(bug: BugReport): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/sync-bug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ ...bug, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteBugReport(bugId: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/cloudsql/delete-bug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ bugId, requestingUserId: getActiveStorageUserId() })
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Bulk sync all data from client to the database
  async syncAll(data: {
    projects: Project[];
    columns: ProjectColumn[];
    tasks: Task[];
    ideas?: Idea[];
    documents?: ProjectDocument[];
    suggestions?: Suggestion[];
    bugs?: BugReport[];
  }): Promise<{ success: boolean; message: string; syncedCount?: any }> {
    if (IS_TEST) {
      return { success: true, message: 'Simulado no teste' };
    }

    try {
      const res = await fetch('/api/v1/cloudsql/sync-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify(data)
      });
      const result = await res.json();
      return result;
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Erro de rede ao conectar com a API.'
      };
    }
  },

  // Generate SQL script locally to copy & paste into the Neon SQL Editor
  generateSqlScript(data: {
    projects: Project[];
    columns: ProjectColumn[];
    tasks: Task[];
    ideas?: Idea[];
    documents?: ProjectDocument[];
    suggestions?: Suggestion[];
    bugs?: BugReport[];
  }): string {
    const lines: string[] = [
      '--',
      '-- SCRIPT DE CARGA PARA NEONDB (Neon SQL Editor)',
      '-- Banco: PostgreSQL Serverless (NeonDB)',
      `-- Gerado em: ${new Date().toISOString()}`,
      '--',
      'BEGIN;',
      ''
    ];

    // Users
    lines.push('-- Inserção de Usuário Padrão');
    lines.push(`INSERT INTO "public"."user" (id, name, email) 
VALUES ('demo-user-123', 'Victor Reghini', 'contato@victorreghini.com.br')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email;`);
    lines.push('');

    // Projects
    lines.push('-- Inserção de Projetos');
    for (const p of data.projects) {
      const tech = `{${(p.technologies || []).map(t => `"${t.replace(/"/g, '\\"')}"`).join(',')}}`;
      const links = JSON.stringify(p.links || []).replace(/'/g, "''");
      const desc = (p.description || '').replace(/'/g, "''");
      const name = (p.name || '').replace(/'/g, "''");
      const shortDesc = (p.shortDescription || '').replace(/'/g, "''");
      const readme = (p.readme || '').replace(/'/g, "''");

      lines.push(`INSERT INTO "public"."project" (id, owner_id, name, slug, short_description, description, visibility, status, technologies, links, readme, created_at, updated_at)
VALUES ('${p.id}', '${p.ownerId || 'demo-user-123'}', '${name}', '${p.slug}', '${shortDesc}', '${desc}', '${p.visibility}', '${p.status}', '${tech}', '${links}', '${readme}', '${p.createdAt}', '${p.updatedAt}')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, status = EXCLUDED.status, updated_at = NOW();`);
    }
    lines.push('');

    // Columns
    lines.push('-- Inserção de Colunas do Kanban');
    for (const c of data.columns) {
      const name = (c.name || '').replace(/'/g, "''");
      lines.push(`INSERT INTO "public"."project_column" (id, project_id, name, key, position, color, created_at, updated_at)
VALUES ('${c.id}', '${c.projectId}', '${name}', '${c.key}', ${c.position}, '${c.color || '#6366f1'}', '${c.createdAt}', '${c.updatedAt}')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position, color = EXCLUDED.color, updated_at = NOW();`);
    }
    lines.push('');

    // Tasks
    lines.push('-- Inserção de Atividades do Kanban');
    for (const t of data.tasks) {
      const title = (t.title || '').replace(/'/g, "''");
      const desc = (t.description || '').replace(/'/g, "''");
      const dueDate = t.dueDate ? `'${t.dueDate.split('T')[0]}'` : 'NULL';
      const authorName = (t.createdByName || 'Victor Reghini').replace(/'/g, "''");

      lines.push(`INSERT INTO "public"."task" (id, project_id, column_id, title, description, priority, position, due_date, created_by_id, created_by_name, created_at, updated_at)
VALUES ('${t.id}', '${t.projectId}', '${t.columnId}', '${title}', '${desc}', '${t.priority}', ${t.position}, ${dueDate}, '${t.createdById || 'demo-user-123'}', '${authorName}', '${t.createdAt}', '${t.updatedAt}')
ON CONFLICT (id) DO UPDATE SET column_id = EXCLUDED.column_id, title = EXCLUDED.title, description = EXCLUDED.description, priority = EXCLUDED.priority, position = EXCLUDED.position, due_date = EXCLUDED.due_date, updated_at = NOW();`);
    }
    lines.push('');

    // Ideas
    if (data.ideas && data.ideas.length > 0) {
      lines.push('-- Inserção de Ideias');
      for (const i of data.ideas) {
        const title = (i.title || '').replace(/'/g, "''");
        const desc = (i.description || '').replace(/'/g, "''");
        const tech = `{${(i.technologies || []).map(t => `"${t.replace(/"/g, '\\"')}"`).join(',')}}`;
        const links = JSON.stringify(i.links || []).replace(/'/g, "''");

        lines.push(`INSERT INTO "public"."idea" (id, project_id, owner_id, converted_project_id, title, description, visibility, status, technologies, links, created_at, updated_at)
VALUES ('${i.id}', ${i.projectId ? `'${i.projectId}'` : 'NULL'}, '${i.ownerId || 'demo-user-123'}', ${i.convertedProjectId ? `'${i.convertedProjectId}'` : 'NULL'}, '${title}', '${desc}', '${i.visibility}', '${i.status}', '${tech}', '${links}', '${i.createdAt}', '${i.updatedAt}')
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, status = EXCLUDED.status, updated_at = NOW();`);
      }
      lines.push('');
    }

    // Documents
    if (data.documents && data.documents.length > 0) {
      lines.push('-- Inserção de Documentos');
      for (const d of data.documents) {
        const title = (d.title || '').replace(/'/g, "''");
        const content = (d.content || '').replace(/'/g, "''");
        lines.push(`INSERT INTO "public"."project_document" (id, project_id, title, content, type, position, created_at, updated_at)
VALUES ('${d.id}', '${d.projectId}', '${title}', '${content}', '${d.type || 'MARKDOWN'}', ${d.position ?? 0}, '${d.createdAt}', '${d.updatedAt}')
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content, position = EXCLUDED.position, updated_at = NOW();`);
      }
      lines.push('');
    }

    // Suggestions
    if (data.suggestions && data.suggestions.length > 0) {
      lines.push('-- Inserção de Sugestões');
      for (const s of data.suggestions) {
        const title = (s.title || '').replace(/'/g, "''");
        const desc = (s.description || '').replace(/'/g, "''");
        const name = (s.authorName || 'Anônimo').replace(/'/g, "''");
        const email = s.authorEmail ? `'${s.authorEmail.replace(/'/g, "''")}'` : 'NULL';
        lines.push(`INSERT INTO "public"."suggestion" (id, project_id, author_user_id, author_name, author_email, title, description, status, created_at, updated_at)
VALUES ('${s.id}', '${s.projectId}', ${s.authorUserId ? `'${s.authorUserId}'` : 'NULL'}, '${name}', ${email}, '${title}', '${desc}', '${s.status || 'PENDENTE'}', '${s.createdAt}', '${s.updatedAt}')
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, status = EXCLUDED.status, updated_at = NOW();`);
      }
      lines.push('');
    }

    // Bugs
    if (data.bugs && data.bugs.length > 0) {
      lines.push('-- Inserção de Bugs Reportados');
      for (const b of data.bugs) {
        const title = (b.title || '').replace(/'/g, "''");
        const desc = (b.description || '').replace(/'/g, "''");
        const name = (b.authorName || 'Anônimo').replace(/'/g, "''");
        const email = b.authorEmail ? `'${b.authorEmail.replace(/'/g, "''")}'` : 'NULL';
        const screenshot = b.imageUrl ? `'${b.imageUrl.replace(/'/g, "''")}'` : 'NULL';
        lines.push(`INSERT INTO "public"."bug_report" (id, project_id, author_user_id, author_name, author_email, title, description, severity, status, image_url, created_at, updated_at)
VALUES ('${b.id}', '${b.projectId}', ${b.authorUserId ? `'${b.authorUserId}'` : 'NULL'}, '${name}', ${email}, '${title}', '${desc}', '${b.severity || 'MEDIA'}', '${b.status || 'PENDENTE'}', ${screenshot}, '${b.createdAt}', '${b.updatedAt}')
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, severity = EXCLUDED.severity, status = EXCLUDED.status, image_url = EXCLUDED.image_url, updated_at = NOW();`);
      }
      lines.push('');
    }

    lines.push('COMMIT;');
    return lines.join('\n');
  },

  // System Settings & Super User
  async fetchSystemSettings(): Promise<SystemSettings | null> {
    if (IS_TEST) return null;
    try {
      const res = await fetch('/api/v1/cloudsql/system-settings');
      if (res.ok) {
        const json = await res.json();
        return json.data || null;
      }
      return null;
    } catch {
      return null;
    }
  },

  async saveSystemSettings(settings: Partial<SystemSettings>, userIdentifier: { id?: string; email?: string }): Promise<SystemSettings> {
    const res = await fetch('/api/v1/cloudsql/system-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
      // quem salva é decidido pelo servidor a partir do token; id/e-mail aqui são só informativos
      body: JSON.stringify({ settings })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Falha ao salvar configurações do sistema.');
    }
    return json.data;
  },

  async checkUserIsSuperUser(userId?: string, email?: string): Promise<boolean> {
    if (IS_TEST) return false;
    try {
      // O servidor decide pelo token (sem token, não é superusuário); userId/email não são enviados.
      const res = await fetch('/api/v1/cloudsql/user-status', { headers: { ...(await getFreshAuthHeaders()) } });
      if (res.ok) {
        const json = await res.json();
        return Boolean(json.isSuperUser);
      }
      return false;
    } catch {
      return false;
    }
  },

  async syncUser(user: { id: string; name: string; email: string; avatarUrl?: string }): Promise<{ isSuperUser: boolean }> {
    if (IS_TEST) return { isSuperUser: false };
    try {
      const res = await fetch('/api/v1/cloudsql/sync-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ name: user.name, avatarUrl: user.avatarUrl })
      });
      if (res.ok) {
        const json = await res.json();
        return { isSuperUser: Boolean(json.isSuperUser) };
      }
      return { isSuperUser: false };
    } catch {
      return { isSuperUser: false };
    }
  },

  async getUserApiToken(userId: string): Promise<string | null> {
    if (IS_TEST) return 'gp_test_mock_token_123';
    try {
      const res = await fetch('/api/v1/user/api-token', {
        headers: { 'Accept': 'application/json', ...(await getFreshAuthHeaders()) }
      });
      if (res.ok) {
        const json = await res.json();
        return json.apiToken || null;
      }
      return null;
    } catch {
      return null;
    }
  },

  async generateUserApiToken(userId: string): Promise<string | null> {
    if (IS_TEST) return 'gp_test_mock_token_123';
    try {
      const res = await fetch('/api/v1/user/api-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ action: 'generate' })
      });
      if (res.ok) {
        const json = await res.json();
        return json.apiToken || null;
      }
      return null;
    } catch {
      return null;
    }
  },

  async revokeUserApiToken(userId: string): Promise<boolean> {
    if (IS_TEST) return true;
    try {
      const res = await fetch('/api/v1/user/api-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await getFreshAuthHeaders()) },
        body: JSON.stringify({ action: 'revoke' })
      });
      return res.ok;
    } catch {
      return false;
    }
  }
};
