import { describe, it, expect } from 'vitest';
import { PROJECT_CATALOG } from '@/data/projectCatalog';
import { buildCompletionPatch, matchProjects, normalizeUrl, planCatalogImport, planItem, selectNewTasks } from '@/utils/catalogPlanner';
import { buildTimeline, formatBRL, formatRelativeDays, isUntouchedImport, rollupProject, summarizeCosts, summarizePortfolioCosts } from '@/utils/portfolioUtils';
import { parseEnvNames } from '@/components/project/TechProfileTab';
import { BugReport, InfraItem, Project, ProjectColumn, Task } from '@/types';

const NOW = new Date('2026-12-21T12:00:00Z');
const iso = (d: string) => `${d}T12:00:00Z`;

const project = (over: Partial<Project> = {}): Project => ({
  id: 'p1', ownerId: 'u1', name: 'Projeto', slug: 'projeto', description: '', visibility: 'PRIVATE',
  status: 'EM_ANDAMENTO', technologies: [], links: [], createdAt: iso('2026-01-01'), updatedAt: iso('2026-12-01'), ...over
});
const cols: ProjectColumn[] = [
  { id: 'c1', projectId: 'p1', name: 'Backlog', key: 'backlog', position: 0, createdAt: '', updatedAt: '' },
  { id: 'c3', projectId: 'p1', name: 'Concluído', key: 'done', position: 2, createdAt: '', updatedAt: '' }
];
const task = (over: Partial<Task>): Task => ({
  id: 't', projectId: 'p1', columnId: 'c1', title: 'Tarefa', description: '', priority: 'MEDIA', position: 0,
  createdById: 'u1', createdAt: iso('2026-11-01'), updatedAt: iso('2026-11-01'), ...over
});
const infra = (over: Partial<InfraItem>): InfraItem => ({ id: 'i', name: 'X', category: 'HOSPEDAGEM', monthlyCost: 0, confidence: 'CONFIRMADO', ...over });

describe('Catálogo de projetos', () => {
  it('tem repositórios e slugs únicos e enums válidos', () => {
    const repos = PROJECT_CATALOG.map(e => e.repo);
    const slugs = PROJECT_CATALOG.map(e => e.slug);
    expect(new Set(repos).size).toBe(repos.length);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const e of PROJECT_CATALOG) {
      expect(['PLANEJAMENTO', 'EM_ANDAMENTO', 'PAUSADO', 'CONCLUIDO', 'ARQUIVADO']).toContain(e.status);
      expect(['PRODUTO', 'FERRAMENTA', 'ESTUDO', 'PERFIL']).toContain(e.techProfile.category);
      for (const i of e.techProfile.infra) {
        expect(['CONFIRMADO', 'ESTIMADO', 'DESCONHECIDO']).toContain(i.confidence);
        expect(i.monthlyCost).toBeGreaterThanOrEqual(0);
      }
      for (const t of e.tasks) expect(t.evidence.length).toBeGreaterThan(0);
    }
  });

  it('cada ficha cita só o seu próprio projeto Firebase', () => {
    const ids = { 'bible-marathon': 'bible-marathon-db3b9', 'colab-todo': 'colab-todo-e7e77', entregas: 'entregas-d2f39', 'Escalas-Teen': 'escalas-teen', 'Gestao-de-Projetos': 'gestao-projetos-ea44c', 'quizz-app': 'quizzapp-961b0', 'Refei-es-Teen': 'refeicoes-teen', 'wiki-parfum': 'wiki-parfum-br' } as Record<string, string>;
    const all = Object.values(ids);
    for (const e of PROJECT_CATALOG) {
      const text = JSON.stringify(e.techProfile.infra);
      const mentioned = all.filter(id => text.includes(`"${id}"`) || text.includes(`\\"${id}\\"`) || text.includes(`/project/${id}/`));
      expect(mentioned).toEqual(ids[e.repo] ? [ids[e.repo]] : []);
    }
  });

  it('não guarda valores de variáveis de ambiente (só nomes)', () => {
    for (const e of PROJECT_CATALOG) for (const v of e.techProfile.envVars ?? []) expect(v).toMatch(/^[A-Z][A-Z0-9_]*$/);
  });
});

describe('portfolioUtils', () => {
  it('soma custos por certeza e conta itens desconhecidos', () => {
    const s = summarizeCosts([infra({ monthlyCost: 10 }), infra({ monthlyCost: 5, confidence: 'ESTIMADO' }), infra({ confidence: 'DESCONHECIDO' })]);
    expect(s.total).toBe(15);
    expect(s.confirmed).toBe(10);
    expect(s.estimated).toBe(5);
    expect(s.unknownCount).toBe(1);
  });

  it('ignora projetos arquivados no custo do portfólio', () => {
    const a = project({ id: 'a', techProfile: { category: 'PRODUTO', infra: [infra({ monthlyCost: 20 })], tools: [], reviewedAt: '2026-12-01' } });
    const b = project({ id: 'b', status: 'ARQUIVADO', techProfile: { category: 'PRODUTO', infra: [infra({ monthlyCost: 99 })], tools: [], reviewedAt: '2026-12-01' } });
    expect(summarizePortfolioCosts([a, b]).total).toBe(20);
  });

  it('conta dias de calendário em "hoje/ontem"', () => {
    expect(formatRelativeDays('2026-12-20T23:30:00', new Date('2026-12-21T08:00:00'))).toBe('ontem');
    expect(formatRelativeDays('2026-12-21T01:00:00', new Date('2026-12-21T23:00:00'))).toBe('hoje');
    expect(formatRelativeDays(undefined, NOW)).toBe('sem registro');
  });

  it('formata em reais', () => {
    expect(formatBRL(90)).toMatch(/90,00/);
  });

  it('consolida pendências, progresso, atrasos e último movimento', () => {
    const tasks = [
      task({ id: '1', columnId: 'c3' }),
      task({ id: '2', dueDate: '2026-12-01' }),
      task({ id: '3', concluded: true, dueDate: '2026-12-01' }),
      task({ id: '4', projectId: 'outro' })
    ];
    const bugs = [{ id: 'b1', projectId: 'p1', status: 'ABERTO', severity: 'CRITICA' }, { id: 'b2', projectId: 'p1', status: 'RESOLVIDO', severity: 'BAIXA' }] as unknown as BugReport[];
    const r = rollupProject(project(), tasks, cols, bugs, [], undefined, NOW);
    expect(r.total).toBe(3);
    expect(r.done).toBe(2);
    expect(r.open).toBe(1);
    expect(r.overdue).toBe(1);
    expect(r.progress).toBe(67);
    expect(r.openBugs).toBe(1);
    expect(r.criticalBugs).toBe(1);
    expect(r.pending).toBe(2);
  });

  it('usa commit do GitHub como último movimento quando é mais recente', () => {
    const entry = { ...PROJECT_CATALOG[0], activity: { ...PROJECT_CATALOG[0].activity, lastCommitAt: iso('2026-12-20') } };
    const r = rollupProject(project(), [], cols, [], [], entry, NOW);
    expect(r.lastChangeSource).toBe('GITHUB');
  });

  it('atividade importada e intocada não conta como alteração recente', () => {
    const imported = task({ description: 'x\n\nValidação de 21/12/2026: evidência', createdAt: iso('2026-12-21'), updatedAt: iso('2026-12-21') });
    expect(isUntouchedImport(imported)).toBe(true);
    expect(isUntouchedImport({ ...imported, updatedAt: iso('2026-12-22') })).toBe(false);
    const entry = { ...PROJECT_CATALOG[0], activity: { ...PROJECT_CATALOG[0].activity, lastCommitAt: iso('2026-12-05') } };
    const r = rollupProject(project({ updatedAt: iso('2026-12-21') }), [imported], cols, [], [], entry, NOW);
    expect(r.lastChangeSource).toBe('GITHUB');
    expect(r.lastChangeAt).toBe(iso('2026-12-05'));
    expect(buildTimeline({ projects: [project()], tasks: [imported], columns: cols, bugs: [], suggestions: [], catalogFor: () => undefined })).toHaveLength(0);
  });

  it('monta a linha do tempo em ordem decrescente e respeita o limite', () => {
    const events = buildTimeline({
      projects: [project()], columns: cols, bugs: [], suggestions: [],
      tasks: [task({ id: 'a', updatedAt: iso('2026-12-10') }), task({ id: 'b', updatedAt: iso('2026-12-15') })],
      catalogFor: () => undefined
    }, 1);
    expect(events).toHaveLength(1);
  });
});

describe('catalogPlanner', () => {
  const entry = PROJECT_CATALOG.find(e => e.tasks.length > 0)!;

  it('normaliza URLs', () => {
    expect(normalizeUrl('HTTPS://GitHub.com/Foo/Bar/')).toBe(normalizeUrl('https://github.com/foo/bar'));
  });

  it('projeto inexistente vira CRIAR com todas as atividades', () => {
    const p = planItem(entry, undefined, []);
    expect(p.action).toBe('CRIAR');
    expect(p.newTasks).toHaveLength(entry.tasks.length);
  });

  it('nunca sobrescreve campos já preenchidos', () => {
    const existing = project({
      name: entry.name, slug: entry.slug,
      description: 'Descrição escrita pelo dono, longa o bastante para não ser trocada.',
      shortDescription: 'Curta do dono', technologies: ['Tecnologia Própria'], repository: entry.repository
    });
    const { patch } = buildCompletionPatch(existing, entry);
    expect(patch.description).toBeUndefined();
    expect(patch.shortDescription).toBeUndefined();
    expect(patch.repository).toBeUndefined();
    if (patch.technologies) expect(patch.technologies).toContain('Tecnologia Própria');
  });

  it('é idempotente: reaplicar o patch resulta em EM_DIA', () => {
    const existing = project({ name: entry.name, slug: entry.slug });
    const first = planItem(entry, existing, []);
    const applied = { ...existing, ...first.patch };
    const tasks = first.newTasks.map((t, i) => task({ id: `n${i}`, title: t.title }));
    expect(planItem(entry, applied, tasks).action).toBe('EM_DIA');
  });

  it('não duplica atividades com o mesmo título', () => {
    const dup = task({ title: entry.tasks[0].title.toUpperCase() });
    expect(selectNewTasks(entry, [dup])).toHaveLength(entry.tasks.length - 1);
  });

  it('casa projetos existentes pelo repositório e cada um só uma vez', () => {
    const a = project({ id: 'a', name: 'Qualquer', slug: 'qualquer', repository: entry.repository });
    const b = project({ id: 'b', name: entry.name, slug: entry.slug });
    const m = matchProjects([a, b], PROJECT_CATALOG);
    expect(m.get(entry.repo)?.project.id).toBe('a');
    const ids = [...m.values()].map(v => v.project.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('plano completo cobre todo o catálogo', () => {
    expect(planCatalogImport([], [], PROJECT_CATALOG)).toHaveLength(PROJECT_CATALOG.length);
  });
});

describe('Ficha técnica', () => {
  it('guarda só nomes de variáveis de ambiente, descartando valores', () => {
    expect(parseEnvNames('DATABASE_URL=postgres://u:senha@h/db\nstripe_key, API_TOKEN=abc;DATABASE_URL')).toEqual(['DATABASE_URL', 'STRIPE_KEY', 'API_TOKEN']);
  });
});
