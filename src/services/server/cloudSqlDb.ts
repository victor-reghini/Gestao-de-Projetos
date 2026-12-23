import pg from 'pg';
import { sanitizeAttachments } from '../../utils/attachments';
import crypto from 'crypto';
import { Project, ProjectColumn, Task, Idea, ProjectDocument, Suggestion, BugReport, SystemSettings } from '../../types';

const { Pool } = pg;

let pool: pg.Pool | null = null;

export function getCloudSqlConfig() {
  const connectionString = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  let host = process.env.PGHOST;
  if (connectionString) {
    try {
      host = new URL(connectionString).hostname;
    } catch {
      // ignore invalid URL parsing
    }
  }
  const user = process.env.PGUSER || 'postgres';
  const password = process.env.PGPASSWORD;
  const database = process.env.PGDATABASE;
  const port = parseInt(process.env.PGPORT || '5432', 10);
  const ssl = process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false };

  const isConfigured = Boolean(connectionString || (host && password && database));

  return {
    isConfigured,
    connectionString,
    host,
    user,
    password,
    database,
    port,
    ssl
  };
}

export function getPool(): pg.Pool | null {
  if (process.env.NODE_ENV === 'test' && process.env.ALLOW_LIVE_DB_TESTS !== 'true') {
    return null;
  }

  const config = getCloudSqlConfig();
  if (!config.isConfigured) {
    return null;
  }

  if (!pool) {
    // Prioritize DATABASE_URL (NeonDB / serverless connection string)
    if (config.connectionString) {
      pool = new Pool({
        connectionString: config.connectionString,
        ssl: config.ssl,
        max: 3,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 20000
      });
    } else if (config.host && config.password) {
      pool = new Pool({
        host: config.host,
        port: config.port,
        database: config.database,
        user: config.user,
        password: config.password,
        ssl: config.ssl,
        max: 3,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 20000
      });
    }

    pool?.on('error', (err) => {
      console.warn('[NeonDB] Pool Warning:', err.message);
    });
  }

  return pool;
}


export async function testCloudSqlConnection(): Promise<{
  connected: boolean;
  configured: boolean;
  message: string;
  host?: string;
  counts?: { projects: number; columns: number; tasks: number; ideas?: number };
}> {
  const config = getCloudSqlConfig();
  if (!config.isConfigured) {
    return {
      connected: false,
      configured: false,
      message: 'NeonDB pendente de configuração. Defina DATABASE_URL no arquivo .env ou variáveis de ambiente.'
    };
  }

  const p = getPool();
  if (!p) {
    return {
      connected: false,
      configured: false,
      message: 'Não foi possível inicializar o pool do PostgreSQL.'
    };
  }

  try {
    const client = await p.connect();
    try {
      const projRes = await client.query('SELECT COUNT(*)::int as count FROM "public"."project"');
      const colRes = await client.query('SELECT COUNT(*)::int as count FROM "public"."project_column"');
      const taskRes = await client.query('SELECT COUNT(*)::int as count FROM "public"."task"');

      return {
        connected: true,
        configured: true,
        host: config.host,
        message: 'Conectado com sucesso ao NeonDB (PostgreSQL)!',
        counts: {
          projects: projRes.rows[0]?.count ?? 0,
          columns: colRes.rows[0]?.count ?? 0,
          tasks: taskRes.rows[0]?.count ?? 0
        }
      };
    } finally {
      client.release();
    }
  } catch (err: any) {
    return {
      connected: false,
      configured: true,
      host: config.host,
      message: `Erro ao conectar com NeonDB: ${err.message}`
    };
  }
}

// ==========================================================
// ROW MAPPERS
// ==========================================================

function mapProjectRow(row: any): Project {
  let parsedLinks: any[] = [];
  try {
    parsedLinks = typeof row.links === 'string' ? JSON.parse(row.links) : (row.links || []);
  } catch {
    parsedLinks = [];
  }
  return {
    id: row.id,
    ownerId: row.owner_id || 'demo-user-123',
    ownerName: row.owner_name || 'Victor Reghini',
    name: row.name,
    slug: row.slug,
    shortDescription: row.short_description || undefined,
    description: row.description || '',
    visibility: row.visibility || 'PUBLIC',
    status: row.status || 'EM_ANDAMENTO',
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    links: Array.isArray(parsedLinks) ? parsedLinks : [],
    readme: row.readme || undefined,
    repository: parseJsonColumn(row.repository),
    techProfile: parseJsonColumn(row.tech_profile),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function parseJsonColumn<T>(value: unknown): T | undefined {
  if (!value) return undefined;
  if (typeof value === 'object') return value as T;
  try {
    return JSON.parse(String(value)) as T;
  } catch {
    return undefined;
  }
}

function mapColumnRow(row: any): ProjectColumn {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    key: row.key,
    position: row.position,
    color: row.color || '#6366f1',
    autoComplete: Boolean(row.auto_complete),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

/** Valor de concluded_at para o INSERT: só vale se a tarefa está concluída; sem valor do cliente, agora. */
function concludedAtValue(task: Task): string | null {
  if (!task.concluded) return null;
  const t = task.concludedAt ? new Date(task.concludedAt).getTime() : NaN;
  const now = Date.now();
  // Sem valor válido, ou no futuro, vale agora.
  return Number.isNaN(t) || t > now ? new Date(now).toISOString() : new Date(t).toISOString();
}

function mapTaskRow(row: any): Task {
  return {
    id: row.id,
    projectId: row.project_id,
    columnId: row.column_id,
    title: row.title,
    description: row.description || '',
    priority: row.priority || 'MEDIA',
    position: row.position,
    concluded: Boolean(row.concluded),
    dueDate: row.due_date ? new Date(row.due_date).toISOString() : null,
    assigneeId: row.assignee_id || null,
    assigneeName: row.assignee_name || null,
    resolutionNote: row.resolution_note || '',
    archivedAt: row.archived_at ? new Date(row.archived_at).toISOString() : null,
    concludedAt: row.concluded && row.concluded_at ? new Date(row.concluded_at).toISOString() : null,
    attachments: sanitizeAttachments(row.attachments),
    createdById: row.created_by_id || 'demo-user-123',
    createdByName: row.created_by_name || 'Usuário',
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function mapIdeaRow(row: any): Idea {
  let parsedLinks: any[] = [];
  try {
    parsedLinks = typeof row.links === 'string' ? JSON.parse(row.links) : (row.links || []);
  } catch {
    parsedLinks = [];
  }
  return {
    id: row.id,
    projectId: row.project_id || null,
    ownerId: row.owner_id || 'demo-user-123',
    ownerName: row.owner_name || 'Victor Reghini',
    title: row.title,
    description: row.description || '',
    visibility: row.visibility || 'PUBLIC',
    status: row.status || 'NOVA',
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    links: Array.isArray(parsedLinks) ? parsedLinks : [],
    convertedProjectId: row.converted_project_id || null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function mapDocumentRow(row: any): ProjectDocument {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    content: row.content || '',
    type: (row.type ? row.type.toLowerCase() : 'markdown') as any,
    position: row.position ?? 0,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function mapSuggestionRow(row: any): Suggestion {
  return {
    id: row.id,
    projectId: row.project_id,
    authorUserId: row.author_user_id || null,
    authorName: row.author_name || 'Anônimo',
    authorEmail: row.author_email || null,
    title: row.title,
    description: row.description || '',
    status: row.status || 'PENDENTE',
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

function mapBugReportRow(row: any): BugReport {
  return {
    id: row.id,
    projectId: row.project_id,
    authorUserId: row.author_user_id || null,
    authorName: row.author_name || 'Anônimo',
    authorEmail: row.author_email || null,
    title: row.title,
    description: row.description || '',
    severity: row.severity || 'MEDIA',
    status: row.status || 'PENDENTE',
    environment: row.environment || undefined,
    stepsToReproduce: row.steps_to_reproduce || undefined,
    expectedBehavior: row.expected_behavior || undefined,
    observedBehavior: row.observed_behavior || undefined,
    imageUrl: row.image_url || undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
  };
}

// ==========================================================
// QUERY FUNCTIONS (READ FROM CLOUD SQL)
// ==========================================================

export async function fetchCloudSqlProjects(userId?: string): Promise<Project[] | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const isSuper = userId ? await checkCloudSqlSuperUser(userId) : false;
    let query = 'SELECT * FROM "public"."project" ORDER BY created_at DESC';
    let params: any[] = [];
    if (userId && !isSuper) {
      query = 'SELECT * FROM "public"."project" WHERE owner_id = $1 ORDER BY created_at DESC';
      params = [userId];
    }
    const res = await p.query(query, params);
    return res.rows.map(mapProjectRow);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlProjects error:', err);
    return null;
  }
}

const inMemoryProjects = new Map<string, Project>();
const inMemoryTasks = new Map<string, Task>();

export async function fetchCloudSqlProjectByIdOrSlug(idOrSlug: string): Promise<Project | null> {
  const p = getPool();
  if (!p) return inMemoryProjects.get(idOrSlug) || null;
  try {
    const res = await p.query(
      'SELECT * FROM "public"."project" WHERE id = $1 OR slug = $1 LIMIT 1',
      [idOrSlug]
    );
    if (res.rows.length === 0) return inMemoryProjects.get(idOrSlug) || null;
    return mapProjectRow(res.rows[0]);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlProjectByIdOrSlug error:', err);
    return inMemoryProjects.get(idOrSlug) || null;
  }
}

function deduplicateColumnsByKey(columns: ProjectColumn[]): ProjectColumn[] {
  const map = new Map<string, ProjectColumn>();
  for (const c of columns) {
    if (!c || !c.id) continue;
    const key = `${c.projectId}:${(c.key || c.name || '').toLowerCase().trim()}`;
    if (!map.has(key)) {
      map.set(key, c);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.position - b.position);
}

export async function fetchCloudSqlColumns(projectId?: string): Promise<ProjectColumn[] | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const query = projectId
      ? 'SELECT * FROM "public"."project_column" WHERE project_id = $1 ORDER BY position ASC'
      : 'SELECT * FROM "public"."project_column" ORDER BY project_id, position ASC';
    const params = projectId ? [projectId] : [];
    const res = await p.query(query, params);
    const mapped = res.rows.map(mapColumnRow);
    return deduplicateColumnsByKey(mapped);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlColumns error:', err);
    return null;
  }
}

export async function fetchCloudSqlTasks(projectId?: string): Promise<Task[] | null> {
  const p = getPool();
  if (!p) {
    if (process.env.NODE_ENV === 'test') {
      const memTasks = Array.from(inMemoryTasks.values());
      return projectId ? memTasks.filter(t => t.projectId === projectId) : memTasks;
    }
    return null;
  }
  try {
    const query = projectId
      ? 'SELECT * FROM "public"."task" WHERE project_id = $1 ORDER BY position ASC'
      : 'SELECT * FROM "public"."task" ORDER BY position ASC';
    const params = projectId ? [projectId] : [];
    const res = await p.query(query, params);
    return res.rows.map(mapTaskRow);
  } catch (err) {
    console.warn('[NeonDB] fetchCloudSqlTasks error:', err);
    return null;
  }
}

export async function fetchCloudSqlIdeas(userId?: string): Promise<Idea[] | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const isSuper = userId ? await checkCloudSqlSuperUser(userId) : false;
    let query = 'SELECT * FROM "public"."idea" ORDER BY created_at DESC';
    let params: any[] = [];
    if (userId && !isSuper) {
      query = 'SELECT * FROM "public"."idea" WHERE owner_id = $1 ORDER BY created_at DESC';
      params = [userId];
    }
    const res = await p.query(query, params);
    return res.rows.map(mapIdeaRow);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlIdeas error:', err);
    return null;
  }
}

export async function fetchCloudSqlDocuments(projectId?: string): Promise<ProjectDocument[] | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const query = projectId
      ? 'SELECT * FROM "public"."project_document" WHERE project_id = $1 ORDER BY position ASC'
      : 'SELECT * FROM "public"."project_document" ORDER BY position ASC';
    const params = projectId ? [projectId] : [];
    const res = await p.query(query, params);
    return res.rows.map(mapDocumentRow);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlDocuments error:', err);
    return null;
  }
}

export async function fetchCloudSqlSuggestions(projectId?: string): Promise<Suggestion[] | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const query = projectId
      ? 'SELECT * FROM "public"."suggestion" WHERE project_id = $1 ORDER BY created_at DESC'
      : 'SELECT * FROM "public"."suggestion" ORDER BY created_at DESC';
    const params = projectId ? [projectId] : [];
    const res = await p.query(query, params);
    return res.rows.map(mapSuggestionRow);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlSuggestions error:', err);
    return null;
  }
}

export async function fetchCloudSqlBugs(projectId?: string): Promise<BugReport[] | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const query = projectId
      ? 'SELECT * FROM "public"."bug_report" WHERE project_id = $1 ORDER BY created_at DESC'
      : 'SELECT * FROM "public"."bug_report" ORDER BY created_at DESC';
    const params = projectId ? [projectId] : [];
    const res = await p.query(query, params);
    return res.rows.map(mapBugReportRow);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlBugs error:', err);
    return null;
  }
}

export async function fetchCloudSqlAll(): Promise<{
  projects: Project[];
  columns: ProjectColumn[];
  tasks: Task[];
  ideas: Idea[];
  documents: ProjectDocument[];
  suggestions: Suggestion[];
  bugs: BugReport[];
} | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const [projects, columns, tasks, ideas, documents, suggestions, bugs] = await Promise.all([
      fetchCloudSqlProjects(),
      fetchCloudSqlColumns(),
      fetchCloudSqlTasks(),
      fetchCloudSqlIdeas(),
      fetchCloudSqlDocuments(),
      fetchCloudSqlSuggestions(),
      fetchCloudSqlBugs()
    ]);

    if (projects === null || columns === null || tasks === null) {
      return null;
    }

    return {
      projects,
      columns,
      tasks,
      ideas: ideas || [],
      documents: documents || [],
      suggestions: suggestions || [],
      bugs: bugs || []
    };
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlAll error:', err);
    return null;
  }
}

// ==========================================================
// ENTITY PERSISTENCE FUNCTIONS & PERMISSION VALIDATION
// ==========================================================

export async function validateProjectPermission(
  projectIdOrEntity: string | any,
  requestingUserId?: string | null
): Promise<{ allowed: boolean; reason?: string }> {
  if (!requestingUserId) {
    return { allowed: false, reason: 'Acesso negado: identificação do usuário obrigatória.' };
  }

  const isSuper = await checkCloudSqlSuperUser(requestingUserId);
  if (isSuper) return { allowed: true };

  if (typeof projectIdOrEntity === 'object' && projectIdOrEntity !== null) {
    const ownerId = projectIdOrEntity.ownerId || projectIdOrEntity.owner_id;
    if (ownerId && ownerId !== requestingUserId) {
      const isMember = projectIdOrEntity.members?.some((m: any) => m.userId === requestingUserId && m.role !== 'viewer');
      if (!isMember) {
        return { allowed: false, reason: 'Acesso negado: você não tem permissão para alterar este projeto.' };
      }
    }
    return { allowed: true };
  }

  const p = getPool();
  if (!p) {
    const memProj = inMemoryProjects.get(projectIdOrEntity);
    if (memProj && memProj.ownerId && memProj.ownerId !== requestingUserId) {
      const isMember = memProj.members?.some((m: any) => m.userId === requestingUserId && m.role !== 'viewer');
      if (!isMember) return { allowed: false, reason: 'Acesso negado: você não tem permissão para alterar este projeto.' };
    }
    return { allowed: true };
  }

  try {
    const projRes = await p.query('SELECT owner_id FROM "public"."project" WHERE id = $1', [projectIdOrEntity]);
    if (projRes.rows.length === 0) {
      return { allowed: true };
    }

    const row = projRes.rows[0];
    if (row.owner_id === requestingUserId) {
      return { allowed: true };
    }

    const memberRes = await p.query(
      'SELECT role FROM "public"."project_member" WHERE project_id = $1 AND user_id = $2 LIMIT 1',
      [projectIdOrEntity, requestingUserId]
    );
    if (memberRes.rows.length > 0 && memberRes.rows[0].role !== 'viewer') {
      return { allowed: true };
    }

    return { allowed: false, reason: 'Acesso negado: você não tem permissão para alterar este projeto.' };
  } catch (err: any) {
    console.warn('[NeonDB] validateProjectPermission error:', err.message);
    return { allowed: false, reason: 'Erro na validação de permissão: ' + err.message };
  }
}

/**
 * Linha já existente (no banco) de uma tabela filha de projeto. null = não existe ou sem banco.
 * Usado para que a permissão seja decidida pelo que está GRAVADO, e não pelo que o cliente diz no corpo.
 */
async function getExistingRowOwnership(
  table: 'task' | 'project_column' | 'project_document' | 'suggestion' | 'bug_report',
  id: string
): Promise<{ projectId: string | null; createdById?: string | null; assigneeId?: string | null; authorUserId?: string | null } | null> {
  const p = getPool();
  if (!p) return null;
  const cols: Record<string, string> = {
    task: 'project_id, created_by_id, assignee_id',
    project_column: 'project_id',
    project_document: 'project_id',
    suggestion: 'project_id, author_user_id',
    bug_report: 'project_id, author_user_id'
  };
  try {
    const res = await p.query(`SELECT ${cols[table]} FROM "public"."${table}" WHERE id = $1`, [id]);
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return { projectId: r.project_id ?? null, createdById: r.created_by_id, assigneeId: r.assignee_id, authorUserId: r.author_user_id };
  } catch {
    // coluna ainda inexistente (schema antigo): trata como inexistente, a validação do projeto continua valendo
    return null;
  }
}

/** Para colunas/documentos: o projeto informado E o projeto da linha que já existe precisam permitir a escrita. */
async function validateChildWritePermission(
  table: 'project_column' | 'project_document',
  id: string,
  projectId: string,
  requestingUserId: string
): Promise<{ allowed: boolean; reason?: string }> {
  const perm = await validateProjectPermission(projectId, requestingUserId);
  if (!perm.allowed) return perm;
  const existing = await getExistingRowOwnership(table, id);
  if (existing?.projectId && existing.projectId !== projectId) {
    return validateProjectPermission(existing.projectId, requestingUserId);
  }
  return { allowed: true };
}

export async function validateTaskPermission(
  task: Task,
  requestingUserId?: string | null
): Promise<{ allowed: boolean; reason?: string }> {
  if (!requestingUserId) {
    return { allowed: false, reason: 'Acesso negado: identificação do usuário obrigatória.' };
  }

  const isSuper = await checkCloudSqlSuperUser(requestingUserId);
  if (isSuper) return { allowed: true };

  const denied = { allowed: false, reason: 'Acesso negado: você não tem permissão para alterar esta atividade.' };
  const p = getPool();

  if (!p) {
    const memTask = inMemoryTasks.get(task.id);
    if (memTask && (memTask.createdById === requestingUserId || memTask.assigneeId === requestingUserId)) return { allowed: true };
    if (task.projectId) return validateProjectPermission(task.projectId, requestingUserId);
    return denied;
  }

  try {
    const existing = await getExistingRowOwnership('task', task.id);
    if (existing) {
      // Atividade que já existe: vale quem criou, quem é o responsável (ambos lidos do BANCO) ou quem edita o projeto dela.
      if (existing.createdById === requestingUserId || existing.assigneeId === requestingUserId) {
        // mover para outro projeto exige permissão no destino também
        if (task.projectId && task.projectId !== existing.projectId) {
          const dest = await validateProjectPermission(task.projectId, requestingUserId);
          if (!dest.allowed) return dest;
        }
        return { allowed: true };
      }
      if (existing.projectId) {
        const cur = await validateProjectPermission(existing.projectId, requestingUserId);
        if (!cur.allowed) return denied;
        if (task.projectId && task.projectId !== existing.projectId) {
          const dest = await validateProjectPermission(task.projectId, requestingUserId);
          if (!dest.allowed) return dest;
        }
        return { allowed: true };
      }
      return denied;
    }

    // Atividade nova: só em projeto que o usuário pode editar.
    if (!task.projectId) return denied;
    return await validateProjectPermission(task.projectId, requestingUserId);
  } catch (err: any) {
    console.warn('[NeonDB] validateTaskPermission error:', err.message);
    return { allowed: false, reason: 'Erro na validação de permissão: ' + err.message };
  }
}

export async function validateIdeaPermission(
  ideaIdOrEntity: string | any,
  requestingUserId?: string | null,
  newOwnerId?: string
): Promise<{ allowed: boolean; reason?: string }> {
  if (!requestingUserId) return { allowed: true };

  const isSuper = await checkCloudSqlSuperUser(requestingUserId);
  if (isSuper) return { allowed: true };

  if (typeof ideaIdOrEntity === 'object' && ideaIdOrEntity !== null) {
    const ownerId = ideaIdOrEntity.ownerId || ideaIdOrEntity.owner_id;
    if (ownerId && ownerId !== requestingUserId) {
      return { allowed: false, reason: 'Acesso negado: esta ideia pertence a outro usuário.' };
    }
    return { allowed: true };
  }

  const p = getPool();
  if (!p) return { allowed: true };

  try {
    const ideaRes = await p.query('SELECT owner_id FROM "public"."idea" WHERE id = $1', [ideaIdOrEntity]);
    if (ideaRes.rows.length === 0) {
      if (newOwnerId && newOwnerId !== requestingUserId) {
        return { allowed: false, reason: 'Acesso negado: não é permitido criar ideias em nome de outro usuário.' };
      }
      return { allowed: true };
    }

    const ownerId = ideaRes.rows[0].owner_id;
    if (ownerId === requestingUserId) {
      return { allowed: true };
    }

    return { allowed: false, reason: 'Acesso negado: esta ideia pertence a outro usuário.' };
  } catch (err: any) {
    console.warn('[CloudSQL] validateIdeaPermission error:', err.message);
    return { allowed: true };
  }
}

export async function persistUser(user: { id: string; name: string; email: string; avatarUrl?: string }): Promise<void> {
  const p = getPool();
  if (!p) return;

  try {
    await p.query(
      `INSERT INTO "public"."user" (id, name, email, avatar_url, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         email = EXCLUDED.email,
         avatar_url = COALESCE(EXCLUDED.avatar_url, "user".avatar_url),
         updated_at = NOW()`,
      [user.id, user.name, user.email, user.avatarUrl || null]
    );
  } catch (err) {
    console.warn('[CloudSQL] persistUser error:', err);
  }
}

let projectProfileColumnsReady: boolean | null = null;

/** Garante as colunas `repository` e `tech_profile`; devolve false se o banco não permitir alterar o schema. */
async function ensureProjectProfileColumns(q: { query: (text: string) => Promise<unknown> }): Promise<boolean> {
  if (projectProfileColumnsReady !== null) return projectProfileColumnsReady;
  try {
    await q.query(`
      ALTER TABLE "public"."project" ADD COLUMN IF NOT EXISTS repository TEXT;
      ALTER TABLE "public"."project" ADD COLUMN IF NOT EXISTS tech_profile TEXT;
    `);
    projectProfileColumnsReady = true;
  } catch {
    // Sem permissão de DDL: continua gravando apenas as colunas legadas.
    projectProfileColumnsReady = false;
  }
  return projectProfileColumnsReady;
}

/** Upsert único de projeto, usado pela gravação individual e pela sincronização em lote. */
async function upsertProject(q: { query: (text: string, params?: unknown[]) => Promise<unknown> }, project: Project): Promise<void> {
  const withProfile = await ensureProjectProfileColumns(q);
  const base = [
    project.id,
    project.ownerId || 'demo-user-123',
    project.name,
    project.slug,
    project.shortDescription || null,
    project.description,
    project.visibility || 'PUBLIC',
    project.status || 'EM_ANDAMENTO',
    project.technologies || [],
    JSON.stringify(project.links || []),
    project.readme || null,
    project.createdAt || new Date().toISOString(),
    project.updatedAt || new Date().toISOString()
  ];
  const profileCols = withProfile ? ', repository, tech_profile' : '';
  const profilePlaceholders = withProfile ? ', $14, $15' : '';
  const profileUpdate = withProfile ? ',\n         repository = EXCLUDED.repository,\n         tech_profile = EXCLUDED.tech_profile' : '';
  const params = withProfile
    ? [...base, project.repository ? JSON.stringify(project.repository) : null, project.techProfile ? JSON.stringify(project.techProfile) : null]
    : base;

  await q.query(
    `INSERT INTO "public"."project"
     (id, owner_id, name, slug, short_description, description, visibility, status, technologies, links, readme, created_at, updated_at${profileCols})
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13${profilePlaceholders})
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       slug = EXCLUDED.slug,
       short_description = EXCLUDED.short_description,
       description = EXCLUDED.description,
       visibility = EXCLUDED.visibility,
       status = EXCLUDED.status,
       technologies = EXCLUDED.technologies,
       links = EXCLUDED.links,
       readme = EXCLUDED.readme${profileUpdate},
       updated_at = NOW()`,
    params
  );
}

export async function persistProject(project: Project, requestingUserId?: string): Promise<void> {
  inMemoryProjects.set(project.id, project);
  if (project.slug) inMemoryProjects.set(project.slug, project);

  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const perm = await validateProjectPermission(project.id, requestingUserId);
    if (!perm.allowed) {
      throw new Error(perm.reason || 'Acesso negado: você não tem permissão para alterar este projeto.');
    }
    // Projeto novo: não dá para criar em nome de outra pessoa (a menos que seja superusuário).
    const already = await p.query('SELECT 1 FROM "public"."project" WHERE id = $1', [project.id]);
    if (already.rows.length === 0 && project.ownerId && project.ownerId !== requestingUserId) {
      if (!(await checkCloudSqlSuperUser(requestingUserId))) {
        throw new Error('Acesso negado: não é permitido criar projetos em nome de outro usuário.');
      }
    }
  }

  try {
    await persistUser({
      id: project.ownerId || 'demo-user-123',
      name: project.ownerName || 'Victor Reghini',
      email: 'contato@victorreghini.com.br'
    });

    await upsertProject(p, project);
  } catch (err) {
    console.warn('[CloudSQL] persistProject error:', err);
    throw err;
  }
}

export async function deleteCloudSqlProject(projectId: string, requestingUserId?: string): Promise<void> {
  for (const [k, p] of inMemoryProjects.entries()) {
    if (p.id === projectId) inMemoryProjects.delete(k);
  }

  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const perm = await validateProjectPermission(projectId, requestingUserId);
    if (!perm.allowed) {
      throw new Error(perm.reason || 'Acesso negado: você não tem permissão para excluir este projeto.');
    }
  }

  try {
    await p.query('DELETE FROM "public"."project" WHERE id = $1', [projectId]);
  } catch (err) {
    console.warn('[CloudSQL] deleteCloudSqlProject error:', err);
    throw err;
  }
}

export async function touchCloudSqlProject(projectId: string): Promise<void> {
  const p = getPool();
  if (!p || !projectId) return;
  try {
    await p.query('UPDATE "public"."project" SET updated_at = NOW() WHERE id = $1', [projectId]);
  } catch (err) {
    console.warn('[CloudSQL] touchCloudSqlProject error:', err);
  }
}

let schemaEnsured = false;
async function ensureSchema(p: any): Promise<void> {
  if (schemaEnsured) return;
  try {
    await p.query(`
      ALTER TABLE "public"."project_column" ADD COLUMN IF NOT EXISTS auto_complete BOOLEAN DEFAULT FALSE;
      ALTER TABLE "public"."task" ADD COLUMN IF NOT EXISTS concluded BOOLEAN DEFAULT FALSE;
      ALTER TABLE "public"."task" ADD COLUMN IF NOT EXISTS assignee_id TEXT;
      ALTER TABLE "public"."task" ADD COLUMN IF NOT EXISTS assignee_name TEXT;
      ALTER TABLE "public"."task" ADD COLUMN IF NOT EXISTS resolution_note TEXT;
      ALTER TABLE "public"."task" ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
      ALTER TABLE "public"."task" ADD COLUMN IF NOT EXISTS attachments JSONB;
      ALTER TABLE "public"."task" ADD COLUMN IF NOT EXISTS concluded_at TIMESTAMPTZ;
      -- Tarefas já concluídas antes deste campo existir: a última alteração é a melhor aproximação.
      UPDATE "public"."task" SET concluded_at = updated_at WHERE concluded = TRUE AND concluded_at IS NULL;
    `);
    schemaEnsured = true;
  } catch {
    // Ignore schema extension failures on restricted permissions
  }
}

export async function persistColumn(column: ProjectColumn, requestingUserId?: string): Promise<void> {
  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const perm = await validateChildWritePermission('project_column', column.id, column.projectId, requestingUserId);
    if (!perm.allowed) {
      throw new Error(perm.reason || 'Acesso negado: você não tem permissão para alterar colunas deste projeto.');
    }
  }

  try {
    await ensureSchema(p);

    // Ensure project exists to satisfy project_column_project_id_fkey
    const projCheck = await p.query('SELECT id FROM "public"."project" WHERE id = $1', [column.projectId]);
    if (projCheck.rows.length === 0) {
      await p.query(
        `INSERT INTO "public"."project" (id, name, slug, description, visibility, status, created_at, updated_at)
         VALUES ($1, 'Projeto', $1, '', 'PUBLIC', 'EM_ANDAMENTO', NOW(), NOW())
         ON CONFLICT (id) DO NOTHING`,
        [column.projectId]
      );
    }

    // Prevent duplicate columns with same normalized key or name under another ID in the same project
    const idCheck = await p.query(
      'SELECT id FROM "public"."project_column" WHERE id = $1 AND project_id = $2 LIMIT 1',
      [column.id, column.projectId]
    );
    if (idCheck.rows.length === 0) {
      const normalizedKey = (column.key || column.name || '').trim();
      const normalizedName = (column.name || '').trim();
      const dupCheck = await p.query(
        `SELECT id FROM "public"."project_column"
         WHERE project_id = $1
           AND (LOWER(TRIM(key)) = LOWER(TRIM($2)) OR LOWER(TRIM(name)) = LOWER(TRIM($3)))
         LIMIT 1`,
        [column.projectId, normalizedKey, normalizedName]
      );
      if (dupCheck.rows.length > 0) {
        return;
      }
    }

    await p.query(
      `INSERT INTO "public"."project_column" 
       (id, project_id, name, key, position, color, auto_complete, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         key = EXCLUDED.key,
         position = EXCLUDED.position,
         color = EXCLUDED.color,
         auto_complete = EXCLUDED.auto_complete,
         updated_at = NOW()`,
      [
        column.id,
        column.projectId,
        column.name,
        column.key,
        column.position,
        column.color || '#6366f1',
        Boolean(column.autoComplete),
        column.createdAt || new Date().toISOString(),
        column.updatedAt || new Date().toISOString()
      ]
    );

    await touchCloudSqlProject(column.projectId);
  } catch (err) {
    console.error('[CloudSQL] persistColumn error:', err);
  }
}

export async function deleteCloudSqlColumn(columnId: string, projectId?: string, fallbackColumnId?: string, requestingUserId?: string): Promise<void> {
  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    let targetProjectId = projectId;
    if (!targetProjectId) {
      const colRes = await p.query('SELECT project_id FROM "public"."project_column" WHERE id = $1', [columnId]);
      targetProjectId = colRes.rows[0]?.project_id;
    }
    if (targetProjectId) {
      const perm = await validateProjectPermission(targetProjectId, requestingUserId);
      if (!perm.allowed) {
        throw new Error(perm.reason || 'Acesso negado: você não tem permissão para excluir colunas deste projeto.');
      }
    }
  }

  try {
    if (fallbackColumnId) {
      if (projectId) {
        await p.query('UPDATE "public"."task" SET column_id = $1, updated_at = NOW() WHERE column_id = $2 AND project_id = $3', [fallbackColumnId, columnId, projectId]);
      } else {
        await p.query('UPDATE "public"."task" SET column_id = $1, updated_at = NOW() WHERE column_id = $2', [fallbackColumnId, columnId]);
      }
    } else {
      if (projectId) {
        await p.query('DELETE FROM "public"."task" WHERE column_id = $1 AND project_id = $2', [columnId, projectId]);
      } else {
        await p.query('DELETE FROM "public"."task" WHERE column_id = $1', [columnId]);
      }
    }

    if (projectId) {
      await p.query('DELETE FROM "public"."project_column" WHERE id = $1 AND project_id = $2', [columnId, projectId]);
      await touchCloudSqlProject(projectId);
    } else {
      await p.query('DELETE FROM "public"."project_column" WHERE id = $1', [columnId]);
    }
  } catch (err) {
    console.warn('[CloudSQL] deleteCloudSqlColumn error:', err);
  }
}

export async function persistTask(task: Task, requestingUserId?: string): Promise<void> {
  inMemoryTasks.set(task.id, task);

  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const perm = await validateTaskPermission(task, requestingUserId);
    if (!perm.allowed) {
      throw new Error(perm.reason || 'Acesso negado: você não tem permissão para alterar esta atividade.');
    }
    // Atividade nova: a autoria é de quem a criou (identidade verificada), não do que vier no corpo.
    if (!(await getExistingRowOwnership('task', task.id)) && task.createdById !== requestingUserId && !(await checkCloudSqlSuperUser(requestingUserId))) {
      task = { ...task, createdById: requestingUserId };
    }
  }

  try {
    await ensureSchema(p);

    if (task.createdById) {
      await persistUser({
        id: task.createdById,
        name: task.createdByName || 'Usuário',
        email: `${task.createdById}@example.com`
      });
    }

    // 1. Ensure project exists to satisfy task_project_id_fkey
    const projCheck = await p.query('SELECT id FROM "public"."project" WHERE id = $1', [task.projectId]);
    if (projCheck.rows.length === 0) {
      await p.query(
        `INSERT INTO "public"."project" (id, name, slug, description, visibility, status, created_at, updated_at)
         VALUES ($1, 'Projeto', $1, '', 'PUBLIC', 'EM_ANDAMENTO', NOW(), NOW())
         ON CONFLICT (id) DO NOTHING`,
        [task.projectId]
      );
    }

    // 2. Ensure column exists in THIS project to satisfy task_column_id_fkey and project isolation
    const colCheck = await p.query('SELECT id FROM "public"."project_column" WHERE id = $1 AND project_id = $2', [task.columnId, task.projectId]);
    if (colCheck.rows.length === 0) {
      // Check if project has any column we can map to
      const anyColRes = await p.query('SELECT id FROM "public"."project_column" WHERE project_id = $1 ORDER BY position LIMIT 1', [task.projectId]);
      if (anyColRes.rows.length > 0) {
        task.columnId = anyColRes.rows[0].id;
      } else {
        // Auto-create column scoped to this project so foreign key constraint is satisfied
        const newColId = task.columnId.includes(task.projectId) ? task.columnId : `col_${task.projectId}_backlog`;
        task.columnId = newColId;
        await p.query(
          `INSERT INTO "public"."project_column" (id, project_id, name, key, position, color, created_at, updated_at)
           VALUES ($1, $2, 'Backlog', 'backlog', 0, '#64748b', NOW(), NOW())
           ON CONFLICT (id) DO NOTHING`,
          [newColId, task.projectId]
        );
      }
    }

    await p.query(
      `INSERT INTO "public"."task" 
       (id, project_id, column_id, title, description, priority, position, due_date, concluded, created_by_id, created_by_name, created_at, updated_at, assignee_id, assignee_name, resolution_note, archived_at, attachments, concluded_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18::jsonb, $19)
       ON CONFLICT (id) DO UPDATE SET
         column_id = EXCLUDED.column_id,
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         priority = EXCLUDED.priority,
         position = EXCLUDED.position,
         due_date = EXCLUDED.due_date,
         concluded = EXCLUDED.concluded,
         assignee_id = EXCLUDED.assignee_id,
         assignee_name = EXCLUDED.assignee_name,
         resolution_note = EXCLUDED.resolution_note,
         archived_at = EXCLUDED.archived_at,
         attachments = EXCLUDED.attachments,
         -- Data de conclusão: nasce ao concluir, é mantida enquanto concluída e some ao reabrir.
         concluded_at = CASE WHEN EXCLUDED.concluded THEN COALESCE("task".concluded_at, EXCLUDED.concluded_at, NOW()) ELSE NULL END,
         updated_at = NOW()`,
      [
        task.id,
        task.projectId,
        task.columnId,
        task.title,
        task.description || '',
        task.priority || 'MEDIA',
        task.position,
        task.dueDate ? task.dueDate.split('T')[0] : null,
        Boolean(task.concluded),
        task.createdById || null,
        task.createdByName || null,
        task.createdAt || new Date().toISOString(),
        task.updatedAt || new Date().toISOString(),
        task.assigneeId || null,
        task.assigneeName || null,
        task.resolutionNote || null,
        task.archivedAt || null,
        JSON.stringify(sanitizeAttachments(task.attachments)),
        concludedAtValue(task)
      ]
    );

    await touchCloudSqlProject(task.projectId);
  } catch (err) {
    console.error('[CloudSQL] persistTask error:', err);
  }
}

export async function deleteCloudSqlTask(taskId: string, requestingUserId?: string): Promise<void> {
  inMemoryTasks.delete(taskId);

  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const isSuper = await checkCloudSqlSuperUser(requestingUserId);
    if (!isSuper) {
      const taskRes = await p.query('SELECT project_id, created_by_id FROM "public"."task" WHERE id = $1', [taskId]);
      if (taskRes.rows.length > 0) {
        const row = taskRes.rows[0];
        if (row.created_by_id !== requestingUserId) {
          const perm = await validateProjectPermission(row.project_id, requestingUserId);
          if (!perm.allowed) {
            throw new Error('Acesso negado: você não tem permissão para excluir esta atividade.');
          }
        }
      }
    }
  }

  try {
    await p.query('DELETE FROM "public"."task" WHERE id = $1', [taskId]);
  } catch (err) {
    console.warn('[CloudSQL] deleteCloudSqlTask error:', err);
    throw err;
  }
}

export async function persistIdea(idea: Idea, requestingUserId?: string): Promise<void> {
  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const perm = await validateIdeaPermission(idea.id, requestingUserId, idea.ownerId);
    if (!perm.allowed) {
      throw new Error(perm.reason || 'Acesso negado: você não tem permissão para alterar esta ideia.');
    }
  }

  try {
    if (idea.ownerId) {
      await persistUser({
        id: idea.ownerId,
        name: idea.ownerName || 'Usuário',
        email: `${idea.ownerId}@example.com`
      });
    }

    await p.query(
      `INSERT INTO "public"."idea" 
       (id, project_id, owner_id, converted_project_id, title, description, visibility, status, technologies, links, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         project_id = EXCLUDED.project_id,
         converted_project_id = EXCLUDED.converted_project_id,
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         visibility = EXCLUDED.visibility,
         status = EXCLUDED.status,
         technologies = EXCLUDED.technologies,
         links = EXCLUDED.links,
         updated_at = NOW()`,
      [
        idea.id,
        idea.projectId || null,
        idea.ownerId || 'demo-user-123',
        idea.convertedProjectId || null,
        idea.title,
        idea.description,
        idea.visibility || 'PUBLIC',
        idea.status || 'NOVA',
        idea.technologies || [],
        JSON.stringify(idea.links || []),
        idea.createdAt || new Date().toISOString(),
        idea.updatedAt || new Date().toISOString()
      ]
    );
  } catch (err) {
    console.warn('[CloudSQL] persistIdea error:', err);
  }
}

export async function deleteCloudSqlIdea(ideaId: string, requestingUserId?: string): Promise<void> {
  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const perm = await validateIdeaPermission(ideaId, requestingUserId);
    if (!perm.allowed) {
      throw new Error(perm.reason || 'Acesso negado: você não tem permissão para excluir esta ideia.');
    }
  }

  try {
    await p.query('DELETE FROM "public"."idea" WHERE id = $1', [ideaId]);
  } catch (err) {
    console.warn('[CloudSQL] deleteCloudSqlIdea error:', err);
    throw err;
  }
}

export async function persistDocument(doc: ProjectDocument, requestingUserId?: string): Promise<void> {
  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const perm = await validateChildWritePermission('project_document', doc.id, doc.projectId, requestingUserId);
    if (!perm.allowed) {
      throw new Error(perm.reason || 'Acesso negado: você não tem permissão para alterar documentos deste projeto.');
    }
  }

  try {
    await p.query(
      `INSERT INTO "public"."project_document" 
       (id, project_id, title, content, type, position, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         content = EXCLUDED.content,
         type = EXCLUDED.type,
         position = EXCLUDED.position,
         updated_at = NOW()`,
      [
        doc.id,
        doc.projectId,
        doc.title,
        doc.content,
        (doc.type ? doc.type.toLowerCase() : 'markdown'),
        doc.position ?? 0,
        doc.createdAt || new Date().toISOString(),
        doc.updatedAt || new Date().toISOString()
      ]
    );

    await touchCloudSqlProject(doc.projectId);
  } catch (err) {
    console.warn('[CloudSQL] persistDocument error:', err);
  }
}

export async function deleteCloudSqlDocument(docId: string, requestingUserId?: string): Promise<void> {
  const p = getPool();
  if (!p) return;

  if (requestingUserId) {
    const isSuper = await checkCloudSqlSuperUser(requestingUserId);
    if (!isSuper) {
      const docRes = await p.query('SELECT project_id FROM "public"."project_document" WHERE id = $1', [docId]);
      if (docRes.rows.length > 0) {
        const perm = await validateProjectPermission(docRes.rows[0].project_id, requestingUserId);
        if (!perm.allowed) {
          throw new Error('Acesso negado: você não tem permissão para excluir este documento.');
        }
      }
    }
  }

  try {
    await p.query('DELETE FROM "public"."project_document" WHERE id = $1', [docId]);
  } catch (err) {
    console.warn('[CloudSQL] deleteCloudSqlDocument error:', err);
    throw err;
  }
}

/**
 * Sugestões e bugs podem ser enviados por qualquer pessoa (inclusive visitante) a um projeto não privado,
 * mas só o time do projeto (dono/membro com edição/superusuário) altera ou muda o status de um item existente.
 * Retorna true quando o solicitante é do time.
 */
async function resolveFeedbackWriteMode(
  table: 'suggestion' | 'bug_report',
  item: { id: string; projectId: string },
  requestingUserId?: string | null
): Promise<'team' | 'submit'> {
  const p = getPool();
  if (p) {
    const proj = await p.query('SELECT visibility FROM "public"."project" WHERE id = $1', [item.projectId]);
    if (proj.rows.length === 0) throw new Error('Projeto não encontrado.');
    const isTeam = requestingUserId ? (await validateProjectPermission(item.projectId, requestingUserId)).allowed : false;
    if (isTeam) {
      const existing = await getExistingRowOwnership(table, item.id);
      if (existing?.projectId && existing.projectId !== item.projectId) {
        const cur = await validateProjectPermission(existing.projectId, requestingUserId);
        if (!cur.allowed) throw new Error('Acesso negado: você não tem permissão para alterar este item.');
      }
      return 'team';
    }
    if (proj.rows[0].visibility === 'PRIVATE') throw new Error('Acesso negado: este projeto é privado.');
  }
  return 'submit';
}

async function assertCanDeleteFeedback(table: 'suggestion' | 'bug_report', id: string, requestingUserId?: string | null): Promise<void> {
  if (!requestingUserId) throw new Error('Acesso negado: identificação do usuário obrigatória.');
  const existing = await getExistingRowOwnership(table, id);
  if (!existing) return;
  if (existing.authorUserId && existing.authorUserId === requestingUserId) return;
  if (existing.projectId && (await validateProjectPermission(existing.projectId, requestingUserId)).allowed) return;
  throw new Error('Acesso negado: você não tem permissão para excluir este item.');
}

export async function persistSuggestion(sug: Suggestion, requestingUserId?: string | null): Promise<void> {
  const p = getPool();
  if (!p) return;

  const mode = await resolveFeedbackWriteMode('suggestion', sug, requestingUserId);
  if (mode === 'submit') {
    // envio de visitante/usuário comum: só cria; autoria vem da identidade verificada e o status começa no padrão
    sug = { ...sug, authorUserId: requestingUserId || null, status: 'ABERTO' as any };
  }
  const onConflict = mode === 'team' ? null : 'DO NOTHING';

  try {
    await p.query(
      `INSERT INTO "public"."suggestion" 
       (id, project_id, author_user_id, author_name, author_email, title, description, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ${onConflict ? 'ON CONFLICT (id) DO NOTHING' : `ON CONFLICT (id) DO UPDATE SET
         author_name = EXCLUDED.author_name,
         author_email = EXCLUDED.author_email,
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         status = EXCLUDED.status,
         updated_at = NOW()`}`,
      [
        sug.id,
        sug.projectId,
        sug.authorUserId || null,
        sug.authorName || 'Anônimo',
        sug.authorEmail || null,
        sug.title,
        sug.description,
        sug.status || 'PENDENTE',
        sug.createdAt || new Date().toISOString(),
        sug.updatedAt || new Date().toISOString()
      ]
    );

    await touchCloudSqlProject(sug.projectId);
  } catch (err) {
    console.warn('[CloudSQL] persistSuggestion error:', err);
  }
}

export async function deleteCloudSqlSuggestion(sugId: string, requestingUserId?: string | null): Promise<void> {
  const p = getPool();
  if (!p) return;
  await assertCanDeleteFeedback('suggestion', sugId, requestingUserId);
  try {
    await p.query('DELETE FROM "public"."suggestion" WHERE id = $1', [sugId]);
  } catch (err) {
    console.warn('[CloudSQL] deleteCloudSqlSuggestion error:', err);
  }
}

export async function persistBugReport(bug: BugReport, requestingUserId?: string | null): Promise<void> {
  const p = getPool();
  if (!p) return;

  const mode = await resolveFeedbackWriteMode('bug_report', bug, requestingUserId);
  if (mode === 'submit') {
    bug = { ...bug, authorUserId: requestingUserId || null, status: 'ABERTO' as any };
  }
  const insertOnly = mode !== 'team';

  try {
    await p.query(
      `INSERT INTO "public"."bug_report" 
       (id, project_id, author_user_id, author_name, author_email, title, description, severity, status, environment, steps_to_reproduce, expected_behavior, observed_behavior, image_url, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       ${insertOnly ? 'ON CONFLICT (id) DO NOTHING' : `ON CONFLICT (id) DO UPDATE SET
         author_name = EXCLUDED.author_name,
         author_email = EXCLUDED.author_email,
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         severity = EXCLUDED.severity,
         status = EXCLUDED.status,
         environment = EXCLUDED.environment,
         steps_to_reproduce = EXCLUDED.steps_to_reproduce,
         expected_behavior = EXCLUDED.expected_behavior,
         observed_behavior = EXCLUDED.observed_behavior,
         image_url = EXCLUDED.image_url,
         updated_at = NOW()`}`,
      [
        bug.id,
        bug.projectId,
        bug.authorUserId || null,
        bug.authorName || 'Anônimo',
        bug.authorEmail || null,
        bug.title,
        bug.description,
        bug.severity || 'MEDIA',
        bug.status || 'PENDENTE',
        bug.environment || null,
        bug.stepsToReproduce || null,
        bug.expectedBehavior || null,
        bug.observedBehavior || null,
        bug.imageUrl || null,
        bug.createdAt || new Date().toISOString(),
        bug.updatedAt || new Date().toISOString()
      ]
    );

    await touchCloudSqlProject(bug.projectId);
  } catch (err) {
    console.warn('[CloudSQL] persistBugReport error:', err);
  }
}

export async function deleteCloudSqlBugReport(bugId: string, requestingUserId?: string | null): Promise<void> {
  const p = getPool();
  if (!p) return;
  await assertCanDeleteFeedback('bug_report', bugId, requestingUserId);
  try {
    await p.query('DELETE FROM "public"."bug_report" WHERE id = $1', [bugId]);
  } catch (err) {
    console.warn('[CloudSQL] deleteCloudSqlBugReport error:', err);
  }
}

// ==========================================================
// BULK SYNCHRONIZATION
// ==========================================================

export async function syncAllToCloudSql(data: {
  projects?: Project[];
  columns?: ProjectColumn[];
  tasks?: Task[];
  ideas?: Idea[];
  documents?: ProjectDocument[];
  suggestions?: Suggestion[];
  bugs?: BugReport[];
}, _requestingUserId?: string): Promise<{
  success: boolean;
  message: string;
  syncedCount: {
    projects: number;
    columns: number;
    tasks: number;
    ideas: number;
    documents: number;
    suggestions: number;
    bugs: number;
  };
}> {
  const p = getPool();
  if (!p) {
    throw new Error('NeonDB não configurado. Defina DATABASE_URL no arquivo .env.');
  }

  // DDL fora da transação: um ALTER que falhe dentro do BEGIN abortaria todo o lote.
  await ensureProjectProfileColumns(p);
  await ensureSchema(p);

  const client = await p.connect();
  try {
    await client.query('BEGIN');

    // 1. Projects
    for (const proj of (data.projects || [])) {
      await client.query(
        `INSERT INTO "public"."user" (id, name, email, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (id) DO NOTHING`,
        [proj.ownerId || 'demo-user-123', proj.ownerName || 'Victor Reghini', 'contato@victorreghini.com.br']
      );

      await upsertProject(client, proj);
    }

    // 2. Columns (deduplicate by project_id + key/name and remap any duplicate column IDs for tasks)
    const colIdMap = new Map<string, string>();
    for (const col of (data.columns || [])) {
      const idCheck = await client.query(
        'SELECT id FROM "public"."project_column" WHERE id = $1 AND project_id = $2 LIMIT 1',
        [col.id, col.projectId]
      );
      if (idCheck.rows.length === 0) {
        const dupCheck = await client.query(
          `SELECT id FROM "public"."project_column"
           WHERE project_id = $1
             AND (LOWER(TRIM(key)) = LOWER(TRIM($2)) OR LOWER(TRIM(name)) = LOWER(TRIM($3)))
           LIMIT 1`,
          [col.projectId, (col.key || col.name || '').trim(), (col.name || '').trim()]
        );
        if (dupCheck.rows.length > 0) {
          colIdMap.set(col.id, dupCheck.rows[0].id);
          continue;
        }
      }

      await client.query(
        `INSERT INTO "public"."project_column" 
         (id, project_id, name, key, position, color, auto_complete, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           key = EXCLUDED.key,
           position = EXCLUDED.position,
           color = EXCLUDED.color,
           auto_complete = EXCLUDED.auto_complete,
           updated_at = NOW()`,
        [
          col.id,
          col.projectId,
          col.name,
          col.key,
          col.position,
          col.color || '#6366f1',
          Boolean(col.autoComplete),
          col.createdAt || new Date().toISOString(),
          col.updatedAt || new Date().toISOString()
        ]
      );
    }

    // 3. Tasks
    for (const task of (data.tasks || [])) {
      if (task.createdById) {
        await client.query(
          `INSERT INTO "public"."user" (id, name, email, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (id) DO NOTHING`,
          [task.createdById, task.createdByName || 'Usuário', `${task.createdById}@example.com`]
        );
      }

      const resolvedColumnId = colIdMap.get(task.columnId) || task.columnId;

      await client.query(
        `INSERT INTO "public"."task" 
         (id, project_id, column_id, title, description, priority, position, due_date, concluded, created_by_id, created_by_name, created_at, updated_at, assignee_id, assignee_name, resolution_note, archived_at, attachments, concluded_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18::jsonb, $19)
         ON CONFLICT (id) DO UPDATE SET
           column_id = EXCLUDED.column_id,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           priority = EXCLUDED.priority,
           position = EXCLUDED.position,
           due_date = EXCLUDED.due_date,
           concluded = EXCLUDED.concluded,
           assignee_id = EXCLUDED.assignee_id,
           assignee_name = EXCLUDED.assignee_name,
           resolution_note = EXCLUDED.resolution_note,
           archived_at = EXCLUDED.archived_at,
           attachments = EXCLUDED.attachments,
           concluded_at = CASE WHEN EXCLUDED.concluded THEN COALESCE("task".concluded_at, EXCLUDED.concluded_at, NOW()) ELSE NULL END,
           updated_at = NOW()`,
        [
          task.id,
          task.projectId,
          resolvedColumnId,
          task.title,
          task.description || '',
          task.priority || 'MEDIA',
          task.position,
          task.dueDate ? task.dueDate.split('T')[0] : null,
          Boolean(task.concluded),
          task.createdById || null,
          task.createdByName || null,
          task.createdAt || new Date().toISOString(),
          task.updatedAt || new Date().toISOString(),
          task.assigneeId || null,
          task.assigneeName || null,
          task.resolutionNote || null,
          task.archivedAt || null,
          JSON.stringify(sanitizeAttachments(task.attachments)),
          concludedAtValue(task)
        ]
      );
    }

    // 4. Ideas
    for (const idea of (data.ideas || [])) {
      if (idea.ownerId) {
        await client.query(
          `INSERT INTO "public"."user" (id, name, email, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (id) DO NOTHING`,
          [idea.ownerId, idea.ownerName || 'Usuário', `${idea.ownerId}@example.com`]
        );
      }

      await client.query(
        `INSERT INTO "public"."idea" 
         (id, project_id, owner_id, converted_project_id, title, description, visibility, status, technologies, links, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO UPDATE SET
           project_id = EXCLUDED.project_id,
           converted_project_id = EXCLUDED.converted_project_id,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           visibility = EXCLUDED.visibility,
           status = EXCLUDED.status,
           technologies = EXCLUDED.technologies,
           links = EXCLUDED.links,
           updated_at = NOW()`,
        [
          idea.id,
          idea.projectId || null,
          idea.ownerId || 'demo-user-123',
          idea.convertedProjectId || null,
          idea.title,
          idea.description,
          idea.visibility || 'PUBLIC',
          idea.status || 'NOVA',
          idea.technologies || [],
          JSON.stringify(idea.links || []),
          idea.createdAt || new Date().toISOString(),
          idea.updatedAt || new Date().toISOString()
        ]
      );
    }

    // 5. Documents
    for (const doc of (data.documents || [])) {
      await client.query(
        `INSERT INTO "public"."project_document" 
         (id, project_id, title, content, type, position, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           content = EXCLUDED.content,
           type = EXCLUDED.type,
           position = EXCLUDED.position,
           updated_at = NOW()`,
        [
          doc.id,
          doc.projectId,
          doc.title,
          doc.content,
          (doc.type ? doc.type.toLowerCase() : 'markdown'),
          doc.position ?? 0,
          doc.createdAt || new Date().toISOString(),
          doc.updatedAt || new Date().toISOString()
        ]
      );
    }

    // 6. Suggestions
    for (const sug of (data.suggestions || [])) {
      await client.query(
        `INSERT INTO "public"."suggestion" 
         (id, project_id, author_user_id, author_name, author_email, title, description, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           author_name = EXCLUDED.author_name,
           author_email = EXCLUDED.author_email,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           status = EXCLUDED.status,
           updated_at = NOW()`,
        [
          sug.id,
          sug.projectId,
          sug.authorUserId || null,
          sug.authorName || 'Anônimo',
          sug.authorEmail || null,
          sug.title,
          sug.description,
          sug.status || 'PENDENTE',
          sug.createdAt || new Date().toISOString(),
          sug.updatedAt || new Date().toISOString()
        ]
      );
    }

    // 7. Bugs
    for (const bug of (data.bugs || [])) {
      await client.query(
        `INSERT INTO "public"."bug_report" 
         (id, project_id, author_user_id, author_name, author_email, title, description, severity, status, environment, steps_to_reproduce, expected_behavior, observed_behavior, image_url, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         ON CONFLICT (id) DO UPDATE SET
           author_name = EXCLUDED.author_name,
           author_email = EXCLUDED.author_email,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           severity = EXCLUDED.severity,
           status = EXCLUDED.status,
           environment = EXCLUDED.environment,
           steps_to_reproduce = EXCLUDED.steps_to_reproduce,
           expected_behavior = EXCLUDED.expected_behavior,
           observed_behavior = EXCLUDED.observed_behavior,
           image_url = EXCLUDED.image_url,
           updated_at = NOW()`,
        [
          bug.id,
          bug.projectId,
          bug.authorUserId || null,
          bug.authorName || 'Anônimo',
          bug.authorEmail || null,
          bug.title,
          bug.description,
          bug.severity || 'MEDIA',
          bug.status || 'PENDENTE',
          bug.environment || null,
          bug.stepsToReproduce || null,
          bug.expectedBehavior || null,
          bug.observedBehavior || null,
          bug.imageUrl || null,
          bug.createdAt || new Date().toISOString(),
          bug.updatedAt || new Date().toISOString()
        ]
      );
    }

    await client.query('COMMIT');
    return {
      success: true,
      message: 'Todos os dados foram persistidos e sincronizados com sucesso no NeonDB!',
      syncedCount: {
        projects: (data.projects || []).length,
        columns: (data.columns || []).length,
        tasks: (data.tasks || []).length,
        ideas: (data.ideas || []).length,
        documents: (data.documents || []).length,
        suggestions: (data.suggestions || []).length,
        bugs: (data.bugs || []).length
      }
    };
  } catch (err: any) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Generates an SQL INSERT script that the user can copy & paste directly into
 * Neon SQL Editor!
 */
export function generateSqlInsertScript(data: {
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
    '-- SCRIPT DE CARGA COMPLETO PARA NEONDB (Neon SQL Editor)',
    '-- PostgreSQL Serverless Database',
    `-- Gerado em: ${new Date().toISOString()}`,
    '--',
    'BEGIN;',
    ''
  ];

  // Users
  lines.push('-- 1. Usuários');
  lines.push(`INSERT INTO "public"."user" (id, name, email) 
VALUES ('demo-user-123', 'Victor Reghini', 'contato@victorreghini.com.br')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email;`);
  lines.push('');

  // Projects
  lines.push('-- 2. Projetos');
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
  lines.push('-- 3. Colunas do Kanban');
  for (const c of data.columns) {
    const name = (c.name || '').replace(/'/g, "''");
    lines.push(`INSERT INTO "public"."project_column" (id, project_id, name, key, position, color, created_at, updated_at)
VALUES ('${c.id}', '${c.projectId}', '${name}', '${c.key}', ${c.position}, '${c.color || '#6366f1'}', '${c.createdAt}', '${c.updatedAt}')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position, color = EXCLUDED.color, updated_at = NOW();`);
  }
  lines.push('');

  // Tasks
  lines.push('-- 4. Atividades do Kanban');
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
    lines.push('-- 5. Ideias');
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
    lines.push('-- 6. Documentos');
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
    lines.push('-- 7. Sugestões');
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
    lines.push('-- 8. Bugs Reportados');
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
  lines.push('');
  lines.push('-- Consultas de verificação:');
  lines.push('SELECT COUNT(*) AS total_projetos FROM "public"."project";');
  lines.push('SELECT COUNT(*) AS total_colunas FROM "public"."project_column";');
  lines.push('SELECT COUNT(*) AS total_atividades FROM "public"."task";');
  lines.push('SELECT COUNT(*) AS total_ideias FROM "public"."idea";');
  lines.push('SELECT COUNT(*) AS total_documentos FROM "public"."project_document";');
  lines.push('SELECT COUNT(*) AS total_sugestoes FROM "public"."suggestion";');
  lines.push('SELECT COUNT(*) AS total_bugs FROM "public"."bug_report";');
  lines.push('SELECT COUNT(*) AS total_usuarios FROM "public"."user";');

  return lines.join('\n');
}

// ==========================================================
// SUPER USUÁRIO & SYSTEM SETTINGS
// Validação ESTRITA no PostgreSQL (Cloud SQL)
// ==========================================================

export async function ensureSystemSettingsSchema(): Promise<void> {
  const p = getPool();
  if (!p) return;
  try {
    await p.query(`
      ALTER TABLE "public"."user" 
      ADD COLUMN IF NOT EXISTS is_super_user BOOLEAN NOT NULL DEFAULT FALSE;

      CREATE TABLE IF NOT EXISTS "public"."system_setting" (
        id TEXT PRIMARY KEY,
        theme TEXT NOT NULL DEFAULT 'dark',
        primary_color TEXT NOT NULL DEFAULT '#2563eb',
        secondary_color TEXT NOT NULL DEFAULT '#8b5cf6',
        allow_registration BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_by TEXT
      );

      INSERT INTO "public"."system_setting" (id, theme, primary_color, secondary_color, allow_registration, updated_at)
      VALUES ('default', 'dark', '#2563eb', '#8b5cf6', TRUE, NOW())
      ON CONFLICT (id) DO NOTHING;
    `);
  } catch (err: any) {
    console.warn('[CloudSQL] ensureSystemSettingsSchema warning:', err.message);
  }
}

export async function checkCloudSqlSuperUser(userId?: string, email?: string): Promise<boolean> {
  const p = getPool();
  if (!p) return false;

  const cleanId = (userId || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanId && !cleanEmail) return false;

  try {
    await ensureSystemSettingsSchema();
    const res = await p.query(
      `SELECT is_super_user FROM "public"."user" 
       WHERE (id = $1 OR (LOWER(email) = $2 AND email IS NOT NULL AND email != '')) 
         AND is_super_user = TRUE 
       LIMIT 1`,
      [cleanId || null, cleanEmail || null]
    );

    return (res.rowCount ?? 0) > 0;
  } catch (err: any) {
    console.warn('[CloudSQL] checkCloudSqlSuperUser error:', err.message);
    return false;
  }
}

export async function fetchCloudSqlSystemSettings(): Promise<SystemSettings> {
  const defaultSettings: SystemSettings = {
    id: 'default',
    theme: 'dark',
    primaryColor: '#2563eb',
    secondaryColor: '#8b5cf6',
    allowRegistration: true
  };

  const p = getPool();
  if (!p) return defaultSettings;

  try {
    await ensureSystemSettingsSchema();
    const res = await p.query('SELECT * FROM "public"."system_setting" WHERE id = $1 LIMIT 1', ['default']);
    if (res.rows.length === 0) {
      return defaultSettings;
    }
    const row = res.rows[0];
    return {
      id: row.id,
      theme: row.theme === 'light' ? 'light' : 'dark',
      primaryColor: row.primary_color || '#2563eb',
      secondaryColor: row.secondary_color || '#8b5cf6',
      allowRegistration: row.allow_registration !== false,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
      updatedBy: row.updated_by || undefined
    };
  } catch (err: any) {
    console.warn('[CloudSQL] fetchCloudSqlSystemSettings error:', err.message);
    return defaultSettings;
  }
}

export async function persistCloudSqlSystemSettings(
  settings: Partial<SystemSettings>,
  userIdentifier: { id?: string; email?: string }
): Promise<SystemSettings> {
  const p = getPool();
  if (!p) {
    throw new Error('Banco de dados PostgreSQL não conectado.');
  }

  // 1. Validação ESTRITA no banco de dados (não no frontend)
  const isSuperUser = await checkCloudSqlSuperUser(userIdentifier.id, userIdentifier.email);
  if (!isSuperUser) {
    throw new Error('Acesso negado: apenas superusuários configurados diretamente no banco de dados podem alterar configurações do sistema.');
  }

  // 2. Persistir configurações
  const theme = settings.theme === 'light' ? 'light' : 'dark';
  const primaryColor = settings.primaryColor || '#2563eb';
  const secondaryColor = settings.secondaryColor || '#8b5cf6';
  const allowRegistration = settings.allowRegistration !== false;
  const updatedBy = userIdentifier.email || userIdentifier.id || 'super-user';

  const res = await p.query(
    `INSERT INTO "public"."system_setting" 
       (id, theme, primary_color, secondary_color, allow_registration, updated_at, updated_by)
     VALUES ('default', $1, $2, $3, $4, NOW(), $5)
     ON CONFLICT (id) DO UPDATE SET
       theme = EXCLUDED.theme,
       primary_color = EXCLUDED.primary_color,
       secondary_color = EXCLUDED.secondary_color,
       allow_registration = EXCLUDED.allow_registration,
       updated_at = NOW(),
       updated_by = EXCLUDED.updated_by
     RETURNING *`,
    [theme, primaryColor, secondaryColor, allowRegistration, updatedBy]
  );

  const row = res.rows[0];
  return {
    id: row.id,
    theme: row.theme === 'light' ? 'light' : 'dark',
    primaryColor: row.primary_color,
    secondaryColor: row.secondary_color,
    allowRegistration: row.allow_registration,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
    updatedBy: row.updated_by
  };
}

export async function syncUserToCloudSql(user: { id: string; name: string; email: string; avatarUrl?: string }, requestingUserId?: string): Promise<{ isSuperUser: boolean }> {
  if (requestingUserId && user.id !== requestingUserId) {
    const isSuper = await checkCloudSqlSuperUser(requestingUserId);
    if (!isSuper) {
      throw new Error('Acesso negado: você só pode alterar seus próprios dados de usuário.');
    }
  }

  const p = getPool();
  if (!p) return { isSuperUser: false };
  try {
    await ensureSystemSettingsSchema();
    const res = await p.query(
      `INSERT INTO "public"."user" (id, name, email, avatar_url, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (id) DO UPDATE SET 
         name = EXCLUDED.name, 
         email = EXCLUDED.email, 
         avatar_url = COALESCE(EXCLUDED.avatar_url, "user".avatar_url),
         updated_at = NOW()
       RETURNING is_super_user`,
      [user.id, user.name || 'Usuário', user.email, user.avatarUrl || null]
    );

    return { isSuperUser: Boolean(res.rows[0]?.is_super_user) };
  } catch (err: any) {
    console.warn('[CloudSQL] syncUserToCloudSql error:', err.message);
    throw err;
  }
}

// ==========================================================
// USER API TOKEN & EXTERNAL REST API
// ==========================================================

const inMemoryTokens = new Map<string, { id: string; name: string; email: string; isSuperUser: boolean }>();

function hashApiToken(token: string): string {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
}

export async function ensureApiTokenSchema(): Promise<void> {
  const p = getPool();
  if (!p) return;
  try {
    await p.query(`
      ALTER TABLE "public"."user" 
      ADD COLUMN IF NOT EXISTS api_token TEXT UNIQUE;
      ALTER TABLE "public"."user" 
      ADD COLUMN IF NOT EXISTS api_token_hash TEXT UNIQUE;
    `);
  } catch (err: any) {
    console.warn('[CloudSQL] ensureApiTokenSchema warning:', err.message);
  }
}

export async function getUserByApiToken(token: string): Promise<{ id: string; name: string; email: string; isSuperUser: boolean } | null> {
  if (!token || typeof token !== 'string') return null;
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  // Tokens de demonstração/teste: SÓ funcionam sem banco real (desenvolvimento local e testes).
  // Com o banco configurado (produção) eles são ignorados: o código-fonte é público e qualquer um os conheceria.
  if (!getPool() && (cleanToken === 'gp_live_demo_token_123' || cleanToken.startsWith('gp_test_'))) {
    return {
      id: 'demo-user-123',
      name: 'Victor Reghini',
      email: 'contato@victorreghini.com.br',
      isSuperUser: true
    };
  }

  const tokenHash = hashApiToken(cleanToken);

  if (inMemoryTokens.has(tokenHash)) {
    return inMemoryTokens.get(tokenHash)!;
  }
  if (inMemoryTokens.has(cleanToken)) {
    return inMemoryTokens.get(cleanToken)!;
  }

  const p = getPool();
  if (!p) return null;

  try {
    await ensureApiTokenSchema();
    const res = await p.query(
      `SELECT id, name, email, is_super_user FROM "public"."user" WHERE api_token_hash = $1 OR api_token = $2 LIMIT 1`,
      [tokenHash, cleanToken]
    );
    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    const userObj = {
      id: row.id,
      name: row.name || 'Usuário',
      email: row.email || '',
      isSuperUser: Boolean(row.is_super_user)
    };
    inMemoryTokens.set(tokenHash, userObj);
    return userObj;
  } catch (err: any) {
    console.warn('[CloudSQL] getUserByApiToken error:', err.message);
    return inMemoryTokens.get(tokenHash) || inMemoryTokens.get(cleanToken) || null;
  }
}

export async function getUserApiToken(userId: string): Promise<string | null> {
  if (!userId) return null;

  for (const [tok, u] of inMemoryTokens.entries()) {
    if (u.id === userId && tok.startsWith('gp_live_')) return tok;
  }

  const p = getPool();
  if (!p) return null;

  try {
    await ensureApiTokenSchema();
    const res = await p.query(
      `SELECT api_token FROM "public"."user" WHERE id = $1 LIMIT 1`,
      [userId]
    );
    const dbToken = res.rows[0]?.api_token || null;
    if (dbToken) {
      inMemoryTokens.set(dbToken, {
        id: userId,
        name: 'Usuário',
        email: `${userId}@example.com`,
        isSuperUser: false
      });
    }
    return dbToken;
  } catch (err: any) {
    console.warn('[CloudSQL] getUserApiToken error:', err.message);
    for (const [tok, u] of inMemoryTokens.entries()) {
      if (u.id === userId && tok.startsWith('gp_live_')) return tok;
    }
    return null;
  }
}

export async function generateUserApiToken(userId: string, requestingUserId?: string): Promise<string> {
  if (requestingUserId && userId !== requestingUserId) {
    const isSuper = await checkCloudSqlSuperUser(requestingUserId);
    if (!isSuper) {
      throw new Error('Acesso negado: você só pode gerar token para o seu próprio usuário.');
    }
  }

  const token = 'gp_live_' + crypto.randomBytes(24).toString('hex');
  const tokenHash = hashApiToken(token);
  const userObj = {
    id: userId,
    name: 'Victor Reghini',
    email: `${userId}@example.com`,
    isSuperUser: true
  };
  inMemoryTokens.set(tokenHash, userObj);
  inMemoryTokens.set(token, userObj);

  const p = getPool();
  if (!p) return token;

  try {
    await ensureApiTokenSchema();
    await p.query(
      `INSERT INTO "public"."user" (id, name, email, api_token_hash, updated_at)
       VALUES ($1, 'Usuário', $1 || '@example.com', $2, NOW())
       ON CONFLICT (id) DO UPDATE SET 
         api_token_hash = EXCLUDED.api_token_hash,
         api_token = NULL,
         updated_at = NOW()`,
      [userId, tokenHash]
    );
    return token;
  } catch (err: any) {
    console.warn('[CloudSQL] generateUserApiToken error:', err.message);
    return token;
  }
}

export async function revokeUserApiToken(userId: string, requestingUserId?: string): Promise<void> {
  if (requestingUserId && userId !== requestingUserId) {
    const isSuper = await checkCloudSqlSuperUser(requestingUserId);
    if (!isSuper) {
      throw new Error('Acesso negado: você só pode revogar token para o seu próprio usuário.');
    }
  }

  for (const [tok, u] of inMemoryTokens.entries()) {
    if (u.id === userId) inMemoryTokens.delete(tok);
  }

  const p = getPool();
  if (!p) return;

  try {
    await ensureApiTokenSchema();
    await p.query(
      `UPDATE "public"."user" SET api_token = NULL, api_token_hash = NULL, updated_at = NOW() WHERE id = $1`,
      [userId]
    );
  } catch (err: any) {
    console.warn('[CloudSQL] revokeUserApiToken error:', err.message);
  }
}

export async function fetchCloudSqlTaskById(taskId: string): Promise<Task | null> {
  const p = getPool();
  if (!p) return inMemoryTasks.get(taskId) || null;
  try {
    const res = await p.query('SELECT * FROM "public"."task" WHERE id = $1 LIMIT 1', [taskId]);
    if (res.rows.length === 0) return inMemoryTasks.get(taskId) || null;
    return mapTaskRow(res.rows[0]);
  } catch (err) {
    console.warn('[CloudSQL] fetchCloudSqlTaskById error:', err);
    return inMemoryTasks.get(taskId) || null;
  }
}


/**
 * Dos projetos informados, quais o usuário enxerga por completo (dono, membro de qualquer papel ou super usuário).
 * Usado para decidir quem recebe os textos sensíveis. Sem banco configurado (desenvolvimento local), qualquer
 * usuário autenticado enxerga tudo — mesma regra de validateProjectPermission.
 */
export async function fetchViewableProjectIds(
  projectIds: string[],
  userId: string
): Promise<{ all?: boolean; ids: Set<string> }> {
  if (projectIds.length === 0) return { ids: new Set() };
  const p = getPool();
  if (!p) return { all: true, ids: new Set() };
  if (await checkCloudSqlSuperUser(userId)) return { all: true, ids: new Set() };
  const res = await p.query(
    `SELECT pr.id FROM "public"."project" pr
      WHERE pr.id = ANY($1::text[])
        AND (pr.owner_id = $2 OR EXISTS (
          SELECT 1 FROM "public"."project_member" m WHERE m.project_id = pr.id AND m.user_id = $2
        ))`,
    [projectIds, userId]
  );
  return { ids: new Set(res.rows.map((r: { id: string }) => r.id)) };
}

export interface PublicProfileData {
  user: { id: string; name: string; avatarUrl: string | null; memberSince: string | null };
  projects: Project[];
  ideas: Idea[];
}

/** Dados de um perfil público: o usuário (sem e-mail) e apenas o que ele marcou como PÚBLICO. null = banco fora do ar. */
export async function fetchPublicProfile(userId: string): Promise<PublicProfileData | 'not_found' | null> {
  const p = getPool();
  if (!p) return null;
  try {
    const u = await p.query('SELECT id, name, avatar_url, created_at FROM "public"."user" WHERE id = $1', [userId]);
    if (u.rows.length === 0) return 'not_found';
    const [projects, ideas] = await Promise.all([
      p.query(`SELECT * FROM "public"."project" WHERE owner_id = $1 AND visibility = 'PUBLIC' AND status <> 'ARQUIVADO' ORDER BY updated_at DESC NULLS LAST`, [userId]),
      p.query(`SELECT * FROM "public"."idea" WHERE owner_id = $1 AND visibility = 'PUBLIC' ORDER BY updated_at DESC NULLS LAST`, [userId])
    ]);
    const row = u.rows[0];
    return {
      user: { id: row.id, name: row.name, avatarUrl: row.avatar_url || null, memberSince: row.created_at ? new Date(row.created_at).toISOString() : null },
      projects: projects.rows.map(mapProjectRow),
      ideas: ideas.rows.map(mapIdeaRow)
    };
  } catch (err) {
    console.warn('[CloudSQL] fetchPublicProfile error:', err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Credenciais de integrações (Stripe, Hostinger, Netlify...). O segredo fica CIFRADO (secretBox);
// nenhuma função aqui devolve o segredo para fora do servidor sem passar por decryptSecret.
// ---------------------------------------------------------------------------

export interface IntegrationCredentialRow {
  provider: string;
  secretEnc: string;
  label: string | null;
  hint: string | null;
  connectedAt: string;
  lastSyncAt: string | null;
  lastError: string | null;
}

let integrationSchemaEnsured = false;
async function ensureIntegrationSchema(p: any): Promise<void> {
  if (integrationSchemaEnsured) return;
  await p.query(`
    CREATE TABLE IF NOT EXISTS "public"."integration_credential" (
      owner_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      secret_enc TEXT NOT NULL,
      label TEXT,
      hint TEXT,
      connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_sync_at TIMESTAMPTZ,
      last_error TEXT,
      PRIMARY KEY (owner_id, provider)
    )
  `);
  integrationSchemaEnsured = true;
}

const mapCredentialRow = (r: any): IntegrationCredentialRow => ({
  provider: r.provider,
  secretEnc: r.secret_enc,
  label: r.label,
  hint: r.hint,
  connectedAt: new Date(r.connected_at).toISOString(),
  lastSyncAt: r.last_sync_at ? new Date(r.last_sync_at).toISOString() : null,
  lastError: r.last_error
});

export async function listIntegrationCredentials(ownerId: string): Promise<IntegrationCredentialRow[] | null> {
  const p = getPool();
  if (!p) return null;
  await ensureIntegrationSchema(p);
  const res = await p.query('SELECT * FROM "public"."integration_credential" WHERE owner_id = $1 ORDER BY provider', [ownerId]);
  return res.rows.map(mapCredentialRow);
}

export async function saveIntegrationCredential(ownerId: string, provider: string, secretEnc: string, label: string | null, hint: string | null): Promise<void> {
  const p = getPool();
  if (!p) throw new Error('Banco de dados indisponível.');
  await ensureIntegrationSchema(p);
  await p.query(
    `INSERT INTO "public"."integration_credential" (owner_id, provider, secret_enc, label, hint, connected_at, last_sync_at, last_error)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW(), NULL)
     ON CONFLICT (owner_id, provider) DO UPDATE SET
       secret_enc = EXCLUDED.secret_enc, label = EXCLUDED.label, hint = EXCLUDED.hint,
       connected_at = NOW(), last_sync_at = NOW(), last_error = NULL`,
    [ownerId, provider, secretEnc, label, hint]
  );
}

export async function deleteIntegrationCredential(ownerId: string, provider: string): Promise<void> {
  const p = getPool();
  if (!p) throw new Error('Banco de dados indisponível.');
  await ensureIntegrationSchema(p);
  await p.query('DELETE FROM "public"."integration_credential" WHERE owner_id = $1 AND provider = $2', [ownerId, provider]);
}

export async function recordIntegrationResult(ownerId: string, provider: string, error: string | null): Promise<void> {
  const p = getPool();
  if (!p) return;
  await ensureIntegrationSchema(p);
  await p.query(
    `UPDATE "public"."integration_credential"
       SET last_error = $3, last_sync_at = CASE WHEN $3::text IS NULL THEN NOW() ELSE last_sync_at END
     WHERE owner_id = $1 AND provider = $2`,
    [ownerId, provider, error]
  );
}

// ---------------------------------------------------------------------------
// Registro manual de custos e receitas (ferramentas sem API). Sempre filtrado pelo dono.
// ---------------------------------------------------------------------------

export interface LedgerRow {
  id: string;
  kind: 'cost' | 'revenue';
  name: string;
  tool: string;
  amount: number;
  currency: string;
  recurrence: 'monthly' | 'yearly' | 'once';
  startDate: string;
  endDate: string | null;
  projectId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

let ledgerSchemaEnsured = false;
async function ensureLedgerSchema(p: any): Promise<void> {
  if (ledgerSchemaEnsured) return;
  await p.query(`
    CREATE TABLE IF NOT EXISTS "public"."ledger_entry" (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('cost', 'revenue')),
      name TEXT NOT NULL,
      tool TEXT NOT NULL DEFAULT '',
      amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
      currency TEXT NOT NULL DEFAULT 'BRL',
      recurrence TEXT NOT NULL CHECK (recurrence IN ('monthly', 'yearly', 'once')),
      start_date DATE NOT NULL,
      end_date DATE,
      project_id TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await p.query(`CREATE INDEX IF NOT EXISTS ledger_entry_owner_idx ON "public"."ledger_entry" (owner_id)`);
  ledgerSchemaEnsured = true;
}

const dayOf = (v: any): string => (v instanceof Date ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}` : String(v).slice(0, 10));

const mapLedgerRow = (r: any): LedgerRow => ({
  id: r.id, kind: r.kind, name: r.name, tool: r.tool, amount: Number(r.amount), currency: r.currency, recurrence: r.recurrence,
  startDate: dayOf(r.start_date), endDate: r.end_date ? dayOf(r.end_date) : null, projectId: r.project_id, notes: r.notes,
  createdAt: new Date(r.created_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString()
});

/** null = sem banco configurado. */
export async function listLedgerEntries(ownerId: string): Promise<LedgerRow[] | null> {
  const p = getPool();
  if (!p) return null;
  await ensureLedgerSchema(p);
  const res = await p.query('SELECT * FROM "public"."ledger_entry" WHERE owner_id = $1 ORDER BY start_date DESC, created_at DESC', [ownerId]);
  return res.rows.map(mapLedgerRow);
}

export type LedgerWrite = Omit<LedgerRow, 'id' | 'createdAt' | 'updatedAt'>;

export async function createLedgerEntry(ownerId: string, id: string, v: LedgerWrite): Promise<LedgerRow> {
  const p = getPool();
  if (!p) throw new Error('Banco de dados indisponível.');
  await ensureLedgerSchema(p);
  const res = await p.query(
    `INSERT INTO "public"."ledger_entry" (id, owner_id, kind, name, tool, amount, currency, recurrence, start_date, end_date, project_id, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [id, ownerId, v.kind, v.name, v.tool, v.amount, v.currency, v.recurrence, v.startDate, v.endDate, v.projectId, v.notes]
  );
  return mapLedgerRow(res.rows[0]);
}

/** Só altera se o lançamento for do dono; devolve null se não existir/não for dele. */
export async function updateLedgerEntry(ownerId: string, id: string, v: LedgerWrite): Promise<LedgerRow | null> {
  const p = getPool();
  if (!p) throw new Error('Banco de dados indisponível.');
  await ensureLedgerSchema(p);
  const res = await p.query(
    `UPDATE "public"."ledger_entry"
        SET kind=$3, name=$4, tool=$5, amount=$6, currency=$7, recurrence=$8, start_date=$9, end_date=$10, project_id=$11, notes=$12, updated_at=NOW()
      WHERE id=$1 AND owner_id=$2 RETURNING *`,
    [id, ownerId, v.kind, v.name, v.tool, v.amount, v.currency, v.recurrence, v.startDate, v.endDate, v.projectId, v.notes]
  );
  return res.rows[0] ? mapLedgerRow(res.rows[0]) : null;
}

export async function deleteLedgerEntry(ownerId: string, id: string): Promise<boolean> {
  const p = getPool();
  if (!p) throw new Error('Banco de dados indisponível.');
  await ensureLedgerSchema(p);
  const res = await p.query('DELETE FROM "public"."ledger_entry" WHERE id = $1 AND owner_id = $2', [id, ownerId]);
  return (res.rowCount ?? 0) > 0;
}
