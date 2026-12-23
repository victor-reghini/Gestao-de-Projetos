import { BugReport, Idea, IdeaStatus, InfraCategory, InfraItem, Project, ProjectCategory, ProjectColumn, ProjectStatus, Suggestion, Task, TaskPriority } from '@/types';
import { isDoneColumn } from './columnUtils';
import { isFeedbackOpen, isTaskDone, isUntouchedImport, summarizeCosts, CostSummary } from './portfolioUtils';

/** Métricas puras do Dashboard: atividades, projetos, ideias e custos, com filtros. */

export type PeriodKey = '7d' | '30d' | '90d' | '12m' | 'tudo';
export const PERIODS: { key: PeriodKey; label: string; days: number | null }[] = [
  { key: '7d', label: 'Últimos 7 dias', days: 7 },
  { key: '30d', label: 'Últimos 30 dias', days: 30 },
  { key: '90d', label: 'Últimos 90 dias', days: 90 },
  { key: '12m', label: 'Últimos 12 meses', days: 365 },
  { key: 'tudo', label: 'Todo o período', days: null }
];

export interface DashboardFilters {
  period: PeriodKey;
  /** 'TODOS' ou o id do projeto. */
  projectId: string;
  category: 'TODAS' | ProjectCategory;
  /** ATIVOS = tudo, exceto arquivados e concluídos. */
  status: 'ATIVOS' | 'TODOS' | ProjectStatus;
}

export const DEFAULT_FILTERS: DashboardFilters = { period: '30d', projectId: 'TODOS', category: 'TODAS', status: 'ATIVOS' };

export interface DashboardData {
  projects: Project[];
  tasks: Task[];
  columns: ProjectColumn[];
  ideas: Idea[];
  bugs: BugReport[];
  suggestions: Suggestion[];
}

export type TaskPhase = 'PENDENTE' | 'EM_EXECUCAO' | 'CONCLUIDA';

const IN_PROGRESS_RE = /execu|andamento|progress|revis|teste|review/;
export function isInProgressColumn(column?: ProjectColumn | null): boolean {
  if (!column) return false;
  return IN_PROGRESS_RE.test(`${column.key || ''} ${column.name || ''}`.toLowerCase());
}

export function periodStart(period: PeriodKey, now: Date = new Date()): Date | null {
  const days = PERIODS.find(p => p.key === period)?.days ?? null;
  if (days === null) return null;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d;
}

const inWindow = (iso: string | undefined | null, start: Date | null, now: Date): boolean => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return t <= now.getTime() && (start === null || t >= start.getTime());
};

export function filterProjects(projects: Project[], f: DashboardFilters): Project[] {
  return projects.filter(p => {
    if (f.projectId !== 'TODOS' && p.id !== f.projectId) return false;
    if (f.category !== 'TODAS' && p.techProfile?.category !== f.category) return false;
    if (f.status === 'ATIVOS') return p.status !== 'ARQUIVADO' && p.status !== 'CONCLUIDO';
    if (f.status === 'TODOS') return true;
    return p.status === f.status;
  });
}

export interface TaskMetrics {
  total: number;
  pending: number;
  inProgress: number;
  done: number;
  overdue: number;
  /** Concluídas / total (0–100). */
  completion: number;
  createdInPeriod: number;
  doneInPeriod: number;
  byPriority: { priority: TaskPriority; open: number }[];
  byProject: { project: Project; pending: number; inProgress: number; done: number }[];
  /** Pontos do gráfico: criadas x concluídas por semana (ou por dia, em períodos curtos). */
  series: { label: string; created: number; done: number }[];
  /** Dias entre criar e concluir, das concluídas no período (null sem amostra). */
  leadTime: { averageDays: number; medianDays: number; sample: number } | null;
  /** Atividades abertas ordenadas por urgência (atrasadas primeiro). */
  attention: Task[];
}

const PRIORITIES: TaskPriority[] = ['URGENTE', 'ALTA', 'MEDIA', 'BAIXA'];
const PRIORITY_RANK: Record<TaskPriority, number> = { URGENTE: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };

/** Quando a atividade foi concluída: a data registrada, ou (atividades antigas) a última alteração. */
export const doneAt = (t: Pick<Task, 'concludedAt' | 'updatedAt' | 'createdAt'>): string => t.concludedAt || t.updatedAt || t.createdAt;

export function taskPhase(task: Task, doneIds: Set<string>, progressIds: Set<string>): TaskPhase {
  if (isTaskDone(task, doneIds)) return 'CONCLUIDA';
  return progressIds.has(task.columnId) ? 'EM_EXECUCAO' : 'PENDENTE';
}

export function bucketSeries(
  tasks: Task[],
  doneIds: Set<string>,
  period: PeriodKey,
  now: Date = new Date()
): TaskMetrics['series'] {
  const start = periodStart(period, now);
  const daily = period === '7d' || period === '30d';
  const bucketMs = (daily ? 1 : 7) * 86400000;

  const real = tasks.filter(t => !isUntouchedImport(t));
  let from = start;
  if (!from) {
    const times = real.map(t => new Date(t.createdAt).getTime()).filter(n => !Number.isNaN(n));
    from = times.length ? new Date(Math.min(...times)) : new Date(now.getTime() - 56 * 86400000);
    from.setHours(0, 0, 0, 0);
  }
  const span = Math.max(1, Math.ceil((now.getTime() - from.getTime()) / bucketMs));
  // Limita a 31 colunas: acima disso o gráfico vira ruído.
  const step = Math.max(1, Math.ceil(span / 31));
  const count = Math.ceil(span / step);
  const size = bucketMs * step;
  const buckets = Array.from({ length: count }, (_, i) => {
    const d = new Date(from!.getTime() + i * size);
    return { label: d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), created: 0, done: 0 };
  });
  const idx = (iso: string) => Math.floor((new Date(iso).getTime() - from!.getTime()) / size);
  for (const t of real) {
    const c = idx(t.createdAt);
    if (c >= 0 && c < count && new Date(t.createdAt).getTime() <= now.getTime()) buckets[c].created += 1;
    if (isTaskDone(t, doneIds)) {
      const at = doneAt(t);
      const d = idx(at);
      if (d >= 0 && d < count && new Date(at).getTime() <= now.getTime()) buckets[d].done += 1;
    }
  }
  return buckets;
}

export function computeTaskMetrics(data: DashboardData, projects: Project[], f: DashboardFilters, now: Date = new Date()): TaskMetrics {
  const ids = new Set(projects.map(p => p.id));
  const columns = data.columns.filter(c => ids.has(c.projectId));
  const doneIds = new Set(columns.filter(isDoneColumn).map(c => c.id));
  const progressIds = new Set(columns.filter(c => !isDoneColumn(c) && isInProgressColumn(c)).map(c => c.id));
  const tasks = data.tasks.filter(t => ids.has(t.projectId) && !t.archivedAt);
  const start = periodStart(f.period, now);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const m: TaskMetrics = {
    total: tasks.length, pending: 0, inProgress: 0, done: 0, overdue: 0, completion: 0,
    createdInPeriod: 0, doneInPeriod: 0, leadTime: null, byPriority: [], byProject: [], series: [], attention: []
  };
  const perProject = new Map<string, { project: Project; pending: number; inProgress: number; done: number }>();
  for (const p of projects) perProject.set(p.id, { project: p, pending: 0, inProgress: 0, done: 0 });
  const openByPriority = new Map<TaskPriority, number>(PRIORITIES.map(p => [p, 0]));
  const open: Task[] = [];
  const leadDays: number[] = [];

  for (const t of tasks) {
    const phase = taskPhase(t, doneIds, progressIds);
    const row = perProject.get(t.projectId);
    if (phase === 'CONCLUIDA') {
      m.done += 1;
      if (row) row.done += 1;
      if (!isUntouchedImport(t) && inWindow(doneAt(t), start, now)) {
        m.doneInPeriod += 1;
        const days = (new Date(doneAt(t)).getTime() - new Date(t.createdAt).getTime()) / 86400000;
        if (Number.isFinite(days) && days >= 0) leadDays.push(days);
      }
    } else {
      open.push(t);
      openByPriority.set(t.priority, (openByPriority.get(t.priority) ?? 0) + 1);
      if (phase === 'EM_EXECUCAO') { m.inProgress += 1; if (row) row.inProgress += 1; }
      else { m.pending += 1; if (row) row.pending += 1; }
      if (t.dueDate && new Date(t.dueDate).getTime() < today.getTime()) m.overdue += 1;
    }
    if (!isUntouchedImport(t) && inWindow(t.createdAt, start, now)) m.createdInPeriod += 1;
  }

  if (leadDays.length) {
    const sorted = leadDays.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    m.leadTime = {
      averageDays: leadDays.reduce((a, b) => a + b, 0) / leadDays.length,
      medianDays: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
      sample: leadDays.length
    };
  }
  m.completion = m.total ? Math.round((m.done / m.total) * 100) : 0;
  m.byPriority = PRIORITIES.map(priority => ({ priority, open: openByPriority.get(priority) ?? 0 }));
  m.byProject = [...perProject.values()]
    .filter(r => r.pending + r.inProgress + r.done > 0)
    .sort((a, b) => (b.pending + b.inProgress) - (a.pending + a.inProgress) || a.project.name.localeCompare(b.project.name));
  m.series = bucketSeries(tasks, doneIds, f.period, now);
  const dueTime = (t: Task) => (t.dueDate ? new Date(t.dueDate).getTime() : Infinity);
  m.attention = open
    .slice()
    .sort((a, b) => {
      const ao = dueTime(a) < today.getTime() ? 0 : 1;
      const bo = dueTime(b) < today.getTime() ? 0 : 1;
      return ao - bo || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || dueTime(a) - dueTime(b);
    })
    .slice(0, 8);
  return m;
}

export interface ProjectMetrics {
  total: number;
  byStatus: { status: ProjectStatus; count: number }[];
  byCategory: { category: ProjectCategory | 'SEM_FICHA'; count: number }[];
  withoutProfile: number;
}

const STATUS_ORDER: ProjectStatus[] = ['EM_ANDAMENTO', 'PLANEJAMENTO', 'PAUSADO', 'CONCLUIDO', 'ARQUIVADO'];

export function computeProjectMetrics(projects: Project[]): ProjectMetrics {
  const byStatus = STATUS_ORDER.map(status => ({ status, count: projects.filter(p => p.status === status).length })).filter(r => r.count > 0);
  const cats = new Map<ProjectCategory | 'SEM_FICHA', number>();
  for (const p of projects) {
    const key = p.techProfile?.category ?? 'SEM_FICHA';
    cats.set(key, (cats.get(key) ?? 0) + 1);
  }
  return {
    total: projects.length,
    byStatus,
    byCategory: [...cats.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
    withoutProfile: cats.get('SEM_FICHA') ?? 0
  };
}

export interface IdeaMetrics {
  total: number;
  byStatus: { status: IdeaStatus; count: number }[];
  createdInPeriod: number;
}

const IDEA_ORDER: IdeaStatus[] = ['NOVA', 'EM_ANALISE', 'VALIDADA', 'CONVERTIDA', 'ARQUIVADA'];

export function computeIdeaMetrics(ideas: Idea[], f: DashboardFilters, now: Date = new Date()): IdeaMetrics {
  const scoped = f.projectId === 'TODOS' ? ideas : ideas.filter(i => i.projectId === f.projectId || i.convertedProjectId === f.projectId);
  const start = periodStart(f.period, now);
  return {
    total: scoped.length,
    byStatus: IDEA_ORDER.map(status => ({ status, count: scoped.filter(i => i.status === status).length })).filter(r => r.count > 0),
    createdInPeriod: scoped.filter(i => inWindow(i.createdAt, start, now)).length
  };
}

export interface FeedbackMetrics { openBugs: number; criticalBugs: number; openSuggestions: number; topBugs: BugReport[] }

const SEVERITY_RANK: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };

export function computeFeedbackMetrics(data: DashboardData, projects: Project[]): FeedbackMetrics {
  const ids = new Set(projects.map(p => p.id));
  const bugs = data.bugs.filter(b => ids.has(b.projectId) && isFeedbackOpen(b));
  return {
    openBugs: bugs.length,
    criticalBugs: bugs.filter(b => b.severity === 'CRITICA' || b.severity === 'ALTA').length,
    openSuggestions: data.suggestions.filter(s => ids.has(s.projectId) && isFeedbackOpen(s)).length,
    topBugs: bugs.slice().sort((a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9)).slice(0, 6)
  };
}

export interface CostMetrics {
  summary: CostSummary;
  monthly: number;
  yearly: number;
  byCategory: { category: InfraCategory; cost: number }[];
  byService: { name: string; cost: number; projects: number }[];
  byProject: { project: Project; cost: number }[];
  /** Quantos itens/projetos entraram: sem ficha técnica o custo é desconhecido, não zero. */
  projectsWithoutProfile: number;
}

export function computeCostMetrics(projects: Project[]): CostMetrics {
  const items: InfraItem[] = projects.flatMap(p => p.techProfile?.infra ?? []);
  const summary = summarizeCosts(items);
  const cat = new Map<InfraCategory, number>();
  const svc = new Map<string, { name: string; cost: number; projects: Set<string> }>();
  const byProject: CostMetrics['byProject'] = [];
  for (const p of projects) {
    let projectCost = 0;
    for (const i of p.techProfile?.infra ?? []) {
      const v = Number.isFinite(i.monthlyCost) ? i.monthlyCost : 0;
      projectCost += v;
      cat.set(i.category, (cat.get(i.category) ?? 0) + v);
      const key = i.name.toLowerCase();
      const s = svc.get(key) ?? { name: i.name, cost: 0, projects: new Set<string>() };
      s.cost += v;
      s.projects.add(p.id);
      svc.set(key, s);
    }
    if (projectCost > 0) byProject.push({ project: p, cost: projectCost });
  }
  return {
    summary,
    monthly: summary.total,
    yearly: summary.total * 12,
    byCategory: [...cat.entries()].map(([category, cost]) => ({ category, cost })).filter(r => r.cost > 0).sort((a, b) => b.cost - a.cost),
    byService: [...svc.values()].map(s => ({ name: s.name, cost: s.cost, projects: s.projects.size })).filter(s => s.cost > 0).sort((a, b) => b.cost - a.cost),
    byProject: byProject.sort((a, b) => b.cost - a.cost),
    projectsWithoutProfile: projects.filter(p => !p.techProfile).length
  };
}
