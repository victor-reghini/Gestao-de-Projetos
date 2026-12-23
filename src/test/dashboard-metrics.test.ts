import { withConcludedAt } from '@/utils/taskUtils';
import { describe, it, expect } from 'vitest';
import type { Idea, InfraItem, Project, ProjectColumn, Task } from '@/types';
import {
  DEFAULT_FILTERS, DashboardData, computeCostMetrics, computeIdeaMetrics, computeProjectMetrics, computeTaskMetrics, filterProjects, periodStart, bucketSeries
} from '@/utils/dashboardMetrics';

const NOW = new Date('2026-12-23T12:00:00');
const iso = (d: string) => new Date(d + 'T10:00:00').toISOString();

const proj = (id: string, over: Partial<Project> = {}): Project => ({
  id, ownerId: 'u', name: `Proj ${id}`, slug: id, description: '', visibility: 'PRIVATE', status: 'EM_ANDAMENTO',
  technologies: [], links: [], createdAt: iso('2026-01-01'), updatedAt: iso('2026-01-01'), ...over
});
const cols = (projectId: string): ProjectColumn[] => [
  { id: `${projectId}-b`, projectId, name: 'Backlog', key: 'backlog', position: 0 } as ProjectColumn,
  { id: `${projectId}-e`, projectId, name: 'Em Execução', key: 'in_progress', position: 1 } as ProjectColumn,
  { id: `${projectId}-r`, projectId, name: 'Revisão / Testes', key: 'review', position: 2 } as ProjectColumn,
  { id: `${projectId}-d`, projectId, name: 'Concluído', key: 'done', position: 3, autoComplete: true } as ProjectColumn
];
const task = (id: string, projectId: string, col: string, over: Partial<Task> = {}): Task => ({
  id, projectId, columnId: `${projectId}-${col}`, title: id, description: '', priority: 'MEDIA', position: 0,
  createdById: 'u', createdAt: iso('2026-12-20'), updatedAt: iso('2026-12-21'), ...over
});
const infra = (name: string, monthlyCost: number, confidence: InfraItem['confidence'] = 'CONFIRMADO', category: InfraItem['category'] = 'HOSPEDAGEM'): InfraItem =>
  ({ id: name, name, category, monthlyCost, confidence });
const profile = (items: InfraItem[], category: 'PRODUTO' | 'ESTUDO' = 'PRODUTO') => ({ category, infra: items, tools: [], reviewedAt: iso('2026-12-01') });

const base = (): DashboardData => ({
  projects: [proj('a'), proj('b', { status: 'ARQUIVADO' })],
  columns: [...cols('a'), ...cols('b')],
  tasks: [
    task('t1', 'a', 'b'),
    task('t2', 'a', 'e'),
    task('t3', 'a', 'r'),
    task('t4', 'a', 'd', { updatedAt: iso('2026-12-22') }),
    task('t5', 'a', 'b', { dueDate: '2026-12-01', priority: 'URGENTE' }),
    task('t6', 'a', 'd', { archivedAt: iso('2026-12-22') }),
    task('t7', 'b', 'b')
  ],
  ideas: [], bugs: [], suggestions: []
});

describe('métricas de atividades', () => {
  const data = base();
  const projects = filterProjects(data.projects, DEFAULT_FILTERS);
  const m = computeTaskMetrics(data, projects, DEFAULT_FILTERS, NOW);

  it('separa pendentes, em execução (inclui revisão/teste) e concluídas', () => {
    expect(m.pending).toBe(2);        // t1, t5
    expect(m.inProgress).toBe(2);     // t2, t3
    expect(m.done).toBe(1);           // t4 (t6 está arquivada)
    expect(m.total).toBe(5);
    expect(m.completion).toBe(20);
  });

  it('ignora arquivadas e projetos fora do filtro', () => {
    expect(m.byProject.map(r => r.project.id)).toEqual(['a']);
  });

  it('conta atrasadas só entre as em aberto', () => {
    expect(m.overdue).toBe(1);
    expect(m.attention[0].id).toBe('t5');
  });

  it('concluída por flag vale mesmo fora da coluna final', () => {
    const d = base();
    d.tasks = [task('x', 'a', 'b', { concluded: true })];
    const r = computeTaskMetrics(d, projects, DEFAULT_FILTERS, NOW);
    expect(r.done).toBe(1);
    expect(r.pending).toBe(0);
  });

  it('criadas/concluídas no período respeitam a janela', () => {
    const d = base();
    d.tasks = [
      task('novo', 'a', 'b', { createdAt: iso('2026-12-22') }),
      task('velho', 'a', 'd', { createdAt: iso('2026-06-01'), updatedAt: iso('2026-06-02') })
    ];
    const r30 = computeTaskMetrics(d, projects, { ...DEFAULT_FILTERS, period: '30d' }, NOW);
    expect(r30.createdInPeriod).toBe(1);
    expect(r30.doneInPeriod).toBe(0);
    const all = computeTaskMetrics(d, projects, { ...DEFAULT_FILTERS, period: 'tudo' }, NOW);
    expect(all.createdInPeriod).toBe(2);
    expect(all.doneInPeriod).toBe(1);
  });

  it('importação do catálogo intocada não infla criadas nem concluídas', () => {
    const d = base();
    const imp = (id: string, col: string) => task(id, 'a', col, { description: 'Validação de 20/12/2026: ok', createdAt: iso('2026-12-20'), updatedAt: iso('2026-12-20') });
    d.tasks = [imp('i1', 'd'), imp('i2', 'b')];
    const r = computeTaskMetrics(d, projects, DEFAULT_FILTERS, NOW);
    expect(r.createdInPeriod).toBe(0);
    expect(r.doneInPeriod).toBe(0);
    expect(r.series.reduce((s, p) => s + p.created + p.done, 0)).toBe(0);
  });

  it('a série cobre o período inteiro e soma o que aconteceu nele', () => {
    const d = base();
    const doneIds = new Set(cols('a').filter(c => c.key === 'done').map(c => c.id));
    const s7 = bucketSeries(d.tasks.filter(t => t.projectId === 'a'), doneIds, '7d', NOW);
    expect(s7).toHaveLength(7);
    const s30 = bucketSeries(d.tasks.filter(t => t.projectId === 'a'), doneIds, '30d', NOW);
    expect(s30).toHaveLength(30);
    expect(s30.reduce((s, p) => s + p.created, 0)).toBe(6);  // t1..t6 criadas em 20/12
    expect(s30.reduce((s, p) => s + p.done, 0)).toBe(2);     // t4 e t6 (arquivada ainda não saiu da série bruta)
    expect(bucketSeries([], doneIds, '12m', NOW).length).toBeLessThanOrEqual(31);
  });

  it('periodStart', () => {
    expect(periodStart('tudo', NOW)).toBeNull();
    expect(periodStart('7d', NOW)!.getDate()).toBe(17);
  });
});

describe('data de conclusão', () => {
  const projects = [proj('a')];
  const mine = (ts: Task[]) => ({ ...base(), projects, tasks: ts });

  it('concludedAt tem prioridade sobre updatedAt (editar depois de concluir não muda quando foi concluída)', () => {
    const t = task('x', 'a', 'd', { createdAt: iso('2026-06-01'), concludedAt: iso('2026-12-10'), updatedAt: iso('2026-12-22') });
    const r = computeTaskMetrics(mine([t]), projects, { ...DEFAULT_FILTERS, period: '7d' }, NOW);
    expect(r.doneInPeriod).toBe(0); // concluída em 10/12, fora dos últimos 7 dias, mesmo editada em 22/12
    const r30 = computeTaskMetrics(mine([t]), projects, DEFAULT_FILTERS, NOW);
    expect(r30.doneInPeriod).toBe(1);
  });

  it('tempo até concluir: média e mediana, só das concluídas no período', () => {
    const mk = (id: string, created: string, done: string) => task(id, 'a', 'd', { createdAt: iso(created), concludedAt: iso(done), updatedAt: iso(done) });
    const r = computeTaskMetrics(mine([
      mk('1', '2026-12-10', '2026-12-11'),   // 1 dia
      mk('2', '2026-12-10', '2026-12-13'),   // 3 dias
      mk('3', '2026-12-01', '2026-12-21'),   // 20 dias
      mk('4', '2026-01-01', '2026-02-01')    // fora do período
    ]), projects, DEFAULT_FILTERS, NOW);
    expect(r.leadTime?.sample).toBe(3);
    expect(r.leadTime?.medianDays).toBeCloseTo(3, 5);
    expect(r.leadTime?.averageDays).toBeCloseTo(8, 5);
  });

  it('sem concluídas no período não há tempo médio', () => {
    expect(computeTaskMetrics(mine([task('p', 'a', 'b')]), projects, DEFAULT_FILTERS, NOW).leadTime).toBeNull();
  });

  it('withConcludedAt: nasce ao concluir, persiste, some ao reabrir', () => {
    const t0 = new Date('2026-12-01T10:00:00Z'), t1 = new Date('2026-12-05T10:00:00Z');
    const open = { concluded: false, concludedAt: null };
    const done = withConcludedAt(open, { concluded: true, concludedAt: null }, t0);
    expect(done.concludedAt).toBe(t0.toISOString());
    expect(withConcludedAt(done, { concluded: true, concludedAt: null }, t1).concludedAt).toBe(t0.toISOString());
    expect(withConcludedAt(done, { concluded: false, concludedAt: done.concludedAt }, t1).concludedAt).toBeNull();
    expect(withConcludedAt(withConcludedAt(done, { concluded: false, concludedAt: null }, t1), { concluded: true, concludedAt: null }, t1).concludedAt).toBe(t1.toISOString());
  });
});

describe('filtros de projeto', () => {
  const ps = [
    proj('a', { techProfile: profile([]) as any }),
    proj('b', { status: 'ARQUIVADO' }),
    proj('c', { status: 'CONCLUIDO' }),
    proj('d', { techProfile: profile([], 'ESTUDO') as any, status: 'PAUSADO' })
  ];
  it('ativos exclui arquivados e concluídos', () => expect(filterProjects(ps, DEFAULT_FILTERS).map(p => p.id)).toEqual(['a', 'd']));
  it('todos', () => expect(filterProjects(ps, { ...DEFAULT_FILTERS, status: 'TODOS' })).toHaveLength(4));
  it('por status', () => expect(filterProjects(ps, { ...DEFAULT_FILTERS, status: 'CONCLUIDO' }).map(p => p.id)).toEqual(['c']));
  it('por categoria', () => expect(filterProjects(ps, { ...DEFAULT_FILTERS, status: 'TODOS', category: 'ESTUDO' }).map(p => p.id)).toEqual(['d']));
  it('por projeto', () => expect(filterProjects(ps, { ...DEFAULT_FILTERS, status: 'TODOS', projectId: 'b' }).map(p => p.id)).toEqual(['b']));
});

describe('projetos e ideias', () => {
  it('conta por status e por categoria, com "sem ficha"', () => {
    const m = computeProjectMetrics([proj('a', { techProfile: profile([]) as any }), proj('b'), proj('c', { status: 'PAUSADO' })]);
    expect(m.byStatus).toEqual([{ status: 'EM_ANDAMENTO', count: 2 }, { status: 'PAUSADO', count: 1 }]);
    expect(m.withoutProfile).toBe(2);
    expect(m.byCategory[0]).toEqual({ category: 'SEM_FICHA', count: 2 });
  });

  it('ideias por status, escopo de projeto e período', () => {
    const idea = (id: string, status: Idea['status'], over: Partial<Idea> = {}): Idea => ({
      id, ownerId: 'u', title: id, description: '', visibility: 'PRIVATE', status, technologies: [], links: [],
      createdAt: iso('2026-12-22'), updatedAt: iso('2026-12-22'), ...over
    });
    const ideas = [idea('1', 'NOVA'), idea('2', 'VALIDADA', { projectId: 'a', createdAt: iso('2026-01-02') }), idea('3', 'NOVA')];
    const all = computeIdeaMetrics(ideas, DEFAULT_FILTERS, NOW);
    expect(all.total).toBe(3);
    expect(all.createdInPeriod).toBe(2);
    expect(all.byStatus).toEqual([{ status: 'NOVA', count: 2 }, { status: 'VALIDADA', count: 1 }]);
    expect(computeIdeaMetrics(ideas, { ...DEFAULT_FILTERS, projectId: 'a' }, NOW).total).toBe(1);
  });
});

describe('custos', () => {
  it('soma por categoria, serviço e projeto; separa confirmado, estimado e desconhecido', () => {
    const ps = [
      proj('a', { techProfile: profile([infra('Netlify', 100), infra('Neon', 50, 'ESTIMADO', 'BANCO_DE_DADOS')]) as any }),
      proj('b', { techProfile: profile([infra('Netlify', 20), infra('Stripe', 0, 'DESCONHECIDO', 'PAGAMENTOS')]) as any }),
      proj('c')
    ];
    const m = computeCostMetrics(ps);
    expect(m.monthly).toBe(170);
    expect(m.yearly).toBe(2040);
    expect(m.summary).toMatchObject({ confirmed: 120, estimated: 50, unknownCount: 1 });
    expect(m.byService[0]).toEqual({ name: 'Netlify', cost: 120, projects: 2 });
    expect(m.byCategory.map(c => c.category)).toEqual(['HOSPEDAGEM', 'BANCO_DE_DADOS']);
    expect(m.byProject.map(r => r.project.id)).toEqual(['a', 'b']);
    expect(m.projectsWithoutProfile).toBe(1);
  });
  it('valores inválidos não quebram a soma', () => {
    const m = computeCostMetrics([proj('a', { techProfile: profile([infra('X', NaN)]) as any })]);
    expect(m.monthly).toBe(0);
  });
});
