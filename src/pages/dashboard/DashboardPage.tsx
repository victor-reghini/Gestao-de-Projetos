import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Bug, CheckCircle2, CircleDashed, Clock3, FolderKanban, Lightbulb, Loader2, Plug, Plus, Wallet
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { IdeaService } from '@/services/dbService';
import { loadPortfolioData, PortfolioData } from '@/services/portfolioService';
import { IntegrationService } from '@/services/integrationService';
import type { IntegrationResult } from '@/types/integrations';
import { FinanceLive } from './FinanceLive';
import { LedgerPanel } from './LedgerPanel';
import { Idea, Project, ProjectCategory } from '@/types';
import { NewProjectModal } from '@/pages/projects/NewProjectModal';
import { IdeaModal } from '@/pages/ideas/IdeaModal';
import { BarList, ColumnChart, Donut, Legend, StackedBar } from '@/components/charts/Charts';
import {
  DEFAULT_FILTERS, DashboardData, DashboardFilters, PERIODS, PeriodKey,
  computeCostMetrics, computeFeedbackMetrics, computeIdeaMetrics, computeProjectMetrics, computeTaskMetrics, filterProjects
} from '@/utils/dashboardMetrics';
import { PROVIDER_INFO } from '@/data/integrationProviders';
import { INFRA_CATEGORY_LABEL, STATUS_META, formatBRL } from '@/utils/portfolioUtils';
import '@/styles/central.css';

type Tab = 'geral' | 'financeiro';

const CATEGORY_LABEL: Record<ProjectCategory | 'SEM_FICHA', string> = {
  PRODUTO: 'Produto', FERRAMENTA: 'Ferramenta', ESTUDO: 'Estudo', PERFIL: 'Perfil', SEM_FICHA: 'Sem ficha técnica'
};
const IDEA_LABEL: Record<string, string> = { NOVA: 'Nova', EM_ANALISE: 'Em análise', VALIDADA: 'Validada', CONVERTIDA: 'Convertida', ARQUIVADA: 'Arquivada' };
const PRIORITY_LABEL: Record<string, string> = { URGENTE: 'Urgente', ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' };
const PRIORITY_COLOR: Record<string, string> = { URGENTE: 'var(--danger-400)', ALTA: 'var(--chart-7)', MEDIA: 'var(--chart-3)', BAIXA: 'var(--chart-muted)' };

function formatDays(d: number): string {
  if (d < 1) return `${Math.max(1, Math.round(d * 24))} h`;
  return `${d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)} d`;
}

const EMPTY: DashboardData = { projects: [], tasks: [], columns: [], ideas: [], bugs: [], suggestions: [] };

const Kpi: React.FC<{ label: string; value: React.ReactNode; sub?: React.ReactNode; icon: React.ReactNode; tone?: 'warn' | 'ok' }> = ({ label, value, sub, icon, tone }) => (
  <div className={`glass-panel cx-kpi ${tone === 'warn' ? 'cx-kpi-warn' : tone === 'ok' ? 'cx-kpi-ok' : ''}`}>
    <span className="cx-kpi-label flex items-center gap-1.5">{icon}{label}</span>
    <span className="cx-kpi-value">{value}</span>
    {sub && <span className="cx-kpi-sub">{sub}</span>}
  </div>
);

export const DashboardPage: React.FC = () => {
  const { user, isDemo } = useAuth();
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('geral');
  const [filters, setFilters] = useState<DashboardFilters>(DEFAULT_FILTERS);
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [isNewIdeaOpen, setIsNewIdeaOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [portfolio, ideas]: [PortfolioData, Idea[]] = await Promise.all([loadPortfolioData(user?.id), IdeaService.getAll(user?.id)]);
      setData({ ...portfolio, ideas });
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      setError('Não foi possível carregar todos os dados. Os números abaixo podem estar incompletos.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  const [live, setLive] = useState<IntegrationResult[] | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const loadLive = useCallback(async () => {
    if (isDemo) return;
    setLiveLoading(true); setLiveError(null);
    const r = await IntegrationService.data();
    if (r.ok) setLive(r.value); else setLiveError(r.error);
    setLiveLoading(false);
  }, [isDemo]);
  // Só consulta os serviços externos quando a aba Financeiro é aberta (e uma vez por visita).
  useEffect(() => { if (tab === 'financeiro' && live === null && !liveLoading && !liveError) loadLive(); }, [tab, live, liveLoading, liveError, loadLive]);

  const set = <K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K]) => setFilters(f => ({ ...f, [key]: value }));
  const isDefault = JSON.stringify(filters) === JSON.stringify(DEFAULT_FILTERS);

  const projects = useMemo(() => filterProjects(data.projects, filters), [data.projects, filters]);
  const tasks = useMemo(() => computeTaskMetrics(data, projects, filters), [data, projects, filters]);
  const projectMetrics = useMemo(() => computeProjectMetrics(projects), [projects]);
  const ideaMetrics = useMemo(() => computeIdeaMetrics(data.ideas, filters), [data.ideas, filters]);
  const feedback = useMemo(() => computeFeedbackMetrics(data, projects), [data, projects]);
  const costs = useMemo(() => computeCostMetrics(projects), [projects]);

  const projectName = useMemo(() => new Map(data.projects.map(p => [p.id, p.name])), [data.projects]);
  const periodLabel = PERIODS.find(p => p.key === filters.period)?.label.toLowerCase() ?? '';
  const noProjects = !loading && data.projects.length === 0;

  const phaseSlices = [
    { label: 'Pendentes', value: tasks.pending, color: 'var(--chart-muted)' },
    { label: 'Em execução', value: tasks.inProgress, color: 'var(--chart-1)' },
    { label: 'Concluídas', value: tasks.done, color: 'var(--chart-2)' }
  ];

  return (
    <div className="cx-page animate-fade-in">
      <div className="cx-head">
        <div>
          <h1 className="cx-title">Olá, {user?.name ? user.name.split(' ')[0] : 'Desenvolvedor'}!</h1>
          <p className="cx-sub">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Atividades, projetos, ideias e custos em um só lugar.
          </p>
        </div>
        <div className="cx-actions">
          <button onClick={() => setIsNewProjectOpen(true)} className="btn btn-primary"><Plus className="w-4 h-4" /> Novo Projeto</button>
          <button onClick={() => setIsNewIdeaOpen(true)} className="btn btn-secondary"><Lightbulb className="w-4 h-4" /> Nova Ideia</button>
        </div>
      </div>

      {error && <div className="cx-note cx-note-error" role="alert">{error}</div>}

      <div className="glass-panel dash-filters" role="group" aria-label="Filtros do dashboard">
        <label>Período
          <select className="select" value={filters.period} onChange={e => set('period', e.target.value as PeriodKey)}>
            {PERIODS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </label>
        <label>Projeto
          <select className="select" value={filters.projectId} onChange={e => set('projectId', e.target.value)}>
            <option value="TODOS">Todos os projetos</option>
            {[...data.projects].sort((a, b) => a.name.localeCompare(b.name)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label>Categoria
          <select className="select" value={filters.category} onChange={e => set('category', e.target.value as DashboardFilters['category'])}>
            <option value="TODAS">Todas</option>
            {(['PRODUTO', 'FERRAMENTA', 'ESTUDO', 'PERFIL'] as ProjectCategory[]).map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select>
        </label>
        <label>Status do projeto
          <select className="select" value={filters.status} onChange={e => set('status', e.target.value as DashboardFilters['status'])}>
            <option value="ATIVOS">Ativos</option>
            <option value="TODOS">Todos</option>
            {Object.entries(STATUS_META).sort((a, b) => a[1].order - b[1].order).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        {!isDefault && <button type="button" className="btn btn-ghost btn-sm self-end" onClick={() => setFilters(DEFAULT_FILTERS)}>Limpar filtros</button>}
        <span className="cx-muted self-end ml-auto">{projects.length} de {data.projects.length} projetos</span>
      </div>

      <div className="cx-tabs" role="tablist">
        {([['geral', 'Visão geral', FolderKanban], ['financeiro', 'Financeiro', Wallet]] as const).map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className="cx-tab" onClick={() => setTab(id)}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {loading && <div className="dash-empty flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Carregando…</div>}

      {noProjects && (
        <div className="glass-panel dash-card">
          <h2>Comece criando um projeto</h2>
          <p className="dash-card-sub" style={{ margin: 0 }}>Os gráficos aparecem assim que houver projetos e atividades.</p>
          <div><button onClick={() => setIsNewProjectOpen(true)} className="btn btn-primary btn-sm"><Plus className="w-4 h-4" /> Novo Projeto</button></div>
        </div>
      )}

      {!loading && !noProjects && tab === 'geral' && (
        <>
          <div className="cx-kpis dash-kpis">
            <Kpi label="Pendentes" icon={<CircleDashed className="w-3.5 h-3.5" />} value={tasks.pending} sub="a fazer ou aguardando" />
            <Kpi label="Em execução" icon={<Clock3 className="w-3.5 h-3.5" />} value={tasks.inProgress} sub="em andamento, revisão ou teste" />
            <Kpi label="Concluídas" tone="ok" icon={<CheckCircle2 className="w-3.5 h-3.5" />} value={tasks.done} sub={`${tasks.completion}% de ${tasks.total} atividades`} />
            <Kpi label="Atrasadas" tone={tasks.overdue ? 'warn' : undefined} icon={<AlertTriangle className="w-3.5 h-3.5" />} value={tasks.overdue} sub="prazo vencido e em aberto" />
            <Kpi label="Criadas no período" icon={<Plus className="w-3.5 h-3.5" />} value={tasks.createdInPeriod} sub={`${periodLabel} · ${tasks.doneInPeriod} concluídas`} />
            <Kpi label="Tempo até concluir" icon={<Clock3 className="w-3.5 h-3.5" />}
              value={tasks.leadTime ? formatDays(tasks.leadTime.medianDays) : '—'}
              sub={tasks.leadTime ? `mediana · média ${formatDays(tasks.leadTime.averageDays)} · ${tasks.leadTime.sample} concluídas` : `nenhuma concluída em ${periodLabel}`} />
            <Kpi label="Projetos" icon={<FolderKanban className="w-3.5 h-3.5" />} value={projectMetrics.total} sub={`${projectMetrics.byStatus.find(s => s.status === 'EM_ANDAMENTO')?.count ?? 0} em andamento`} />
            <Kpi label="Ideias" icon={<Lightbulb className="w-3.5 h-3.5" />} value={ideaMetrics.total} sub={`${ideaMetrics.createdInPeriod} novas em ${periodLabel}`} />
            <Kpi label="Bugs e sugestões" tone={feedback.criticalBugs ? 'warn' : undefined} icon={<Bug className="w-3.5 h-3.5" />} value={feedback.openBugs + feedback.openSuggestions} sub={`${feedback.openBugs} bugs (${feedback.criticalBugs} graves) · ${feedback.openSuggestions} sugestões`} />
          </div>

          <div className="dash-grid">
            <section className="glass-panel dash-card dash-col-5" aria-label="Atividades por situação">
              <h2>Atividades por situação</h2>
              {tasks.total === 0
                ? <p className="dash-empty">Nenhuma atividade nos projetos filtrados.</p>
                : <Donut slices={phaseSlices} centerValue={`${tasks.completion}%`} centerLabel="concluído" ariaLabel={`Atividades: ${tasks.pending} pendentes, ${tasks.inProgress} em execução, ${tasks.done} concluídas`} />}
            </section>

            <section className="glass-panel dash-card dash-col-7" aria-label="Atividades criadas e concluídas">
              <h2>Criadas x concluídas</h2>
              <p className="dash-card-sub">{periodLabel}. Importações do catálogo não contam; a conclusão usa a data em que a atividade foi concluída.</p>
              <ColumnChart
                points={tasks.series.map(s => ({ label: s.label, a: s.created, b: s.done }))}
                aLabel="Criadas" bLabel="Concluídas"
                ariaLabel={`Atividades criadas e concluídas, ${periodLabel}: ${tasks.createdInPeriod} criadas e ${tasks.doneInPeriod} concluídas`}
              />
            </section>

            <section className="glass-panel dash-card dash-col-7" aria-label="Atividades por projeto">
              <h2>Atividades por projeto</h2>
              <p className="dash-card-sub">Projetos com mais trabalho em aberto primeiro.</p>
              {tasks.byProject.length === 0 ? <p className="dash-empty">Sem atividades.</p> : (
                <>
                  <p className="cx-muted">Cada barra: pendentes · em execução · concluídas.</p>
                  <ul className="dash-bars">
                    {tasks.byProject.slice(0, 8).map(r => (
                      <li key={r.project.id}>
                        <div className="dash-bar-head">
                          <span className="dash-bar-label"><Link to={`/projects/${r.project.id}`}>{r.project.name}</Link></span>
                          <span className="dash-bar-value">{r.pending} · {r.inProgress} · {r.done}</span>
                        </div>
                        <StackedBar ariaLabel={`${r.project.name}: ${r.pending} pendentes, ${r.inProgress} em execução, ${r.done} concluídas`}
                          segments={[{ label: 'Pendentes', value: r.pending, color: 'var(--chart-muted)' }, { label: 'Em execução', value: r.inProgress, color: 'var(--chart-1)' }, { label: 'Concluídas', value: r.done, color: 'var(--chart-2)' }]} />
                      </li>
                    ))}
                  </ul>
                  {tasks.byProject.length > 8 && <p className="cx-muted">+ {tasks.byProject.length - 8} projetos. Use o filtro de projeto para ver um específico.</p>}
                </>
              )}
            </section>

            <section className="glass-panel dash-card dash-col-5" aria-label="Em aberto por prioridade">
              <h2>Em aberto por prioridade</h2>
              {tasks.pending + tasks.inProgress === 0 ? <p className="dash-empty">Nada em aberto.</p> : (
                <BarList rows={tasks.byPriority.map(p => ({ label: PRIORITY_LABEL[p.priority], value: p.open, color: PRIORITY_COLOR[p.priority] }))} />
              )}
            </section>

            <section className="glass-panel dash-card dash-col-7" aria-label="Precisam de atenção">
              <div className="flex items-center justify-between gap-2">
                <h2>Precisam de atenção</h2>
                <Link to="/atividades" className="cx-link text-xs">Central de Atividades <ArrowRight className="w-3.5 h-3.5" /></Link>
              </div>
              {tasks.attention.length === 0 ? <p className="dash-empty">Nenhuma atividade em aberto.</p> : (
                <ul className="dash-list">
                  {tasks.attention.map(t => {
                    const late = t.dueDate && new Date(t.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);
                    return (
                      <li key={t.id}>
                        <span className="dash-dot" style={{ background: PRIORITY_COLOR[t.priority] }} title={`Prioridade ${PRIORITY_LABEL[t.priority]}`} />
                        <Link to={`/projects/${t.projectId}`}>{t.title}</Link>
                        <span className="cx-muted">{projectName.get(t.projectId)}</span>
                        {t.dueDate && <span className={late ? 'cx-warn' : 'cx-muted'}>{late ? 'Atrasada · ' : ''}{new Date(t.dueDate).toLocaleDateString('pt-BR')}</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="glass-panel dash-card dash-col-5" aria-label="Projetos">
              <div className="flex items-center justify-between gap-2">
                <h2>Projetos por status</h2>
                <Link to="/portfolio" className="cx-link text-xs">Central <ArrowRight className="w-3.5 h-3.5" /></Link>
              </div>
              {projectMetrics.total === 0 ? <p className="dash-empty">Nenhum projeto com esses filtros.</p> : (
                <>
                  <BarList rows={projectMetrics.byStatus.map(s => ({ label: STATUS_META[s.status].label, value: s.count }))} />
                  <p className="dash-section-title">Por categoria</p>
                  <Legend items={projectMetrics.byCategory.map(c => ({ label: CATEGORY_LABEL[c.category], value: c.count }))} />
                </>
              )}
            </section>

            <section className="glass-panel dash-card dash-col-7" aria-label="Ideias">
              <div className="flex items-center justify-between gap-2">
                <h2><Lightbulb className="w-4 h-4" /> Ideias por status</h2>
                <Link to="/ideas" className="cx-link text-xs">Ver ideias <ArrowRight className="w-3.5 h-3.5" /></Link>
              </div>
              {ideaMetrics.total === 0 ? <p className="dash-empty">Nenhuma ideia cadastrada.</p> : (
                <Donut
                  slices={ideaMetrics.byStatus.map(s => ({ label: IDEA_LABEL[s.status], value: s.count }))}
                  centerValue={String(ideaMetrics.total)} centerLabel="ideias"
                  ariaLabel={`Ideias: ${ideaMetrics.byStatus.map(s => `${s.count} ${IDEA_LABEL[s.status].toLowerCase()}`).join(', ')}`}
                />
              )}
            </section>

            <section className="glass-panel dash-card dash-col-5" aria-label="Bugs e sugestões em aberto">
              <h2><Bug className="w-4 h-4" /> Bugs em aberto</h2>
              {feedback.topBugs.length === 0 ? <p className="dash-empty">Nenhum bug em aberto.</p> : (
                <ul className="dash-list">
                  {feedback.topBugs.map(b => (
                    <li key={b.id}>
                      <span className={`cx-chip ${b.severity === 'CRITICA' || b.severity === 'ALTA' ? 'cx-chip-rose' : 'cx-chip-slate'}`}>{b.severity}</span>
                      <Link to={`/projects/${b.projectId}?tab=bugs`}>{b.title}</Link>
                      <span className="cx-muted">{projectName.get(b.projectId)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="cx-muted">{feedback.openSuggestions} sugestões aguardando triagem.</p>
            </section>
          </div>
        </>
      )}

      {!loading && !noProjects && tab === 'financeiro' && (
        <>
          <FinanceLive results={live} loading={liveLoading} error={liveError} demo={Boolean(isDemo)} onRefresh={loadLive} />

          <LedgerPanel demo={Boolean(isDemo)} projects={data.projects.map(p => ({ id: p.id, name: p.name }))} />

          <h2 className="dash-section-title">Custos estimados pelas fichas técnicas dos projetos</h2>
          <div className="cx-kpis">
            <Kpi label="Custo mensal" icon={<Wallet className="w-3.5 h-3.5" />} value={formatBRL(costs.monthly)} sub={`${formatBRL(costs.summary.confirmed)} confirmado · ${formatBRL(costs.summary.estimated)} estimado`} />
            <Kpi label="Custo anual" icon={<Wallet className="w-3.5 h-3.5" />} value={formatBRL(costs.yearly)} sub="mensal x 12" />
            <Kpi label="Confirmado" tone="ok" icon={<CheckCircle2 className="w-3.5 h-3.5" />} value={costs.monthly > 0 ? `${Math.round((costs.summary.confirmed / costs.monthly) * 100)}%` : '—'} sub="do custo vem de fatura ou plano visto" />
            <Kpi label="Custo desconhecido" tone={costs.summary.unknownCount ? 'warn' : undefined} icon={<AlertTriangle className="w-3.5 h-3.5" />} value={costs.summary.unknownCount} sub="itens sem valor: o total real é maior ou igual" />
            <Kpi label="Sem ficha técnica" tone={costs.projectsWithoutProfile ? 'warn' : undefined} icon={<FolderKanban className="w-3.5 h-3.5" />} value={costs.projectsWithoutProfile} sub="projetos fora desta conta" />
          </div>

          <div className="dash-grid">
            <section className="glass-panel dash-card dash-col-5" aria-label="Custo por categoria">
              <h2>Custo mensal por categoria</h2>
              {costs.byCategory.length === 0 ? <p className="dash-empty">Nenhum custo registrado nas fichas técnicas.</p> : (
                <Donut
                  slices={costs.byCategory.map(c => ({ label: INFRA_CATEGORY_LABEL[c.category], value: c.cost }))}
                  centerValue={formatBRL(costs.monthly).replace(/\u00a0/g, ' ')} centerLabel="por mês" format={formatBRL}
                  ariaLabel={`Custo mensal por categoria, total ${formatBRL(costs.monthly)}`}
                />
              )}
            </section>

            <section className="glass-panel dash-card dash-col-7" aria-label="Custo por serviço">
              <h2>Por serviço</h2>
              <p className="dash-card-sub">Quanto cada ferramenta custa por mês e em quantos projetos aparece.</p>
              {costs.byService.length === 0 ? <p className="dash-empty">Sem serviços com custo.</p> : (
                <BarList format={formatBRL} rows={costs.byService.slice(0, 10).map(s => ({ label: `${s.name} · ${s.projects} projeto${s.projects > 1 ? 's' : ''}`, value: s.cost }))} />
              )}
            </section>

            <section className="glass-panel dash-card dash-col-7" aria-label="Custo por projeto">
              <h2>Por projeto</h2>
              {costs.byProject.length === 0 ? <p className="dash-empty">Sem custos por projeto.</p> : (
                <BarList
                  format={formatBRL}
                  rows={costs.byProject.slice(0, 10).map(r => ({ label: r.project.name, value: r.cost, href: `/projects/${r.project.id}?tab=tech` }))}
                  render={r => r.href ? <Link to={r.href}>{r.label}</Link> : r.label}
                />
              )}
            </section>

            <section className="glass-panel dash-card dash-col-5" aria-label="Fontes de dados financeiros">
              <h2><Plug className="w-4 h-4" /> Fontes de dados</h2>
              <ul className="dash-list">
                <li><span className="dash-dot" style={{ background: 'var(--ok-400)' }} /><span className="flex-1">Ficha técnica dos projetos</span><span className="cx-chip cx-chip-emerald">ativa</span></li>
                {(['stripe', 'hostinger', 'netlify'] as const).map(id => {
                  const r = live?.find(x => x.provider === id);
                  return (
                    <li key={id}>
                      <span className="dash-dot" style={{ background: r ? (r.ok ? 'var(--ok-400)' : 'var(--danger-400)') : 'var(--chart-muted)' }} />
                      <span className="flex-1">{PROVIDER_INFO[id].name}</span>
                      {r ? (r.ok ? <span className="cx-chip cx-chip-emerald">conectada</span> : <span className="cx-chip cx-chip-rose">com erro</span>) : <span className="cx-chip cx-chip-slate">{live === null ? '—' : 'não conectada'}</span>}
                    </li>
                  );
                })}
                <li><span className="dash-dot" style={{ background: 'var(--chart-muted)' }} /><span className="flex-1">Firebase / Google Cloud</span><span className="cx-chip cx-chip-slate">manual (ficha técnica)</span></li>
              </ul>
              <p className="cx-muted">Os custos dos gráficos ao lado vêm das fichas técnicas. Receita e assinaturas reais vêm das integrações conectadas (acima).</p>
            </section>
          </div>
        </>
      )}

      <NewProjectModal isOpen={isNewProjectOpen} onClose={() => setIsNewProjectOpen(false)} onCreated={(_p: Project) => { load(); }} />
      <IdeaModal isOpen={isNewIdeaOpen} onClose={() => setIsNewIdeaOpen(false)} onSaved={load} />
    </div>
  );
};
