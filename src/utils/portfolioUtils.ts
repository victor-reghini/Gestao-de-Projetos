import {
  BugReport,
  CatalogEntry,
  InfraCategory,
  InfraItem,
  Project,
  ProjectColumn,
  ProjectStatus,
  Suggestion,
  Task,
  TaskPriority
} from '@/types';
import { isDoneColumn } from './columnUtils';

/** Utilitários puros da Central de Projetos e da Central de Atividades. */

/** Filtro por status do projeto: ATIVOS = todos, exceto arquivados (padrão); TODOS = sem filtro. */
export type ProjectStatusFilter = 'ATIVOS' | 'TODOS' | ProjectStatus;

export const matchesProjectStatus = (status: ProjectStatus, filter: ProjectStatusFilter): boolean =>
  filter === 'TODOS' ? true : filter === 'ATIVOS' ? status !== 'ARQUIVADO' : status === filter;

export const STATUS_META: Record<ProjectStatus, { label: string; chip: string; order: number }> = {
  EM_ANDAMENTO: { label: 'Em andamento', chip: 'bg-blue-500/20 text-blue-300 border-blue-500/30', order: 0 },
  PLANEJAMENTO: { label: 'Planejamento', chip: 'bg-violet-500/20 text-violet-300 border-violet-500/30', order: 1 },
  PAUSADO: { label: 'Pausado', chip: 'bg-amber-500/20 text-amber-300 border-amber-500/30', order: 2 },
  CONCLUIDO: { label: 'Concluído', chip: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', order: 3 },
  ARQUIVADO: { label: 'Arquivado', chip: 'bg-slate-500/20 text-slate-300 border-slate-500/30', order: 4 }
};

export const INFRA_CATEGORY_LABEL: Record<InfraCategory, string> = {
  HOSPEDAGEM: 'Hospedagem',
  BANCO_DE_DADOS: 'Banco de dados',
  AUTENTICACAO: 'Autenticação',
  ARMAZENAMENTO: 'Armazenamento',
  PAGAMENTOS: 'Pagamentos',
  IA_API: 'IA / APIs',
  DOMINIO: 'Domínio',
  CI_CD: 'CI/CD',
  MONITORAMENTO: 'Monitoramento',
  OUTRO: 'Outro'
};

export const PRIORITY_ORDER: Record<TaskPriority, number> = { URGENTE: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function daysBetween(fromIso: string | undefined | null, now: Date = new Date()): number | null {
  if (!fromIso) return null;
  const from = new Date(fromIso).getTime();
  if (Number.isNaN(from)) return null;
  // Dias de calendário (meia-noite a meia-noite): um commit de ontem à noite é "ontem", não "hoje".
  const startOfDayMs = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOfDayMs(now) - startOfDayMs(new Date(from))) / 86_400_000);
}

export function formatRelativeDays(fromIso: string | undefined | null, now: Date = new Date()): string {
  const days = daysBetween(fromIso, now);
  if (days === null) return 'sem registro';
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 30) return `há ${days} dias`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return months === 1 ? 'há 1 mês' : `há ${months} meses`;
  }
  const years = Math.floor(days / 365);
  return years === 1 ? 'há 1 ano' : `há ${years} anos`;
}

// ---------------------------------------------------------------------------
// Custos
// ---------------------------------------------------------------------------

export interface CostSummary {
  total: number;
  confirmed: number;
  estimated: number;
  /** Itens sem custo conhecido: o total real é maior ou igual ao exibido. */
  unknownCount: number;
}

export function summarizeCosts(items: InfraItem[] = []): CostSummary {
  const summary: CostSummary = { total: 0, confirmed: 0, estimated: 0, unknownCount: 0 };
  for (const item of items) {
    const value = Number.isFinite(item.monthlyCost) ? item.monthlyCost : 0;
    summary.total += value;
    if (item.confidence === 'CONFIRMADO') summary.confirmed += value;
    else if (item.confidence === 'ESTIMADO') summary.estimated += value;
    else summary.unknownCount += 1;
  }
  return summary;
}

export function summarizePortfolioCosts(projects: Project[]): CostSummary {
  return summarizeCosts(
    projects
      .filter(p => p.status !== 'ARQUIVADO')
      .flatMap(p => p.techProfile?.infra ?? [])
  );
}

export interface ServiceUsage {
  name: string;
  category: InfraCategory;
  projects: string[];
  cost: number;
}

/** Agrupa o mesmo serviço (ex.: Netlify) usado por vários projetos. */
export function groupInfraByService(projects: Project[]): ServiceUsage[] {
  const map = new Map<string, ServiceUsage>();
  for (const project of projects) {
    if (project.status === 'ARQUIVADO') continue;
    for (const item of project.techProfile?.infra ?? []) {
      if (item.category === 'DOMINIO') continue;
      const key = item.name.toLowerCase();
      const current = map.get(key) ?? { name: item.name, category: item.category, projects: [], cost: 0 };
      current.projects.push(project.name);
      current.cost += item.monthlyCost || 0;
      map.set(key, current);
    }
  }
  return [...map.values()].sort((a, b) => b.projects.length - a.projects.length || a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Resumo por projeto
// ---------------------------------------------------------------------------

export function isTaskDone(task: Task, doneColumnIds: Set<string>): boolean {
  return task.concluded ?? doneColumnIds.has(task.columnId);
}

/**
 * Atividade criada pela importação do catálogo e ainda não mexida pelo usuário. Ela não conta como
 * "alteração recente": senão toda importação faria os 46 projetos parecerem alterados hoje.
 */
export function isUntouchedImport(task: Pick<Task, 'description' | 'createdAt' | 'updatedAt'>): boolean {
  return /Validação de \d{2}\/\d{2}\/\d{4}: /.test(task.description || '') && task.createdAt === task.updatedAt;
}

export function isFeedbackOpen(item: Pick<Suggestion | BugReport, 'status'>): boolean {
  return item.status === 'ABERTO' || item.status === 'EM_ANALISE';
}

export interface ProjectRollup {
  project: Project;
  total: number;
  done: number;
  open: number;
  overdue: number;
  progress: number;
  openBugs: number;
  criticalBugs: number;
  openSuggestions: number;
  /** Último sinal de movimento: alteração no Gestor ou commit do catálogo. */
  lastChangeAt: string | undefined;
  lastChangeSource: 'GESTOR' | 'GITHUB' | undefined;
  pending: number;
}

export function rollupProject(
  project: Project,
  tasks: Task[],
  columns: ProjectColumn[],
  bugs: BugReport[],
  suggestions: Suggestion[],
  catalogEntry?: CatalogEntry,
  now: Date = new Date()
): ProjectRollup {
  const doneColumnIds = new Set(columns.filter(isDoneColumn).map(c => c.id));
  const own = tasks.filter(t => t.projectId === project.id);
  const done = own.filter(t => isTaskDone(t, doneColumnIds));
  const open = own.length - done.length;
  const today = startOfDay(now).getTime();
  const overdue = own.filter(t => !isTaskDone(t, doneColumnIds) && t.dueDate && new Date(t.dueDate).getTime() < today).length;

  const openBugsList = bugs.filter(b => b.projectId === project.id && isFeedbackOpen(b));
  const openSuggestions = suggestions.filter(s => s.projectId === project.id && isFeedbackOpen(s)).length;

  const candidates: Array<{ at: string; source: 'GESTOR' | 'GITHUB' }> = [];
  for (const t of own) if (!isUntouchedImport(t)) candidates.push({ at: t.updatedAt || t.createdAt, source: 'GESTOR' });
  if (catalogEntry?.activity.lastCommitAt) candidates.push({ at: catalogEntry.activity.lastCommitAt, source: 'GITHUB' });
  // updatedAt do projeto também muda ao importar/editar a ficha técnica; só vale quando não há outro sinal.
  if (candidates.length === 0 && project.updatedAt) candidates.push({ at: project.updatedAt, source: 'GESTOR' });
  const latest = candidates
    .filter(c => c.at && !Number.isNaN(new Date(c.at).getTime()))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0];

  return {
    project,
    total: own.length,
    done: done.length,
    open,
    overdue,
    progress: own.length > 0 ? Math.round((done.length / own.length) * 100) : 0,
    openBugs: openBugsList.length,
    criticalBugs: openBugsList.filter(b => b.severity === 'CRITICA' || b.severity === 'ALTA').length,
    openSuggestions,
    lastChangeAt: latest?.at,
    lastChangeSource: latest?.source,
    pending: open + openBugsList.length + openSuggestions
  };
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

// ---------------------------------------------------------------------------
// Linha do tempo (últimas alterações de todos os projetos)
// ---------------------------------------------------------------------------

export type TimelineKind = 'TAREFA' | 'BUG' | 'SUGESTAO' | 'COMMIT';

export interface TimelineEvent {
  id: string;
  at: string;
  kind: TimelineKind;
  projectId: string;
  projectName: string;
  title: string;
  detail?: string;
}

export interface TimelineSources {
  projects: Project[];
  tasks: Task[];
  columns: ProjectColumn[];
  bugs: BugReport[];
  suggestions: Suggestion[];
  catalogFor: (project: Project) => CatalogEntry | undefined;
}

export function buildTimeline({ projects, tasks, columns, bugs, suggestions, catalogFor }: TimelineSources, limit = 80): TimelineEvent[] {
  const names = new Map(projects.map(p => [p.id, p.name]));
  const doneColumnIds = new Set(columns.filter(isDoneColumn).map(c => c.id));
  const events: TimelineEvent[] = [];

  for (const t of tasks) {
    const name = names.get(t.projectId);
    if (!name || isUntouchedImport(t)) continue;
    const created = t.createdAt === t.updatedAt;
    const verb = isTaskDone(t, doneColumnIds) ? 'Atividade concluída' : created ? 'Atividade criada' : 'Atividade atualizada';
    events.push({ id: `task-${t.id}`, at: t.updatedAt || t.createdAt, kind: 'TAREFA', projectId: t.projectId, projectName: name, title: t.title, detail: verb });
  }
  for (const b of bugs) {
    const name = names.get(b.projectId);
    if (name) events.push({ id: `bug-${b.id}`, at: b.updatedAt || b.createdAt, kind: 'BUG', projectId: b.projectId, projectName: name, title: b.title, detail: `Bug ${b.severity.toLowerCase()} · ${b.status.replace('_', ' ').toLowerCase()}` });
  }
  for (const s of suggestions) {
    const name = names.get(s.projectId);
    if (name) events.push({ id: `sug-${s.id}`, at: s.updatedAt || s.createdAt, kind: 'SUGESTAO', projectId: s.projectId, projectName: name, title: s.title, detail: `Sugestão · ${s.status.replace('_', ' ').toLowerCase()}` });
  }
  for (const p of projects) {
    for (const c of catalogFor(p)?.activity.recent ?? []) {
      events.push({ id: `commit-${p.id}-${c.sha}`, at: c.date, kind: 'COMMIT', projectId: p.id, projectName: p.name, title: c.message, detail: `Commit ${c.sha}` });
    }
  }

  return events
    .filter(e => e.at && !Number.isNaN(new Date(e.at).getTime()))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}
