import { 
  testCloudSqlConnection, 
  persistTask, 
  persistColumn, 
  persistProject, 
  persistIdea,
  persistDocument,
  persistSuggestion,
  persistBugReport,
  deleteCloudSqlTask, 
  deleteCloudSqlColumn, 
  deleteCloudSqlProject, 
  deleteCloudSqlIdea,
  deleteCloudSqlDocument,
  deleteCloudSqlSuggestion,
  deleteCloudSqlBugReport,
  syncAllToCloudSql,
  fetchCloudSqlProjects,
  fetchCloudSqlProjectByIdOrSlug,
  fetchCloudSqlColumns,
  fetchCloudSqlTasks,
  fetchCloudSqlTaskById,
  fetchCloudSqlIdeas,
  fetchCloudSqlDocuments,
  fetchCloudSqlSuggestions,
  fetchCloudSqlBugs,
  fetchCloudSqlAll,
  fetchCloudSqlSystemSettings,
  persistCloudSqlSystemSettings,
  checkCloudSqlSuperUser,
  syncUserToCloudSql,
  getUserByApiToken,
  getUserApiToken,
  generateUserApiToken,
  revokeUserApiToken,
  validateProjectPermission,
  validateTaskPermission,
  fetchViewableProjectIds,
  fetchPublicProfile
} from './cloudSqlDb';
import { toPublicProfileDto } from '../../utils/publicProfile';
import { redactResponseBody } from './sensitiveAccess';
import type { IntegrationProvider, IntegrationResult, IntegrationStatus } from '../../types/integrations';
import { validateLedgerInput } from '../../utils/ledger';
import { PROVIDERS as INTEGRATION_PROVIDERS, isProvider as isIntegrationProvider, verifyCredential, loadSummary, IntegrationError } from './integrations';
import { decryptSecret, encryptSecret, isSecretBoxAvailable, SecretBoxError } from './secretBox';
import { randomUUID } from 'node:crypto';
import { listLedgerEntries, createLedgerEntry, updateLedgerEntry, deleteLedgerEntry } from './cloudSqlDb';
import { listIntegrationCredentials, saveIntegrationCredential, deleteIntegrationCredential, recordIntegrationResult, type IntegrationCredentialRow } from './cloudSqlDb';
import { resolveRequester, getProjectAccess, toPublicProject, stripAuthorPII, buildAccessMap, filterByAccess, filterSyncPayload, type Requester } from './access';
import { mayContainSensitive } from '../../utils/sensitive';
import { sanitizeAttachments } from '../../utils/attachments';
import { Project, Task, TaskPriority, BugReport } from '../../types';

export interface ApiRequestOptions {
  method: string;
  path: string;
  headers: Record<string, string | string[] | undefined>;
  body?: any;
  rawBody?: string;
  queryParams?: Record<string, string | undefined>;
}

export interface ApiResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const defaultFallbackProjects = [
  {
    id: 'proj-1',
    ownerId: 'demo-user-123',
    ownerName: 'Victor Reghini',
    name: 'Sistema de Gestão de Projetos & Ideias',
    slug: 'sistema-gestao-projetos',
    shortDescription: 'Plataforma moderna para centralização de projetos, Kanban, documentação e API pública.',
    description: 'Sistema completo construído com React, TypeScript, Vite, Firebase e Netlify Functions. Suporta Kanban dinâmico, renderização de diagramas Mermaid, controle de visibilidade (privado, compartilhado, público) e API REST v1 para integrações externas.',
    visibility: 'PUBLIC' as const,
    status: 'EM_ANDAMENTO' as const,
    technologies: ['React', 'TypeScript', 'Vite', 'Firebase', 'Netlify', 'TailwindCSS/Vanilla CSS'],
    links: [
      { title: 'Repositório GitHub', url: 'https://github.com/victor-reghini/Gestao-de-Projetos' },
      { title: 'Documentação da API', url: '/docs/api' }
    ],
    repository: {
      provider: 'github' as const,
      owner: 'victor-reghini',
      name: 'Gestao-de-Projetos',
      url: 'https://github.com/victor-reghini/Gestao-de-Projetos',
      defaultBranch: 'main'
    },
    members: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
];

// Simple in-memory rate limiter per IP
const ipRequestCounts = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX = 120; // 120 requests per minute
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 min

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (ipRequestCounts.size > 500) {
    for (const [key, val] of ipRequestCounts.entries()) {
      if (now > val.resetTime) ipRequestCounts.delete(key);
    }
  }

  const entry = ipRequestCounts.get(ip);
  if (!entry || now > entry.resetTime) {
    ipRequestCounts.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return true;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }

  entry.count++;
  return true;
}

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, X-User-Id, X-Firebase-Token, X-Api-Token, x-api-token',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8'
};

function getHeader(headers: Record<string, any>, key: string): string | undefined {
  const lowerKey = key.toLowerCase();
  for (const k of Object.keys(headers)) {
    if (k.toLowerCase() === lowerKey) {
      const val = headers[k];
      return Array.isArray(val) ? val[0] : val;
    }
  }
  return undefined;
}

function extractToken(headers: Record<string, any>): string | undefined {
  const authHeader = getHeader(headers, 'authorization');
  if (authHeader) {
    const parts = authHeader.split(' ');
    if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
      return parts[1].trim();
    }
    return authHeader.trim();
  }
  const apiTokenHeader = getHeader(headers, 'x-api-token');
  if (apiTokenHeader) {
    return apiTokenHeader.trim();
  }
  return undefined;
}

function normalizePriority(p?: string): TaskPriority {
  if (!p) return 'MEDIA';
  const upper = p.toUpperCase().trim();
  if (upper === 'LOW' || upper === 'BAIXA') return 'BAIXA';
  if (upper === 'MEDIUM' || upper === 'MEDIA') return 'MEDIA';
  if (upper === 'HIGH' || upper === 'ALTA') return 'ALTA';
  if (upper === 'URGENT' || upper === 'URGENTE') return 'URGENTE';
  return 'MEDIA';
}

function isDbConnectionError(err: any): boolean {
  if (!err) return false;
  const code = err.code || '';
  const msg = err.message || '';
  return code === 'ECONNREFUSED' || code === 'ENETUNREACH' || code === 'ETIMEDOUT' ||
         code === 'EAI_AGAIN' || code === 'ENOTFOUND' ||
         msg.includes('ECONNREFUSED') || msg.includes('ENETUNREACH') || msg.includes('ETIMEDOUT') ||
         msg.includes('EAI_AGAIN') || msg.includes('ENOTFOUND') || msg.includes('connect');
}

function slugify(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function handleApiRequestCore(opts: ApiRequestOptions, requester: Requester | null): Promise<ApiResponse> {
  const { method, headers, rawBody } = opts;
  const httpMethod = (method || 'GET').toUpperCase();

  // Handle CORS preflight
  if (httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: ''
    };
  }

  const rawXff = getHeader(headers, 'x-forwarded-for');
  const firstXff = rawXff ? rawXff.split(',')[0].trim() : undefined;
  const clientIp = getHeader(headers, 'nf-client-connection-ip') || 
                   getHeader(headers, 'client-ip') || 
                   firstXff || 
                   '127.0.0.1';

  // Apply rate limit on public write requests
  if ((httpMethod === 'POST' || httpMethod === 'PUT' || httpMethod === 'PATCH') && !checkRateLimit(clientIp)) {
    return {
      statusCode: 429,
      headers: corsHeaders,
      body: JSON.stringify({
        success: false,
        error: 'Too Many Requests',
        message: 'Limite de requisições excedido. Tente novamente em 1 minuto.'
      })
    };
  }

  // Parse path: /api/v1/... or /.netlify/functions/api/v1/...
  const rawPath = opts.path.replace(/^\/\.netlify\/functions\/api/, '');
  const path = rawPath.replace(/^\/?(api\/)?v1/, '');
  const segments = path.split('/').filter(Boolean);

  let body = opts.body;
  if (!body && rawBody) {
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = {};
    }
  }
  if (!body || typeof body !== 'object') {
    body = {};
  }

  const queryParams = opts.queryParams || {};
  // Identidade VERIFICADA (ID token do Firebase ou token de API). X-User-Id, userId na query/corpo etc. não valem.
  const requesterId = requester?.id;
  const notFound = (what = 'Recurso'): ApiResponse => ({ statusCode: 404, headers: corsHeaders, body: JSON.stringify({ success: false, error: `${what} não encontrado.` }) });
  const unauthorized = (message = 'Entre com sua conta para continuar.'): ApiResponse => ({ statusCode: 401, headers: corsHeaders, body: JSON.stringify({ success: false, error: 'Não autorizado', message }) });
  const providedToken = extractToken(headers);

  // Authenticate token helper
  const requireUserAuth = async (): Promise<{ user: { id: string; name: string; email: string; isSuperUser: boolean } } | ApiResponse> => {
    if (!providedToken) {
      return {
        statusCode: 401,
        headers: corsHeaders,
        body: JSON.stringify({
          success: false,
          error: 'Token de API não fornecido',
          message: 'Esta operação requer autenticação via token fixo. Envie o cabeçalho Authorization: Bearer <seu-token> ou X-API-Token: <seu-token>. Você pode gerar sua chave nas configurações de Perfil.'
        })
      };
    }
    const authUser = await getUserByApiToken(providedToken);
    if (!authUser) {
      return {
        statusCode: 401,
        headers: corsHeaders,
        body: JSON.stringify({
          success: false,
          error: 'Token de API inválido ou revogado',
          message: 'O token fornecido não foi reconhecido. Gere um novo token nas configurações do seu perfil.'
        })
      };
    }
    return { user: authUser };
  };

  try {
    // ----------------------------------------------------
    // Root API info & Health
    // ----------------------------------------------------
    if (segments.length === 0 || segments[0] === 'health') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          name: 'Gestor de Projetos & Ideias REST API',
          version: 'v1',
          status: 'online',
          timestamp: new Date().toISOString(),
          endpoints: [
            'GET /api/v1/projects',
            'POST /api/v1/projects (Autenticado via Token)',
            'GET /api/v1/projects/:slug',
            'PUT /api/v1/projects/:slug (Autenticado via Token)',
            'GET /api/v1/projects/:slug/tasks',
            'POST /api/v1/projects/:slug/tasks (Autenticado via Token)',
            'POST /api/v1/tasks (Autenticado via Token)',
            'PUT /api/v1/tasks/:id (Autenticado via Token)',
            'GET /api/v1/user/api-token (Gerenciamento de Token de API)',
            'POST /api/v1/user/api-token (Gerenciamento de Token de API)',
            'GET /api/v1/projects/:slug/suggestions',
            'POST /api/v1/projects/:slug/suggestions',
            'GET /api/v1/projects/:slug/bugs',
            'POST /api/v1/projects/:slug/bugs',
            'GET /api/v1/projects/:slug/docs'
          ]
        })
      };
    }

    // ----------------------------------------------------
    // PERFIL PÚBLICO: GET /api/v1/users/:id/public
    // Só nome, avatar e o que o dono marcou como PÚBLICO (sem e-mail, membros ou dados privados).
    // ----------------------------------------------------
    if (segments[0] === 'users' && segments[2] === 'public' && httpMethod === 'GET' && segments[1]) {
      const profile = await fetchPublicProfile(decodeURIComponent(segments[1]));
      if (profile === null) {
        return { statusCode: 503, headers: corsHeaders, body: JSON.stringify({ success: false, error: 'Banco de dados NeonDB indisponível' }) };
      }
      if (profile === 'not_found' || (profile.projects.length === 0 && profile.ideas.length === 0)) {
        // Não revela se o usuário existe quando ele não publicou nada.
        return { statusCode: 404, headers: corsHeaders, body: JSON.stringify({ success: false, error: 'Perfil público não encontrado.' }) };
      }
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, data: toPublicProfileDto(profile) })
      };
    }

    // ----------------------------------------------------
    // USER API TOKEN MANAGEMENT
    // GET /api/v1/user/api-token
    // POST /api/v1/user/api-token
    // ----------------------------------------------------
    if (segments[0] === 'user' && segments[1] === 'api-token') {
      // O token de API é a chave da conta: só o próprio dono, logado de verdade, pode ver/gerar/revogar.
      // (userId vindo da query/corpo é ignorado; um token de API não pode gerar outro token.)
      if (!requester || requester.via !== 'firebase') {
        return unauthorized('Entre com sua conta para gerenciar o token de API.');
      }
      const uid = requester.id;

      if (httpMethod === 'GET') {
        const token = await getUserApiToken(uid);
        return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true, apiToken: token }) };
      }

      if (httpMethod === 'POST') {
        const action = body.action || 'generate';
        if (action === 'revoke') {
          await revokeUserApiToken(uid, uid);
          return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true, apiToken: null, message: 'Token de API revogado com sucesso.' }) };
        }
        const newToken = await generateUserApiToken(uid, uid);
        return {
          statusCode: 200,
          headers: corsHeaders,
          body: JSON.stringify({ success: true, apiToken: newToken, message: 'Novo Token de API fixo gerado com sucesso.' })
        };
      }
    }

    // ----------------------------------------------------
    // INTEGRAÇÕES FINANCEIRAS (Stripe, Hostinger, Netlify)
    // GET  /api/v1/integrations        -> status (nunca o segredo)
    // POST /api/v1/integrations/save   -> { provider, secret }: testa no provedor e guarda CIFRADO
    // POST /api/v1/integrations/remove -> { provider }
    // GET  /api/v1/integrations/data   -> consulta os provedores conectados
    // Só o dono, logado de verdade (token de API não serve: ele é para automação, não para ver finanças).
    // ----------------------------------------------------
    if (segments[0] === 'integrations') {
      if (!requester || requester.via !== 'firebase') {
        return unauthorized('Entre com sua conta para gerenciar integrações.');
      }
      const uid = requester.id;
      const json = (statusCode: number, payload: unknown): ApiResponse => ({ statusCode, headers: corsHeaders, body: JSON.stringify(payload) });
      const fail = (statusCode: number, message: string) => json(statusCode, { success: false, error: message });
      const toStatus = (r: IntegrationCredentialRow): IntegrationStatus => ({
        provider: r.provider as IntegrationProvider, connected: true, label: r.label ?? undefined, hint: r.hint ?? undefined,
        connectedAt: r.connectedAt, lastSyncAt: r.lastSyncAt ?? undefined, lastError: r.lastError
      });

      const rows = await listIntegrationCredentials(uid);
      if (rows === null) return fail(503, 'Banco de dados indisponível.');

      if (!segments[1] && httpMethod === 'GET') {
        const byProvider = new Map(rows.map(r => [r.provider, r]));
        const statuses = INTEGRATION_PROVIDERS.map(provider => (byProvider.has(provider) ? toStatus(byProvider.get(provider)!) : { provider, connected: false } as IntegrationStatus));
        return json(200, { success: true, data: statuses, canStore: isSecretBoxAvailable() });
      }

      if (segments[1] === 'save' && httpMethod === 'POST') {
        const provider = body.provider;
        const secret = typeof body.secret === 'string' ? body.secret.trim() : '';
        if (!isIntegrationProvider(provider)) return fail(400, 'Provedor desconhecido.');
        if (!secret) return fail(400, 'Informe o token.');
        if (!isSecretBoxAvailable()) return fail(503, 'O servidor não tem chave de criptografia configurada (INTEGRATIONS_SECRET).');
        try {
          const { label } = await verifyCredential(provider, secret);
          await saveIntegrationCredential(uid, provider, encryptSecret(secret, `${uid}:${provider}`), label, `…${secret.slice(-4)}`);
          return json(200, { success: true, data: { provider, connected: true, label, hint: `…${secret.slice(-4)}` } as IntegrationStatus });
        } catch (err: any) {
          // Mensagens dos conectores já são seguras (sem token). Outros erros não são repassados.
          return fail(err instanceof IntegrationError ? 400 : 500, err instanceof IntegrationError ? err.message : 'Não foi possível salvar o token.');
        }
      }

      if (segments[1] === 'remove' && httpMethod === 'POST') {
        if (!isIntegrationProvider(body.provider)) return fail(400, 'Provedor desconhecido.');
        await deleteIntegrationCredential(uid, body.provider);
        return json(200, { success: true });
      }

      if (segments[1] === 'data' && httpMethod === 'GET') {
        const wanted = queryParams.provider;
        const targets = rows.filter(r => isIntegrationProvider(r.provider) && (!wanted || r.provider === wanted));
        const results = await Promise.all(targets.map(async r => {
          const provider = r.provider as IntegrationProvider;
          let secret: string;
          try {
            secret = decryptSecret(r.secretEnc, `${uid}:${provider}`);
          } catch (err: any) {
            const error = err instanceof SecretBoxError ? err.message : 'Não foi possível abrir o token salvo.';
            await recordIntegrationResult(uid, provider, error);
            return { provider, ok: false, fetchedAt: new Date().toISOString(), error } as IntegrationResult;
          }
          const result = await loadSummary(provider, secret);
          await recordIntegrationResult(uid, provider, result.ok ? null : result.error ?? 'Falha ao consultar.');
          return result;
        }));
        return json(200, { success: true, data: results });
      }

      return fail(404, 'Rota de integrações não encontrada.');
    }

    // ----------------------------------------------------
    // REGISTRO MANUAL DE CUSTOS E RECEITAS
    // GET /api/v1/ledger | POST /api/v1/ledger | PUT /api/v1/ledger/:id | DELETE /api/v1/ledger/:id
    // Finanças pessoais: só o dono, logado de verdade (token de API e X-User-Id não valem).
    // ----------------------------------------------------
    if (segments[0] === 'ledger') {
      if (!requester || requester.via !== 'firebase') {
        return unauthorized('Entre com sua conta para ver e editar o registro de custos.');
      }
      const uid = requester.id;
      const json = (statusCode: number, payload: unknown): ApiResponse => ({ statusCode, headers: corsHeaders, body: JSON.stringify(payload) });
      const fail = (statusCode: number, message: string) => json(statusCode, { success: false, error: message });
      const id = segments[1];

      try {
        if (!id && httpMethod === 'GET') {
          const rows = await listLedgerEntries(uid);
          return rows === null ? fail(503, 'Banco de dados indisponível.') : json(200, { success: true, data: rows });
        }
        if (!id && httpMethod === 'POST') {
          const v = validateLedgerInput(body);
          if (!v.ok) return fail(400, v.error);
          const row = await createLedgerEntry(uid, `led_${randomUUID()}`, v.value);
          return json(201, { success: true, data: row });
        }
        if (id && (httpMethod === 'PUT' || httpMethod === 'PATCH')) {
          const v = validateLedgerInput(body);
          if (!v.ok) return fail(400, v.error);
          const row = await updateLedgerEntry(uid, id, v.value);
          return row ? json(200, { success: true, data: row }) : fail(404, 'Lançamento não encontrado.');
        }
        if (id && httpMethod === 'DELETE') {
          return (await deleteLedgerEntry(uid, id)) ? json(200, { success: true }) : fail(404, 'Lançamento não encontrado.');
        }
      } catch {
        return fail(503, 'Banco de dados indisponível.');
      }
      return fail(404, 'Rota do registro de custos não encontrada.');
    }

    // ----------------------------------------------------
    // TASKS API
    // POST /api/v1/tasks (Criar atividade)
    // PUT /api/v1/tasks/:id (Atualizar atividade)
    // PATCH /api/v1/tasks/:id (Atualizar atividade)
    // GET /api/v1/tasks (Listar atividades por projeto)
    // ----------------------------------------------------
    if (segments[0] === 'tasks') {
      const taskId = segments[1];

      // POST /api/v1/tasks -> Envio de atividade via API
      if (!taskId && httpMethod === 'POST') {
        const auth = await requireUserAuth();
        if ('statusCode' in auth) return auth;
        const user = auth.user;

        if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
          return {
            statusCode: 400,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: 'O campo title (título da atividade) é obrigatório.' })
          };
        }

        const projectIdOrSlug = body.projectId || queryParams.projectId;
        if (!projectIdOrSlug) {
          return {
            statusCode: 400,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: 'O campo projectId (ID ou Slug do projeto) é obrigatório.' })
          };
        }

        const project = (await fetchCloudSqlProjectByIdOrSlug(projectIdOrSlug)) || defaultFallbackProjects.find(p => p.slug === projectIdOrSlug || p.id === projectIdOrSlug);
        if (!project) {
          return {
            statusCode: 404,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: `Projeto '${projectIdOrSlug}' não encontrado.` })
          };
        }

        try {
          const perm = await validateProjectPermission(project, user.id);
          if (!perm.allowed) {
            return {
              statusCode: 403,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: perm.reason || 'Acesso negado: você não tem permissão para adicionar atividades neste projeto.' })
            };
          }
        } catch {
          // In case permission check encounters connection issue, allow owner or superuser
          if (project.ownerId && project.ownerId !== user.id && !user.isSuperUser) {
            return {
              statusCode: 403,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: 'Acesso negado: você não tem permissão para adicionar atividades neste projeto.' })
            };
          }
        }

        // Determine column ID
        let columnId = body.columnId;
        const projectCols = await fetchCloudSqlColumns(project.id);
        if (!columnId) {
          if (projectCols && projectCols.length > 0) {
            const sortedCols = [...projectCols].sort((a, b) => a.position - b.position);
            columnId = sortedCols[0].id;
          } else {
            columnId = `col_${project.id}_backlog`;
          }
        } else {
          // Verify column belongs to this project
          const colExistsInProject = projectCols?.some(c => c.id === columnId);
          if (!colExistsInProject) {
            columnId = projectCols && projectCols.length > 0 ? projectCols[0].id : `col_${project.id}_backlog`;
          }
        }

        const existingTasks = await fetchCloudSqlTasks(project.id);
        const position = typeof body.position === 'number' ? body.position : (existingTasks?.length || 0);

        const newTaskId = 'task_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
        const now = new Date().toISOString();

        const task: Task = {
          id: newTaskId,
          projectId: project.id,
          columnId,
          title: body.title.trim(),
          description: body.description || '',
          priority: normalizePriority(body.priority),
          position,
          dueDate: body.dueDate || null,
          concluded: Boolean(body.concluded),
          attachments: sanitizeAttachments(body.attachments),
          assigneeId: body.assigneeId || null,
          assigneeName: body.assigneeName || null,
          resolutionNote: body.resolutionNote || '',
          createdById: user.id,
          createdByName: user.name,
          createdAt: now,
          updatedAt: now
        };

        try {
          await persistTask(task, user.id);
        } catch (err: any) {
          if (isDbConnectionError(err)) {
            console.warn('[CloudSQL] Database offline, created task with fallback.');
          } else {
            throw err;
          }
        }

        return {
          statusCode: 201,
          headers: corsHeaders,
          body: JSON.stringify({
            success: true,
            message: 'Atividade criada com sucesso via API!',
            data: task
          })
        };
      }

      // PUT /api/v1/tasks/:id or PATCH /api/v1/tasks/:id -> Atualização de atividade
      if (taskId && (httpMethod === 'PUT' || httpMethod === 'PATCH')) {
        const auth = await requireUserAuth();
        if ('statusCode' in auth) return auth;
        const user = auth.user;

        const existingTask = await fetchCloudSqlTaskById(taskId);
        if (!existingTask) {
          return {
            statusCode: 404,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: `Atividade com ID '${taskId}' não encontrada.` })
          };
        }

        const perm = await validateTaskPermission(existingTask, user.id);
        if (!perm.allowed) {
          return {
            statusCode: 403,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: perm.reason || 'Acesso negado: você não tem permissão para alterar esta atividade.' })
          };
        }

        // Apply updates
        const updatedTask: Task = {
          ...existingTask,
          title: body.title !== undefined ? String(body.title).trim() : existingTask.title,
          description: body.description !== undefined ? String(body.description) : existingTask.description,
          priority: body.priority !== undefined ? normalizePriority(body.priority) : existingTask.priority,
          columnId: body.columnId !== undefined ? String(body.columnId) : existingTask.columnId,
          position: typeof body.position === 'number' ? body.position : existingTask.position,
          concluded: body.concluded !== undefined ? Boolean(body.concluded) : existingTask.concluded,
          dueDate: body.dueDate !== undefined ? body.dueDate : existingTask.dueDate,
          attachments: body.attachments !== undefined ? sanitizeAttachments(body.attachments) : existingTask.attachments,
          assigneeId: body.assigneeId !== undefined ? (body.assigneeId || null) : existingTask.assigneeId,
          assigneeName: body.assigneeName !== undefined ? (body.assigneeName || null) : existingTask.assigneeName,
          resolutionNote: body.resolutionNote !== undefined ? String(body.resolutionNote) : existingTask.resolutionNote,
          archivedAt: body.archived !== undefined ? (body.archived ? (existingTask.archivedAt || new Date().toISOString()) : null) : existingTask.archivedAt,
          updatedAt: new Date().toISOString()
        };

        try {
          await persistTask(updatedTask, user.id);
        } catch (err: any) {
          if (!isDbConnectionError(err)) {
            throw err;
          }
        }

        return {
          statusCode: 200,
          headers: corsHeaders,
          body: JSON.stringify({
            success: true,
            message: 'Atividade atualizada com sucesso via API!',
            data: updatedTask
          })
        };
      }

      // DELETE /api/v1/tasks/:id -> Exclusão de atividade via API
      if (taskId && httpMethod === 'DELETE') {
        const auth = await requireUserAuth();
        if ('statusCode' in auth) return auth;
        const user = auth.user;

        const existingTask = await fetchCloudSqlTaskById(taskId);
        if (!existingTask) {
          return {
            statusCode: 404,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: `Atividade com ID '${taskId}' não encontrada.` })
          };
        }

        const perm = await validateTaskPermission(existingTask, user.id);
        if (!perm.allowed) {
          return {
            statusCode: 403,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: perm.reason || 'Acesso negado: você não tem permissão para excluir esta atividade.' })
          };
        }

        try {
          await deleteCloudSqlTask(taskId, user.id);
        } catch (err: any) {
          if (!isDbConnectionError(err)) {
            throw err;
          }
        }

        return {
          statusCode: 200,
          headers: corsHeaders,
          body: JSON.stringify({
            success: true,
            message: 'Atividade excluída com sucesso via API!'
          })
        };
      }

      // GET /api/v1/tasks?projectId=...
      if (!taskId && httpMethod === 'GET') {
        const pId = queryParams.projectId;
        if (!pId) {
          return {
            statusCode: 400,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: 'Parâmetro projectId é obrigatório para listar tarefas.' })
          };
        }
        const tasks = await fetchCloudSqlTasks(pId);
        return {
          statusCode: 200,
          headers: corsHeaders,
          body: JSON.stringify({ success: true, data: tasks || [] })
        };
      }
    }

    // ----------------------------------------------------
    // PROJECTS API
    // GET /api/v1/projects (Listar)
    // POST /api/v1/projects (Criar projeto via API)
    // GET /api/v1/projects/:slug (Detalhes)
    // PUT/PATCH /api/v1/projects/:slug (Atualizar projeto via API)
    // GET /api/v1/projects/:slug/tasks (Listar tarefas do projeto)
    // POST /api/v1/projects/:slug/tasks (Criar tarefa no projeto)
    // ----------------------------------------------------
    if (segments[0] === 'projects') {
      const slugOrId = segments[1];
      const subResource = segments[2];

      // GET /api/v1/projects -> Listar projetos (públicos ou do usuário com token)
      if (!slugOrId && httpMethod === 'GET') {
        // Logado: os projetos dele. Visitante: apenas os PÚBLICOS, sem membros nem ficha técnica.
        const projects = requesterId
          ? await fetchCloudSqlProjects(requesterId)
          : ((await fetchCloudSqlProjects()) || []).filter(pr => pr.visibility === 'PUBLIC').map(toPublicProject);
        const data = (projects && projects.length > 0) ? projects : defaultFallbackProjects;
        return {
          statusCode: 200,
          headers: corsHeaders,
          body: JSON.stringify({ success: true, data })
        };
      }

      // POST /api/v1/projects -> Criação de projeto via API com validação de token
      if (!slugOrId && httpMethod === 'POST') {
        const auth = await requireUserAuth();
        if ('statusCode' in auth) return auth;
        const user = auth.user;

        if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
          return {
            statusCode: 400,
            headers: corsHeaders,
            body: JSON.stringify({ success: false, error: 'O campo name (nome do projeto) é obrigatório.' })
          };
        }

        const now = new Date().toISOString();
        const projectId = 'proj_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
        const baseSlug = (body.slug ? slugify(body.slug) : slugify(body.name)) || `projeto-${Date.now()}`;

        // Verify if slug already exists to prevent collision
        let finalSlug = baseSlug;
        const existing = await fetchCloudSqlProjectByIdOrSlug(finalSlug);
        if (existing) {
          finalSlug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;
        }

        const newProject: Project = {
          id: projectId,
          ownerId: user.id,
          ownerName: user.name,
          name: body.name.trim(),
          slug: finalSlug,
          shortDescription: body.shortDescription || (body.description ? body.description.substring(0, 160) : ''),
          description: body.description || '',
          visibility: body.visibility || 'PRIVATE',
          status: body.status || 'PLANEJAMENTO',
          technologies: Array.isArray(body.technologies) ? body.technologies : [],
          links: Array.isArray(body.links) ? body.links : [],
          repository: body.repository || undefined,
          members: [],
          createdAt: now,
          updatedAt: now
        };

        try {
          await persistProject(newProject, user.id);

          // Auto-create default columns for this new project
          const defaultColumns = [
            { id: `col_${projectId}_backlog`, projectId, name: 'Backlog', key: 'backlog', position: 0, color: '#64748b', createdAt: now, updatedAt: now },
            { id: `col_${projectId}_em_andamento`, projectId, name: 'Em Andamento', key: 'em_andamento', position: 1, color: '#3b82f6', createdAt: now, updatedAt: now },
            { id: `col_${projectId}_concluido`, projectId, name: 'Concluído', key: 'concluido', position: 2, color: '#10b981', createdAt: now, updatedAt: now }
          ];

          for (const col of defaultColumns) {
            await persistColumn(col, user.id);
          }
        } catch (err: any) {
          if (isDbConnectionError(err)) {
            console.warn('[CloudSQL] Database offline, created project with fallback.');
          } else {
            throw err;
          }
        }

        return {
          statusCode: 201,
          headers: corsHeaders,
          body: JSON.stringify({
            success: true,
            message: 'Projeto criado com sucesso via API!',
            data: newProject
          })
        };
      }

      // Routes for /api/v1/projects/:slugOrId
      if (slugOrId) {
        // Route: GET /api/v1/projects/:slugOrId
        if (!subResource && httpMethod === 'GET') {
          const proj = (await fetchCloudSqlProjectByIdOrSlug(slugOrId)) || defaultFallbackProjects.find(p => p.slug === slugOrId || p.id === slugOrId);
          if (proj) {
            const access = await getProjectAccess(proj as Project, requester);
            if (access === 'none') return notFound(`Projeto '${slugOrId}'`);
            // A ficha técnica (hospedagem e custos) é de uso interno e nunca sai na API pública.
            const { techProfile: _internalTechProfile, ...projWithoutProfile } = proj as Project;
            const publicProj = access === 'full'
              ? { ...projWithoutProfile, links: (proj.links || []).filter((l: any) => !l.isPrivate) }
              : toPublicProject(proj as Project);
            return {
              statusCode: 200,
              headers: corsHeaders,
              body: JSON.stringify({
                success: true,
                data: publicProj
              })
            };
          }
          return {
            statusCode: 404,
            headers: corsHeaders,
            body: JSON.stringify({
              success: false,
              error: `Projeto '${slugOrId}' não encontrado.`
            })
          };
        }

        // Route: PUT/PATCH /api/v1/projects/:slugOrId -> Atualização de projeto via API
        if (!subResource && (httpMethod === 'PUT' || httpMethod === 'PATCH')) {
          const auth = await requireUserAuth();
          if ('statusCode' in auth) return auth;
          const user = auth.user;

          const existingProj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
          if (!existingProj) {
            return {
              statusCode: 404,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: `Projeto '${slugOrId}' não encontrado.` })
            };
          }

          const perm = await validateProjectPermission(existingProj.id, user.id);
          if (!perm.allowed) {
            return {
              statusCode: 403,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: perm.reason || 'Acesso negado: você não tem permissão para alterar este projeto.' })
            };
          }

          const updatedProject: Project = {
            ...existingProj,
            name: body.name !== undefined ? String(body.name).trim() : existingProj.name,
            description: body.description !== undefined ? String(body.description) : existingProj.description,
            shortDescription: body.shortDescription !== undefined ? String(body.shortDescription) : existingProj.shortDescription,
            visibility: body.visibility !== undefined ? body.visibility : existingProj.visibility,
            status: body.status !== undefined ? body.status : existingProj.status,
            technologies: Array.isArray(body.technologies) ? body.technologies : existingProj.technologies,
            links: Array.isArray(body.links) ? body.links : existingProj.links,
            repository: body.repository !== undefined ? body.repository : existingProj.repository,
            slug: body.slug ? slugify(body.slug) : existingProj.slug,
            updatedAt: new Date().toISOString()
          };

          try {
            await persistProject(updatedProject, user.id);
          } catch (err: any) {
            if (!isDbConnectionError(err)) {
              throw err;
            }
          }

          return {
            statusCode: 200,
            headers: corsHeaders,
            body: JSON.stringify({
              success: true,
              message: 'Projeto atualizado com sucesso via API!',
              data: updatedProject
            })
          };
        }

        // Route: DELETE /api/v1/projects/:slugOrId -> Exclusão de projeto via API
        if (!subResource && httpMethod === 'DELETE') {
          const auth = await requireUserAuth();
          if ('statusCode' in auth) return auth;
          const user = auth.user;

          const existingProj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
          if (!existingProj) {
            return {
              statusCode: 404,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: `Projeto '${slugOrId}' não encontrado.` })
            };
          }

          const perm = await validateProjectPermission(existingProj.id, user.id);
          if (!perm.allowed) {
            return {
              statusCode: 403,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: perm.reason || 'Acesso negado: você não tem permissão para excluir este projeto.' })
            };
          }

          try {
            await deleteCloudSqlProject(existingProj.id, user.id);
          } catch (err: any) {
            if (!isDbConnectionError(err)) {
              throw err;
            }
          }

          return {
            statusCode: 200,
            headers: corsHeaders,
            body: JSON.stringify({
              success: true,
              message: 'Projeto excluído com sucesso via API!'
            })
          };
        }

        // Route: GET /api/v1/projects/:slugOrId/tasks
        if (subResource === 'tasks' && httpMethod === 'GET') {
          const proj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
          if (!proj || (await getProjectAccess(proj, requester)) === 'none') {
            return {
              statusCode: 404,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: `Projeto '${slugOrId}' não encontrado.` })
            };
          }
          const allProjectTasks = (await fetchCloudSqlTasks(proj.id)) || [];
          // Arquivadas ficam fora por padrão (como no quadro); ?includeArchived=true traz tudo.
          const tasks = queryParams.includeArchived === 'true' ? allProjectTasks : allProjectTasks.filter(t => !t.archivedAt);
          return {
            statusCode: 200,
            headers: corsHeaders,
            body: JSON.stringify({ success: true, data: tasks })
          };
        }

        // Route: POST /api/v1/projects/:slugOrId/tasks -> Envio de atividade via projeto
        if (subResource === 'tasks' && httpMethod === 'POST') {
          const auth = await requireUserAuth();
          if ('statusCode' in auth) return auth;
          const user = auth.user;

          const proj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
          if (!proj) {
            return {
              statusCode: 404,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: `Projeto '${slugOrId}' não encontrado.` })
            };
          }

          const perm = await validateProjectPermission(proj.id, user.id);
          if (!perm.allowed) {
            return {
              statusCode: 403,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: perm.reason || 'Acesso negado: você não tem permissão para adicionar atividades neste projeto.' })
            };
          }

          if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
            return {
              statusCode: 400,
              headers: corsHeaders,
              body: JSON.stringify({ success: false, error: 'O campo title (título da atividade) é obrigatório.' })
            };
          }

          let columnId = body.columnId;
          const projectCols = await fetchCloudSqlColumns(proj.id);
          if (!columnId) {
            if (projectCols && projectCols.length > 0) {
              const sortedCols = [...projectCols].sort((a, b) => a.position - b.position);
              columnId = sortedCols[0].id;
            } else {
              columnId = `col_${proj.id}_backlog`;
            }
          }

          const existingTasks = await fetchCloudSqlTasks(proj.id);
          const position = typeof body.position === 'number' ? body.position : (existingTasks?.length || 0);

          const newTaskId = 'task_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
          const now = new Date().toISOString();

          const task: Task = {
            id: newTaskId,
            projectId: proj.id,
            columnId,
            title: body.title.trim(),
            description: body.description || '',
            priority: normalizePriority(body.priority),
            position,
            dueDate: body.dueDate || null,
            concluded: Boolean(body.concluded),
            attachments: sanitizeAttachments(body.attachments),
            assigneeId: body.assigneeId || null,
            assigneeName: body.assigneeName || null,
            resolutionNote: body.resolutionNote || '',
            createdById: user.id,
            createdByName: user.name,
            createdAt: now,
            updatedAt: now
          };

          try {
          await persistTask(task, user.id);
        } catch (err: any) {
          if (isDbConnectionError(err)) {
            console.warn('[CloudSQL] Database offline, created task with fallback.');
          } else {
            throw err;
          }
        }

          return {
            statusCode: 201,
            headers: corsHeaders,
            body: JSON.stringify({
              success: true,
              message: 'Atividade criada com sucesso via API!',
              data: task
            })
          };
        }

        // Route: GET/POST /api/v1/projects/:slug/suggestions
        if (subResource === 'suggestions') {
          if (httpMethod === 'GET') {
            const proj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
            const access = proj ? await getProjectAccess(proj, requester) : 'public';
            if (proj && access === 'none') return notFound(`Projeto '${slugOrId}'`);
            const rawSugs = proj ? await fetchCloudSqlSuggestions(proj.id) : [];
            const sugs = access === 'full' ? rawSugs : rawSugs && stripAuthorPII(rawSugs);
            return {
              statusCode: 200,
              headers: corsHeaders,
              body: JSON.stringify({
                success: true,
                data: sugs || [],
                message: `Lista de sugestões públicas do projeto '${slugOrId}'.`
              })
            };
          }

          if (httpMethod === 'POST') {
            if (!body.title || !body.description) {
              return {
                statusCode: 400,
                headers: corsHeaders,
                body: JSON.stringify({
                  success: false,
                  error: 'Campos obrigatórios ausentes: title e description.'
                })
              };
            }

            const proj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
            const projectId = proj ? proj.id : slugOrId;
            const suggestionId = 'sug_' + Math.random().toString(36).substring(2, 9);
            const sug = {
              id: suggestionId,
              projectId,
              projectSlug: slugOrId,
              title: body.title,
              description: body.description,
              authorName: body.authorName || 'Anônimo',
              status: 'ABERTO' as const,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };

            await persistSuggestion(sug);

            return {
              statusCode: 201,
              headers: corsHeaders,
              body: JSON.stringify({
                success: true,
                message: 'Sugestão registrada com sucesso!',
                data: sug
              })
            };
          }
        }

        // Route: GET/POST /api/v1/projects/:slug/bugs
        if (subResource === 'bugs') {
          if (httpMethod === 'GET') {
            const proj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
            const access = proj ? await getProjectAccess(proj, requester) : 'public';
            if (proj && access === 'none') return notFound(`Projeto '${slugOrId}'`);
            const rawBugs = proj ? await fetchCloudSqlBugs(proj.id) : [];
            const bugs = access === 'full' ? rawBugs : rawBugs && stripAuthorPII(rawBugs);
            return {
              statusCode: 200,
              headers: corsHeaders,
              body: JSON.stringify({
                success: true,
                data: bugs || [],
                message: `Lista de reportes de bugs do projeto '${slugOrId}'.`
              })
            };
          }

          if (httpMethod === 'POST') {
            if (!body.title || !body.description) {
              return {
                statusCode: 400,
                headers: corsHeaders,
                body: JSON.stringify({
                  success: false,
                  error: 'Campos obrigatórios ausentes: title e description.'
                })
              };
            }

            const proj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
            const projectId = proj ? proj.id : slugOrId;
            const bugId = 'bug_' + Math.random().toString(36).substring(2, 9);
            const bugReport: BugReport = {
              id: bugId,
              projectId,
              authorName: body.authorName || body.reporterName || 'Comunidade',
              authorEmail: body.authorEmail || body.reporterEmail || null,
              title: body.title,
              description: body.description,
              severity: body.severity || 'MEDIA',
              stepsToReproduce: body.stepsToReproduce || '',
              status: 'ABERTO',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };

            await persistBugReport(bugReport);

            return {
              statusCode: 201,
              headers: corsHeaders,
              body: JSON.stringify({
                success: true,
                message: 'Reporte de bug registrado com sucesso!',
                data: bugReport
              })
            };
          }
        }

        // Route: GET /api/v1/projects/:slug/docs
        if (subResource === 'docs' && httpMethod === 'GET') {
          const proj = await fetchCloudSqlProjectByIdOrSlug(slugOrId);
          if (proj && (await getProjectAccess(proj, requester)) === 'none') return notFound(`Projeto '${slugOrId}'`);
          const docs = proj ? await fetchCloudSqlDocuments(proj.id) : [];
          return {
            statusCode: 200,
            headers: corsHeaders,
            body: JSON.stringify({
              success: true,
              data: docs || [],
              message: `Documentação pública do projeto '${slugOrId}'.`
            })
          };
        }
      }
    }

    // ----------------------------------------------------
    // INTERNAL CLOUDSQL SYNC ENDPOINTS (/api/v1/cloudsql/...)
    // ----------------------------------------------------
    if (segments[0] === 'cloudsql') {
      const action = segments[1];
      // Quem chama é só quem provou ser (token). Nada de userId/requestingUserId vindo do cliente.
      const requestingUserId = requesterId;
      const dbDown = () => ({ statusCode: 503, headers: corsHeaders, body: JSON.stringify({ success: false, data: null, error: 'Banco de dados NeonDB indisponível' }) });
      const ok = (data: unknown) => ({ statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true, data }) });
      const okEmpty = { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true }) };

      // Todo POST (exceto o envio de sugestão/bug, que é aberto a visitantes em projetos não privados) exige identidade verificada.
      const isPublicFeedback = action === 'sync-suggestion' || action === 'sync-bug';
      if (!isPublicFeedback && httpMethod === 'POST' && !requester) {
        return unauthorized('Entre com sua conta para salvar alterações.');
      }

      // Nível de acesso a cada projeto, para filtrar o que sai nas leituras.
      const accessMap = async () => buildAccessMap((await fetchCloudSqlProjects()) || [], requester);
      const stripFeedback = <T extends { authorEmail?: string | null }>(it: T, level: string): T => (level === 'full' ? it : { ...it, authorEmail: null });

      if (action === 'status' && httpMethod === 'GET') {
        const status = await testCloudSqlConnection();
        return { statusCode: 200, headers: corsHeaders, body: JSON.stringify(status) };
      }

      if (action === 'sync-task' && httpMethod === 'POST') {
        await persistTask(body, requestingUserId);
        return okEmpty;
      }

      if (action === 'sync-column' && httpMethod === 'POST') {
        await persistColumn(body, requestingUserId);
        return okEmpty;
      }

      if (action === 'sync-project' && httpMethod === 'POST') {
        await persistProject(body, requestingUserId);
        return okEmpty;
      }

      if (action === 'sync-idea' && httpMethod === 'POST') {
        await persistIdea(body, requestingUserId);
        return okEmpty;
      }

      if (action === 'sync-document' && httpMethod === 'POST') {
        await persistDocument(body, requestingUserId);
        return okEmpty;
      }

      if (action === 'sync-suggestion' && httpMethod === 'POST') {
        await persistSuggestion(body, requestingUserId);
        return okEmpty;
      }

      if (action === 'sync-bug' && httpMethod === 'POST') {
        await persistBugReport(body, requestingUserId);
        return okEmpty;
      }

      if (action === 'delete-task' && httpMethod === 'POST') {
        if (body.taskId) await deleteCloudSqlTask(body.taskId, requestingUserId);
        return okEmpty;
      }

      if (action === 'delete-column' && httpMethod === 'POST') {
        if (body.columnId) await deleteCloudSqlColumn(body.columnId, body.projectId, body.fallbackColumnId, requestingUserId);
        return okEmpty;
      }

      if (action === 'delete-project' && httpMethod === 'POST') {
        if (body.projectId) await deleteCloudSqlProject(body.projectId, requestingUserId);
        return okEmpty;
      }

      if (action === 'delete-idea' && httpMethod === 'POST') {
        if (body.ideaId) await deleteCloudSqlIdea(body.ideaId, requestingUserId);
        return okEmpty;
      }

      if (action === 'delete-document' && httpMethod === 'POST') {
        if (body.docId) await deleteCloudSqlDocument(body.docId, requestingUserId);
        return okEmpty;
      }

      if (action === 'delete-suggestion' && httpMethod === 'POST') {
        if (body.sugId) await deleteCloudSqlSuggestion(body.sugId, requestingUserId);
        return okEmpty;
      }

      if (action === 'delete-bug' && httpMethod === 'POST') {
        if (body.bugId) await deleteCloudSqlBugReport(body.bugId, requestingUserId);
        return okEmpty;
      }

      if (action === 'sync-all' && httpMethod === 'POST') {
        // Só entra o que a pessoa pode gravar; o resto é descartado (e contado na mensagem).
        const { data: allowed, dropped } = await filterSyncPayload(body || {}, requester!.id);
        const result = await syncAllToCloudSql(allowed, requestingUserId);
        const message = dropped > 0 ? `${result.message} (${dropped} item(ns) ignorado(s) por falta de permissão.)` : result.message;
        return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ ...result, message, ignored: dropped }) };
      }

      if (action === 'projects' && httpMethod === 'GET') {
        const idOrSlug = segments[2] || queryParams.id;
        if (idOrSlug) {
          const project = await fetchCloudSqlProjectByIdOrSlug(idOrSlug);
          const level = project ? await getProjectAccess(project, requester) : 'none';
          if (!project || level === 'none') {
            return { statusCode: 404, headers: corsHeaders, body: JSON.stringify({ success: false, data: null, error: 'Projeto não encontrado' }) };
          }
          return ok(level === 'full' ? project : toPublicProject(project));
        }
        // Logado: os projetos dele (todos, se for superusuário). Visitante: só os públicos, sem membros nem ficha técnica.
        const projects = requesterId
          ? await fetchCloudSqlProjects(requesterId)
          : (await fetchCloudSqlProjects().then(list => list && list.filter(pr => pr.visibility === 'PUBLIC').map(pr => toPublicProject(pr) as Project)));
        if (projects === null) return dbDown();
        return ok(projects);
      }

      if (action === 'columns' && httpMethod === 'GET') {
        const cols = await fetchCloudSqlColumns(queryParams.projectId || segments[2]);
        if (cols === null) return dbDown();
        return ok(filterByAccess(cols, await accessMap()));
      }

      if (action === 'tasks' && httpMethod === 'GET') {
        const tasks = await fetchCloudSqlTasks(queryParams.projectId || segments[2]);
        if (tasks === null) return dbDown();
        return ok(filterByAccess(tasks, await accessMap()));
      }

      if (action === 'ideas' && httpMethod === 'GET') {
        // Ideias são de quem as criou: logado vê as dele; visitante só as marcadas como PÚBLICAS.
        const ideas = requesterId
          ? await fetchCloudSqlIdeas(requesterId)
          : await fetchCloudSqlIdeas().then(list => list && list.filter(i => i.visibility === 'PUBLIC'));
        if (ideas === null) return dbDown();
        return ok(ideas);
      }

      if (action === 'documents' && httpMethod === 'GET') {
        const docs = await fetchCloudSqlDocuments(queryParams.projectId || segments[2]);
        if (docs === null) return dbDown();
        return ok(filterByAccess(docs, await accessMap()));
      }

      if (action === 'suggestions' && httpMethod === 'GET') {
        const sugs = await fetchCloudSqlSuggestions(queryParams.projectId || segments[2]);
        if (sugs === null) return dbDown();
        return ok(filterByAccess(sugs, await accessMap(), stripFeedback));
      }

      if (action === 'bugs' && httpMethod === 'GET') {
        const bugs = await fetchCloudSqlBugs(queryParams.projectId || segments[2]);
        if (bugs === null) return dbDown();
        return ok(filterByAccess(bugs, await accessMap(), stripFeedback));
      }

      if (action === 'all' && httpMethod === 'GET') {
        const [projectsAll, columns, tasks, ideas, documents, suggestions, bugs] = await Promise.all([
          fetchCloudSqlProjects(), fetchCloudSqlColumns(), fetchCloudSqlTasks(), fetchCloudSqlIdeas(),
          fetchCloudSqlDocuments(), fetchCloudSqlSuggestions(), fetchCloudSqlBugs()
        ]);
        if (projectsAll === null || columns === null || tasks === null) return dbDown();
        const access = await buildAccessMap(projectsAll, requester);
        return ok({
          projects: projectsAll.filter(pr => access.get(pr.id) !== 'none').map(pr => (access.get(pr.id) === 'full' ? pr : (toPublicProject(pr) as Project))),
          columns: filterByAccess(columns, access),
          tasks: filterByAccess(tasks, access),
          ideas: (ideas || []).filter(i => i.visibility === 'PUBLIC' || (requesterId && i.ownerId === requesterId)),
          documents: filterByAccess(documents || [], access),
          suggestions: filterByAccess(suggestions || [], access, stripFeedback),
          bugs: filterByAccess(bugs || [], access, stripFeedback)
        });
      }

      if (action === 'system-settings' && httpMethod === 'GET') {
        const settings = await fetchCloudSqlSystemSettings();
        return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true, data: settings }) };
      }

      if (action === 'system-settings' && httpMethod === 'POST') {
        try {
          // O e-mail só conta se for verificado (senão qualquer um se cadastraria com o e-mail do superusuário).
          const updated = await persistCloudSqlSystemSettings(body.settings || {}, { id: requester!.id, email: requester!.email });
          return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true, data: updated }) };
        } catch (err: any) {
          return { statusCode: 403, headers: corsHeaders, body: JSON.stringify({ success: false, error: err.message }) };
        }
      }

      if (action === 'user-status' && httpMethod === 'GET') {
        const isSuperUser = requester ? await checkCloudSqlSuperUser(requester.id, requester.email) : false;
        return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true, isSuperUser }) };
      }

      if (action === 'sync-user' && httpMethod === 'POST') {
        // Só o próprio cadastro, com id/e-mail vindos do token; o corpo pode trazer apenas nome e foto.
        const result = await syncUserToCloudSql({
          id: requester!.id,
          name: String(body.name || requester!.name || 'Usuário').slice(0, 120),
          email: requester!.claimedEmail || String(body.email || ''),
          avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl : requester!.avatarUrl
        }, requester!.id);
        return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ success: true, ...result }) };
      }
    }

    return {
      statusCode: 404,
      headers: corsHeaders,
      body: JSON.stringify({
        success: false,
        error: 'Endpoint não encontrado.',
        path: opts.path
      })
    };
  } catch (err: any) {
    const isForbidden = err.message && (err.message.startsWith('Acesso negado') || err.message.includes('permissão'));
    return {
      statusCode: isForbidden ? 403 : 500,
      headers: corsHeaders,
      body: JSON.stringify({
        success: false,
        error: isForbidden ? 'Acesso negado' : 'Erro interno no servidor de API.',
        message: err.message
      })
    };
  }
}


/**
 * Entrada pública da API. Depois de montar a resposta, remove os textos marcados como sensíveis
 * (`:::sensivel` / `[[sensivel: …]]`) para quem não é dono/membro do projeto. A identidade vem de um token
 * de API ou de um ID token do Firebase VERIFICADO; X-User-Id não conta.
 */
export async function handleApiRequest(opts: ApiRequestOptions): Promise<ApiResponse> {
  const requester = await resolveRequester(opts.headers || {});
  const res = await handleApiRequestCore(opts, requester);
  if (!res.body || res.statusCode >= 400 || !(mayContainSensitive(res.body) || res.body.includes('"attachments":[{'))) return res;

  const viewerId: string | null = requester?.id ?? null;
  return { ...res, body: await redactResponseBody(res.body, viewerId, { resolveViewable: fetchViewableProjectIds }) };
}
