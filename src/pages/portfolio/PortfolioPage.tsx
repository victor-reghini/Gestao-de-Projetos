import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  Cpu,
  DownloadCloud,
  FolderKanban,
  GitBranch,
  Globe,
  RefreshCw,
  Search,
  Wallet
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { loadPortfolioData, PortfolioData } from '@/services/portfolioService';
import { PROJECT_CATALOG } from '@/data/projectCatalog';
import { findCatalogEntry } from '@/utils/catalogPlanner';
import {
  INFRA_CATEGORY_LABEL,
  ProjectRollup,
  STATUS_META,
  formatBRL,
  formatRelativeDays,
  groupInfraByService,
  rollupProject,
  summarizeCosts,
  summarizePortfolioCosts
} from '@/utils/portfolioUtils';
import { Project, ProjectCategory, ProjectStatus } from '@/types';
import { CatalogImportModal } from './CatalogImportModal';
import '@/styles/central.css';

type Tab = 'projetos' | 'infra' | 'stack';
type SortKey = 'recente' | 'pendencias' | 'nome' | 'custo';

const CATEGORY_LABEL: Record<ProjectCategory, string> = {
  PRODUTO: 'Produto',
  FERRAMENTA: 'Ferramenta',
  ESTUDO: 'Estudo',
  PERFIL: 'Perfil'
};

const STATUS_CHIP: Record<ProjectStatus, string> = {
  EM_ANDAMENTO: 'cx-chip-blue',
  PLANEJAMENTO: 'cx-chip-violet',
  PAUSADO: 'cx-chip-amber',
  CONCLUIDO: 'cx-chip-emerald',
  ARQUIVADO: 'cx-chip-slate'
};

const EMPTY: PortfolioData = { projects: [], tasks: [], columns: [], bugs: [], suggestions: [] };

function hostingLabel(project: Project): string {
  const profile = project.techProfile;
  if (!profile) return '';
  const host = profile.infra.find(i => i.category === 'HOSPEDAGEM');
  return host?.name ?? '';
}

export const PortfolioPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<PortfolioData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('projetos');
  const [importOpen, setImportOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'TODOS' | 'ATIVOS' | ProjectStatus>('ATIVOS');
  const [category, setCategory] = useState<'TODAS' | ProjectCategory>('TODAS');
  const [host, setHost] = useState('TODAS');
  const [sort, setSort] = useState<SortKey>('recente');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadPortfolioData(user?.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os projetos.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  const rollups: ProjectRollup[] = useMemo(
    () => data.projects.map(p => rollupProject(p, data.tasks, data.columns, data.bugs, data.suggestions, findCatalogEntry(p, PROJECT_CATALOG))),
    [data]
  );

  const hostOptions = useMemo(
    () => [...new Set(data.projects.map(hostingLabel).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [data.projects]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rollups.filter(r => {
      const p = r.project;
      if (status === 'ATIVOS' && (p.status === 'ARQUIVADO' || p.status === 'CONCLUIDO')) return false;
      if (status !== 'ATIVOS' && status !== 'TODOS' && p.status !== status) return false;
      if (category !== 'TODAS' && p.techProfile?.category !== category) return false;
      if (host === 'SEM_FICHA' && p.techProfile) return false;
      if (host !== 'TODAS' && host !== 'SEM_FICHA' && hostingLabel(p) !== host) return false;
      if (!q) return true;
      const haystack = [p.name, p.shortDescription, ...(p.technologies ?? []), ...(p.techProfile?.tools ?? []), hostingLabel(p)].join(' ').toLowerCase();
      return haystack.includes(q);
    });
    const byRecent = (r: ProjectRollup) => (r.lastChangeAt ? new Date(r.lastChangeAt).getTime() : 0);
    const cost = (r: ProjectRollup) => summarizeCosts(r.project.techProfile?.infra).total;
    return list.sort((a, b) => {
      if (sort === 'nome') return a.project.name.localeCompare(b.project.name);
      if (sort === 'pendencias') return b.pending - a.pending || byRecent(b) - byRecent(a);
      if (sort === 'custo') return cost(b) - cost(a);
      return byRecent(b) - byRecent(a);
    });
  }, [rollups, query, status, category, host, sort]);

  const live = rollups.filter(r => r.project.status !== 'ARQUIVADO');
  const active = live.filter(r => r.project.status === 'EM_ANDAMENTO' || r.project.status === 'PLANEJAMENTO');
  const openTasks = live.reduce((n, r) => n + r.open, 0);
  const overdue = live.reduce((n, r) => n + r.overdue, 0);
  const feedback = live.reduce((n, r) => n + r.openBugs + r.openSuggestions, 0);
  const withoutProfile = data.projects.filter(p => p.status !== 'ARQUIVADO' && !p.techProfile).length;
  const costs = summarizePortfolioCosts(data.projects);

  const techCounts = useMemo(() => {
    const count = (pick: (p: Project) => string[]) => {
      const map = new Map<string, number>();
      for (const p of data.projects) {
        if (p.status === 'ARQUIVADO') continue;
        for (const item of new Set(pick(p))) map.set(item, (map.get(item) ?? 0) + 1);
      }
      return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    return { tech: count(p => p.technologies ?? []), tools: count(p => p.techProfile?.tools ?? []) };
  }, [data.projects]);

  const services = useMemo(() => groupInfraByService(data.projects), [data.projects]);
  const costByProject = useMemo(
    () => data.projects
      .filter(p => p.status !== 'ARQUIVADO' && p.techProfile)
      .map(p => ({ project: p, summary: summarizeCosts(p.techProfile?.infra) }))
      .sort((a, b) => b.summary.total - a.summary.total || a.project.name.localeCompare(b.project.name)),
    [data.projects]
  );

  const searchFor = (term: string) => { setQuery(term); setStatus('TODOS'); setTab('projetos'); };

  return (
    <div className="cx-page animate-fade-in">
      <div className="cx-head">
        <div>
          <h1 className="cx-title">Central de Projetos</h1>
          <p className="cx-sub">
            Todos os projetos em um só lugar: situação, últimas alterações, pendências, onde estão hospedados,
            o que usam e quanto custam para operar.
          </p>
        </div>
        <div className="cx-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
            <RefreshCw className="w-4 h-4" /> Atualizar
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setImportOpen(true)}>
            <DownloadCloud className="w-4 h-4" /> Importar do GitHub
          </button>
        </div>
      </div>

      {error && <div className="cx-note cx-note-error">{error}</div>}

      <div className="cx-kpis">
        <div className="glass-panel cx-kpi">
          <span className="cx-kpi-label">Projetos ativos</span>
          <span className="cx-kpi-value">{active.length}</span>
          <span className="cx-kpi-sub">de {live.length} (sem arquivados)</span>
        </div>
        <div className="glass-panel cx-kpi">
          <span className="cx-kpi-label">Atividades abertas</span>
          <span className="cx-kpi-value">{openTasks}</span>
          <span className="cx-kpi-sub"><Link to="/atividades" className="cx-link">Abrir Central de Atividades</Link></span>
        </div>
        <div className={`glass-panel cx-kpi ${overdue > 0 ? 'cx-kpi-warn' : 'cx-kpi-ok'}`}>
          <span className="cx-kpi-label">Atrasadas</span>
          <span className="cx-kpi-value">{overdue}</span>
          <span className="cx-kpi-sub">com prazo vencido</span>
        </div>
        <div className="glass-panel cx-kpi">
          <span className="cx-kpi-label">Bugs & sugestões</span>
          <span className="cx-kpi-value">{feedback}</span>
          <span className="cx-kpi-sub">aguardando triagem</span>
        </div>
        <div className="glass-panel cx-kpi">
          <span className="cx-kpi-label">Custo mensal</span>
          <span className="cx-kpi-value">{formatBRL(costs.total)}</span>
          <span className="cx-kpi-sub">{costs.unknownCount > 0 ? `+ ${costs.unknownCount} item(ns) sem valor conhecido` : 'todos os itens com valor'}</span>
        </div>
        <div className={`glass-panel cx-kpi ${withoutProfile > 0 ? 'cx-kpi-warn' : ''}`}>
          <span className="cx-kpi-label">Sem ficha técnica</span>
          <span className="cx-kpi-value">{withoutProfile}</span>
          <span className="cx-kpi-sub">{withoutProfile > 0 ? 'use "Importar do GitHub"' : 'portfólio completo'}</span>
        </div>
      </div>

      <div className="cx-tabs" role="tablist">
        {([['projetos', 'Projetos', FolderKanban], ['infra', 'Infraestrutura & custos', Wallet], ['stack', 'Tecnologias', Cpu]] as const).map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className="cx-tab" onClick={() => setTab(id)}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {loading && data.projects.length === 0 ? (
        <div className="cx-empty">Carregando projetos...</div>
      ) : data.projects.length === 0 ? (
        <div className="glass-panel cx-empty">
          <Boxes className="w-10 h-10" style={{ margin: '0 auto 0.75rem', opacity: 0.5 }} />
          <p>Nenhum projeto cadastrado ainda.</p>
          <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setImportOpen(true)}>
            <DownloadCloud className="w-4 h-4" /> Importar projetos do GitHub
          </button>
        </div>
      ) : null}

      {tab === 'projetos' && data.projects.length > 0 && (
        <>
          <div className="cx-toolbar">
            <div className="cx-search">
              <Search />
              <input className="input" placeholder="Buscar projeto, tecnologia ou serviço" value={query} onChange={e => setQuery(e.target.value)} aria-label="Buscar" />
            </div>
            <select className="select" value={status} onChange={e => setStatus(e.target.value as typeof status)} aria-label="Status">
              <option value="ATIVOS">Ativos (sem concluídos/arquivados)</option>
              <option value="TODOS">Todos os status</option>
              {(Object.keys(STATUS_META) as ProjectStatus[]).map(s => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
            </select>
            <select className="select" value={category} onChange={e => setCategory(e.target.value as typeof category)} aria-label="Categoria">
              <option value="TODAS">Todas as categorias</option>
              {(Object.keys(CATEGORY_LABEL) as ProjectCategory[]).map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
            </select>
            <select className="select" value={host} onChange={e => setHost(e.target.value)} aria-label="Hospedagem">
              <option value="TODAS">Qualquer hospedagem</option>
              {hostOptions.map(h => <option key={h} value={h}>{h}</option>)}
              <option value="SEM_FICHA">Sem ficha técnica</option>
            </select>
            <select className="select" value={sort} onChange={e => setSort(e.target.value as SortKey)} aria-label="Ordenar">
              <option value="recente">Mais recentes</option>
              <option value="pendencias">Mais pendências</option>
              <option value="custo">Maior custo</option>
              <option value="nome">Nome (A–Z)</option>
            </select>
            <span className="cx-muted">{filtered.length} de {data.projects.length} projetos</span>
          </div>

          <div className="glass-panel cx-table-wrap">
            <table className="cx-table">
              <thead>
                <tr>
                  <th>Projeto</th>
                  <th>Status</th>
                  <th>Última alteração</th>
                  <th>Pendências</th>
                  <th>Progresso</th>
                  <th>Hospedagem</th>
                  <th className="cx-num">Custo/mês</th>
                  <th>Acesso</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => {
                  const p = r.project;
                  const cost = summarizeCosts(p.techProfile?.infra);
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/projects/${p.id}`} className="cx-name">{p.name}</Link>
                        {p.techProfile && <span className="cx-muted"> · {CATEGORY_LABEL[p.techProfile.category]}</span>}
                        <div className="cx-desc">{p.shortDescription || p.description}</div>
                      </td>
                      <td><span className={`cx-chip ${STATUS_CHIP[p.status]}`}>{STATUS_META[p.status].label}</span></td>
                      <td>
                        <div>{formatRelativeDays(r.lastChangeAt)}</div>
                        <div className="cx-muted">{r.lastChangeSource === 'GITHUB' ? 'commit no GitHub' : r.lastChangeSource === 'GESTOR' ? 'no Gestor' : ''}</div>
                      </td>
                      <td>
                        <div>{r.open} atividade(s)</div>
                        <div className="cx-muted">
                          {r.openBugs} bug(s) · {r.openSuggestions} sugestão(ões)
                        </div>
                        {r.overdue > 0 && <div className="cx-warn"><AlertTriangle className="w-3 h-3" style={{ display: 'inline' }} /> {r.overdue} atrasada(s)</div>}
                      </td>
                      <td>
                        <div className="cx-progress" title={`${r.done} de ${r.total} concluídas`}><span style={{ width: `${r.progress}%` }} /></div>
                        <div className="cx-muted">{r.total > 0 ? `${r.progress}% · ${r.done}/${r.total}` : 'sem atividades'}</div>
                      </td>
                      <td>
                        {p.techProfile ? (
                          <>
                            <div>{hostingLabel(p) || '—'}</div>
                            <div className="cx-muted">{(p.technologies ?? []).slice(0, 3).join(' · ')}</div>
                          </>
                        ) : (
                          <Link to={`/projects/${p.id}?tab=tech`} className="cx-chip cx-chip-amber">Sem ficha técnica</Link>
                        )}
                      </td>
                      <td className="cx-num">
                        {p.techProfile ? (
                          <>
                            <div>{formatBRL(cost.total)}</div>
                            {cost.unknownCount > 0 && <div className="cx-muted">+{cost.unknownCount} a confirmar</div>}
                          </>
                        ) : '—'}
                      </td>
                      <td>
                        <div className="cx-row-actions">
                          <Link to={`/projects/${p.id}`} className="cx-icon-btn" title="Kanban e gestão"><FolderKanban className="w-4 h-4" /></Link>
                          <Link to={`/projects/${p.id}?tab=tech`} className="cx-icon-btn" title="Infra e tecnologia"><Cpu className="w-4 h-4" /></Link>
                          {p.repository && <a href={p.repository.url} target="_blank" rel="noreferrer" className="cx-icon-btn" title="Repositório"><GitBranch className="w-4 h-4" /></a>}
                          {p.techProfile?.productionUrl && <a href={p.techProfile.productionUrl} target="_blank" rel="noreferrer" className="cx-icon-btn" title="Abrir produção"><Globe className="w-4 h-4" /></a>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={8}><div className="cx-empty">Nenhum projeto com esses filtros.</div></td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'infra' && data.projects.length > 0 && (
        <>
          <div className="cx-note cx-note-info">
            Valores em reais por mês. <strong>Estimado</strong> = plano presumido a partir do repositório (ex.: gratuito);
            <strong> a confirmar</strong> = sem valor conhecido. Confirme nas faturas e ajuste na aba “Infra &amp; Tecnologia” de cada projeto.
            Projetos arquivados ficam fora da soma.
          </div>
          <div className="cx-kpis">
            <div className="glass-panel cx-kpi"><span className="cx-kpi-label">Total mensal</span><span className="cx-kpi-value">{formatBRL(costs.total)}</span><span className="cx-kpi-sub">soma dos itens com valor</span></div>
            <div className="glass-panel cx-kpi"><span className="cx-kpi-label">Confirmado</span><span className="cx-kpi-value">{formatBRL(costs.confirmed)}</span><span className="cx-kpi-sub">valor visto em fatura/plano</span></div>
            <div className="glass-panel cx-kpi"><span className="cx-kpi-label">Estimado</span><span className="cx-kpi-value">{formatBRL(costs.estimated)}</span><span className="cx-kpi-sub">plano presumido</span></div>
            <div className={`glass-panel cx-kpi ${costs.unknownCount > 0 ? 'cx-kpi-warn' : 'cx-kpi-ok'}`}><span className="cx-kpi-label">A confirmar</span><span className="cx-kpi-value">{costs.unknownCount}</span><span className="cx-kpi-sub">itens sem valor conhecido</span></div>
          </div>

          <div className="cx-grid-2">
            <div className="glass-panel cx-table-wrap">
              <table className="cx-table" style={{ minWidth: 0 }}>
                <thead><tr><th>Serviço</th><th>Tipo</th><th>Projetos</th><th className="cx-num">Custo/mês</th></tr></thead>
                <tbody>
                  {services.map(s => (
                    <tr key={s.name}>
                      <td className="cx-name" style={{ color: 'var(--text-primary)' }}>{s.name}</td>
                      <td>{INFRA_CATEGORY_LABEL[s.category]}</td>
                      <td title={s.projects.join(', ')}>{s.projects.length}</td>
                      <td className="cx-num">{formatBRL(s.cost)}</td>
                    </tr>
                  ))}
                  {services.length === 0 && <tr><td colSpan={4}><div className="cx-empty">Nenhum serviço cadastrado.</div></td></tr>}
                </tbody>
              </table>
            </div>
            <div className="glass-panel cx-table-wrap">
              <table className="cx-table" style={{ minWidth: 0 }}>
                <thead><tr><th>Projeto</th><th>Itens</th><th className="cx-num">Custo/mês</th></tr></thead>
                <tbody>
                  {costByProject.map(({ project, summary }) => (
                    <tr key={project.id}>
                      <td><Link to={`/projects/${project.id}?tab=tech`} className="cx-name">{project.name}</Link></td>
                      <td>{project.techProfile?.infra.length ?? 0}{summary.unknownCount > 0 && <span className="cx-muted"> · {summary.unknownCount} a confirmar</span>}</td>
                      <td className="cx-num">{formatBRL(summary.total)}</td>
                    </tr>
                  ))}
                  {costByProject.length === 0 && <tr><td colSpan={3}><div className="cx-empty">Nenhuma ficha técnica cadastrada.</div></td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'stack' && data.projects.length > 0 && (
        <div className="cx-grid-2">
          <div className="glass-panel cx-card">
            <h3>Linguagens e frameworks</h3>
            <div className="cx-tags">
              {techCounts.tech.map(([name, n]) => (
                <button key={name} type="button" className="cx-tech" style={{ border: 0, cursor: 'pointer' }} onClick={() => searchFor(name)} title={`Ver projetos com ${name}`}>{name} · {n}</button>
              ))}
            </div>
          </div>
          <div className="glass-panel cx-card">
            <h3>Serviços e ferramentas</h3>
            <div className="cx-tags">
              {techCounts.tools.map(([name, n]) => (
                <button key={name} type="button" className="cx-tech" style={{ border: 0, cursor: 'pointer' }} onClick={() => searchFor(name)} title={`Ver projetos com ${name}`}>{name} · {n}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      <CatalogImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onDone={load}
      />
    </div>
  );
};

export default PortfolioPage;
