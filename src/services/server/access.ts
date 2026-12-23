import type { Project } from '../../types';
import {
  getUserByApiToken,
  fetchViewableProjectIds,
  checkCloudSqlSuperUser,
  fetchCloudSqlProjects,
  validateProjectPermission,
  validateTaskPermission,
  validateIdeaPermission
} from './cloudSqlDb';
import { verifyFirebaseIdTokenClaims } from './sensitiveAccess';

/**
 * Quem está chamando a API, de forma VERIFICADA.
 *
 * - `firebase`: ID token do Firebase (cabeçalho X-Firebase-Token), assinatura conferida no servidor.
 * - `api-token`: token de API do usuário (Authorization: Bearer … / X-Api-Token).
 *
 * O cabeçalho X-User-Id e campos como `userId`/`requestingUserId` na query ou no corpo NÃO identificam
 * ninguém: são ignorados. O uid de um usuário aparece em dados públicos, então não é um segredo.
 */
export interface Requester {
  id: string;
  name?: string;
  /** Só preenchido quando o e-mail é verificado: e-mail não verificado pode ser digitado por qualquer um no cadastro. */
  email?: string;
  /** E-mail como veio no token (pode não estar verificado). Serve para exibição, nunca para conceder poder. */
  claimedEmail?: string;
  avatarUrl?: string;
  via: 'firebase' | 'api-token';
}

type Headers = Record<string, any>;

export function getHeader(headers: Headers, key: string): string | undefined {
  const lower = key.toLowerCase();
  for (const k of Object.keys(headers || {})) {
    if (k.toLowerCase() === lower) {
      const val = headers[k];
      return Array.isArray(val) ? val[0] : val;
    }
  }
  return undefined;
}

export function extractApiToken(headers: Headers): string | undefined {
  const authHeader = getHeader(headers, 'authorization');
  if (authHeader) {
    const parts = authHeader.split(' ');
    return parts.length === 2 && parts[0].toLowerCase() === 'bearer' ? parts[1].trim() : authHeader.trim();
  }
  return getHeader(headers, 'x-api-token')?.trim();
}

export async function resolveRequester(headers: Headers): Promise<Requester | null> {
  const idToken = getHeader(headers, 'x-firebase-token');
  if (idToken) {
    const claims = await verifyFirebaseIdTokenClaims(idToken);
    if (claims) return { id: claims.uid, name: claims.name, email: claims.emailVerified ? claims.email : undefined, claimedEmail: claims.email, avatarUrl: claims.picture, via: 'firebase' };
  }
  const apiToken = extractApiToken(headers);
  if (apiToken && !apiToken.includes('.')) {
    const user = await getUserByApiToken(apiToken).catch(() => null);
    if (user) return { id: user.id, name: user.name, via: 'api-token' };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Acesso a projetos
// ---------------------------------------------------------------------------

/**
 * none:   não pode nem saber que existe (projeto PRIVADO de outra pessoa)
 * public: visão de visitante (projeto PUBLIC ou SHARED, que a própria interface abre por link)
 * full:   dono, membro ou super usuário
 */
export type ProjectAccess = 'none' | 'public' | 'full';

export async function getProjectAccess(
  project: Pick<Project, 'id' | 'visibility'>,
  requester: Requester | null,
  deps: { viewable?: typeof fetchViewableProjectIds } = {}
): Promise<ProjectAccess> {
  if (requester) {
    try {
      const v = await (deps.viewable ?? fetchViewableProjectIds)([project.id], requester.id);
      if (v.all || v.ids.has(project.id)) return 'full';
    } catch {
      // falha ao consultar: cai na regra de visitante (fail closed)
    }
  }
  return project.visibility === 'PRIVATE' ? 'none' : 'public';
}

/** O que um visitante pode ver de um projeto: sem membros (e-mails), sem ficha técnica interna e sem links privados. */
export function toPublicProject<T extends Partial<Project>>(project: T): Omit<T, 'members' | 'techProfile'> {
  const { members: _members, techProfile: _techProfile, ...rest } = project as any;
  return { ...rest, links: (project.links || []).filter((l: any) => !l.isPrivate) };
}

/** Sugestões e bugs são públicos, mas o e-mail de quem enviou só o time do projeto enxerga. */
export function stripAuthorPII<T extends { authorEmail?: string | null }>(items: T[]): T[] {
  return items.map(i => ({ ...i, authorEmail: null }));
}

export { checkCloudSqlSuperUser };

// ---------------------------------------------------------------------------
// Filtros de leitura e de importação em lote
// ---------------------------------------------------------------------------

/** Mapa projeto → nível de acesso do solicitante, para todos os projetos do banco. */
export async function buildAccessMap(
  projects: Pick<Project, 'id' | 'visibility'>[],
  requester: Requester | null,
  deps: { viewable?: typeof fetchViewableProjectIds } = {}
): Promise<Map<string, ProjectAccess>> {
  const map = new Map<string, ProjectAccess>();
  let viewable: { all?: boolean; ids: Set<string> } = { ids: new Set() };
  if (requester && projects.length > 0) {
    try {
      viewable = await (deps.viewable ?? fetchViewableProjectIds)(projects.map(p => p.id), requester.id);
    } catch {
      viewable = { ids: new Set() };
    }
  }
  for (const p of projects) {
    if (viewable.all || viewable.ids.has(p.id)) map.set(p.id, 'full');
    else map.set(p.id, p.visibility === 'PRIVATE' ? 'none' : 'public');
  }
  return map;
}

/** Mantém só os itens de projetos que o solicitante pode ver. Projeto desconhecido = fora (fail closed). */
export function filterByAccess<T extends { projectId?: string | null }>(
  items: T[],
  access: Map<string, ProjectAccess>,
  transform?: (item: T, level: ProjectAccess) => T
): T[] {
  const out: T[] = [];
  for (const it of items) {
    const level = it.projectId ? access.get(it.projectId) : undefined;
    if (!level || level === 'none') continue;
    out.push(transform ? transform(it, level) : it);
  }
  return out;
}

/**
 * Importação em lote (sync-all): fica só o que o solicitante tem direito de gravar.
 * Projeto novo precisa ser dele; o resto precisa de permissão no projeto (ou ser dono da ideia).
 */
export async function filterSyncPayload<T extends {
  projects?: any[]; columns?: any[]; tasks?: any[]; ideas?: any[]; documents?: any[]; suggestions?: any[]; bugs?: any[];
}>(data: T, userId: string): Promise<{ data: T; dropped: number }> {
  if (await checkCloudSqlSuperUser(userId)) return { data, dropped: 0 };

  const existing = new Set(((await fetchCloudSqlProjects()) || []).map(p => p.id));
  const writable = new Map<string, boolean>();
  let dropped = 0;

  const projectOk = async (id?: string): Promise<boolean> => {
    if (!id) return false;
    if (writable.has(id)) return writable.get(id)!;
    const ok = existing.has(id) ? (await validateProjectPermission(id, userId)).allowed : false;
    writable.set(id, ok);
    return ok;
  };

  const keep = async <I,>(items: I[] | undefined, test: (i: I) => Promise<boolean>): Promise<I[] | undefined> => {
    if (!items) return items;
    const out: I[] = [];
    for (const it of items) {
      if (await test(it)) out.push(it); else dropped++;
    }
    return out;
  };

  const projects = await keep(data.projects, async (pr: any) => {
    if (existing.has(pr.id)) return projectOk(pr.id);
    if (pr.ownerId === userId) { writable.set(pr.id, true); return true; }
    return false;
  });
  const columns = await keep(data.columns, (c: any) => projectOk(c.projectId));
  const documents = await keep(data.documents, (d: any) => projectOk(d.projectId));
  const suggestions = await keep(data.suggestions, (x: any) => projectOk(x.projectId));
  const bugs = await keep(data.bugs, (x: any) => projectOk(x.projectId));
  const tasks = await keep(data.tasks, async (t: any) => (await projectOk(t.projectId)) && (await validateTaskPermission(t, userId)).allowed);
  const ideas = await keep(data.ideas, async (i: any) => i.ownerId === userId && (await validateIdeaPermission(i, userId)).allowed);

  return { data: { ...data, projects, columns, documents, suggestions, bugs, tasks, ideas }, dropped };
}
