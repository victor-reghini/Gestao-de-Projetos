import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bug, Clock, ListChecks, MessageSquarePlus, Plus, RefreshCw, Search, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { loadPortfolioData, PortfolioData } from '@/services/portfolioService';
import { BugReportService, ColumnService, SuggestionService, TaskService } from '@/services/dbService';
import { PROJECT_CATALOG } from '@/data/projectCatalog';
import { findCatalogEntry } from '@/utils/catalogPlanner';
import { isDoneColumn } from '@/utils/columnUtils';
import { AssigneeFilter, PRIORITY_CONFIG, firstName, matchesAssignee } from '@/utils/taskUtils';
import { PRIORITY_ORDER, STATUS_META, matchesProjectStatus, ProjectStatusFilter, buildTimeline, formatRelativeDays, isFeedbackOpen, isTaskDone } from '@/utils/portfolioUtils';
import { BugReport, ItemStatus, Project, ProjectColumn, ProjectStatus, Suggestion, Task, TaskPriority } from '@/types';
import { TaskModal } from '@/components/kanban/TaskModal';
import '@/styles/central.css';

type Tab = 'atividades' | 'feedback' | 'linha';
type Situation = 'ABERTAS' | 'ATRASADAS' | 'CONCLUIDAS' | 'TODAS';
type GroupBy = 'PROJETO' | 'PRIORIDADE' | 'ETAPA' | 'NENHUM';
type OrderBy = 'PRIORIDADE' | 'PRAZO' | 'ATUALIZACAO';

const EMPTY: PortfolioData = { projects: [], tasks: [], columns: [], bugs: [], suggestions: [] };
const PRIORITY_CHIP: Record<TaskPriority, string> = { URGENTE: 'cx-chip-rose', ALTA: 'cx-chip-amber', MEDIA: 'cx-chip-blue', BAIXA: 'cx-chip-slate' };
const STATUS_OPTIONS: ItemStatus[] = ['ABERTO', 'EM_ANALISE', 'ACEITO', 'RESOLVIDO', 'REJEITADO'];
const KIND_LABEL = { TAREFA: 'Atividade', BUG: 'Bug', SUGESTAO: 'Sugestão', COMMIT: 'Commit' } as const;
const KIND_CHIP = { TAREFA: 'cx-chip-blue', BUG: 'cx-chip-rose', SUGESTAO: 'cx-chip-violet', COMMIT: 'cx-chip-slate' } as const;

const todayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const formatDue = (due?: string | null) => (due ? new Date(due.length <= 10 ? `${due}T12:00:00` : due).toLocaleDateString('pt-BR') : '');

export const ActivitiesPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<PortfolioData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('atividades');

  const [query, setQuery] = useState('');
  const [projectId, setProjectId] = useState('TODOS');
  const [priority, setPriority] = useState<'TODAS' | TaskPriority>('TODAS');
  const [situation, setSituation] = useState<Situation>('ABERTAS');
  const [group, setGroup] = useState<GroupBy>('PROJETO');
  const [order, setOrder] = useState<OrderBy>('PRIORIDADE');
  const [assignee, setAssignee] = useState<AssigneeFilter>('TODOS');
  const [projectStatus, setProjectStatus] = useState<ProjectStatusFilter>('ATIVOS');

  const [editing, setEditing] = useState<Task | null>(null);
  const [creatingFor, setCreatingFor] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [chosenProject, setChosenProject] = useState('');
  const cached = useRef(new Set<string>());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      cached.current.clear();
      setData(await loadPortfolioData(user?.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as atividades.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  const projectsById = useMemo(() => new Map(data.projects.map(p => [p.id, p])), [data.projects]);
  const columnsById = useMemo(() => new Map(data.columns.map(c => [c.id, c])), [data.columns]);
  const columnsOf = useCallback(
    (id: string) => data.columns.filter(c => c.projectId === id).sort((a, b) => a.position - b.position),
    [data.columns]
  );
  const doneColumnIds = useMemo(() => new Set(data.columns.filter(isDoneColumn).map(c => c.id)), [data.columns]);

  /** O serviço de atividades edita pelo cache local: garante que o projeto está lá antes de gravar. */
  const ensureCached = async (id: string) => {
    if (cached.current.has(id)) return;
    await Promise.all([TaskService.getByProject(id), ColumnService.getByProject(id)]);
    cached.current.add(id);
  };

  const replaceTask = (updated: Task) => setData(d => ({ ...d, tasks: d.tasks.map(t => (t.id === updated.id ? updated : t)) }));

  const mutate = async (task: Task, changes: Partial<Task>) => {
    setError(null);
    try {
      await ensureCached(task.projectId);
      replaceTask(await TaskService.update(task.id, changes, user?.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar a atividade.');
    }
  };

  const toggleDone = (task: Task) => {
    const cols = columnsOf(task.projectId);
    if (isTaskDone(task, doneColumnIds)) {
      const back = cols.find(c => !isDoneColumn(c));
      return mutate(task, { concluded: false, ...(back ? { columnId: back.id } : {}) });
    }
    const done = cols.find(isDoneColumn);
    return mutate(task, { concluded: true, ...(done ? { columnId: done.id } : {}) });
  };

  const moveTo = (task: Task, column: ProjectColumn) => mutate(task, { columnId: column.id, concluded: isDoneColumn(column) });

  const openEdit = async (task: Task) => {
    try { await ensureCached(task.projectId); } catch { /* o modal ainda abre; salvar relata o erro */ }
    setEditing(task);
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = todayStart();
    const list = data.tasks.filter(t => {
      const project = projectsById.get(t.projectId);
      if (!project) return false;
      if (projectId === 'TODOS' && !matchesProjectStatus(project.status, projectStatus)) return false;
      if (projectId !== 'TODOS' && t.projectId !== projectId) return false;
      if (priority !== 'TODAS' && t.priority !== priority) return false;
      if (!matchesAssignee(t, assignee, user?.id)) return false;
      const done = isTaskDone(t, doneColumnIds);
      const late = !done && Boolean(t.dueDate) && new Date(t.dueDate!.length <= 10 ? `${t.dueDate}T12:00:00` : t.dueDate!).getTime() < now;
      if (situation === 'ABERTAS' && done) return false;
      if (situation === 'CONCLUIDAS' && !done) return false;
      if (situation === 'ATRASADAS' && !late) return false;
      if (!q) return true;
      return `${t.title} ${t.description} ${project.name}`.toLowerCase().includes(q);
    });
    const dueTime = (t: Task) => (t.dueDate ? new Date(t.dueDate).getTime() : Number.MAX_SAFE_INTEGER);
    const updated = (t: Task) => new Date(t.updatedAt || t.createdAt).getTime();
    return list.sort((a, b) => {
      if (order === 'PRAZO') return dueTime(a) - dueTime(b) || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (order === 'ATUALIZACAO') return updated(b) - updated(a);
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || dueTime(a) - dueTime(b) || updated(b) - updated(a);
    });
  }, [data.tasks, projectsById, doneColumnIds, query, projectId, priority, situation, order, projectStatus, assignee, user?.id]);

  const groups = useMemo(() => {
    const map = new Map<string, { title: string; items: Task[] }>();
    for (const t of rows) {
      let key = 'todas';
      let title = 'Todas as atividades';
      if (group === 'PROJETO') { key = t.projectId; title = projectsById.get(t.projectId)?.name ?? 'Projeto'; }
      if (group === 'PRIORIDADE') { key = t.priority; title = PRIORITY_CONFIG[t.priority].label; }
      if (group === 'ETAPA') { title = columnsById.get(t.columnId)?.name ?? 'Sem etapa'; key = title.toLowerCase(); }
      const g = map.get(key) ?? { title, items: [] };
      g.items.push(t);
      map.set(key, g);
    }
    const arr = [...map.values()];
    if (group === 'PRIORIDADE') arr.sort((a, b) => Object.values(PRIORITY_CONFIG).findIndex(p => p.label === a.title) - Object.values(PRIORITY_CONFIG).findIndex(p => p.label === b.title));
    else if (group === 'PROJETO') arr.sort((a, b) => b.items.length - a.items.length || a.title.localeCompare(b.title));
    return arr;
  }, [rows, group, projectsById, columnsById]);

  const feedback = useMemo(() => {
    const live = (id: string) => projectsById.get(id)?.status !== 'ARQUIVADO';
    return {
      bugs: data.bugs.filter(b => isFeedbackOpen(b) && live(b.projectId)),
      suggestions: data.suggestions.filter(s => isFeedbackOpen(s) && live(s.projectId))
    };
  }, [data.bugs, data.suggestions, projectsById]);

  const timeline = useMemo(
    () => buildTimeline({
      projects: data.projects.filter(p => p.status !== 'ARQUIVADO'),
      tasks: data.tasks, columns: data.columns, bugs: data.bugs, suggestions: data.suggestions,
      catalogFor: (p: Project) => findCatalogEntry(p, PROJECT_CATALOG)
    }),
    [data]
  );

  const setBugStatus = async (bug: BugReport, status: ItemStatus) => {
    try {
      const updated = await BugReportService.updateStatus(bug.id, status);
      setData(d => ({ ...d, bugs: d.bugs.map(b => (b.id === bug.id ? updated : b)) }));
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível atualizar o bug.'); }
  };
  const setSuggestionStatus = async (item: Suggestion, status: ItemStatus) => {
    try {
      const updated = await SuggestionService.updateStatus(item.id, status);
      setData(d => ({ ...d, suggestions: d.suggestions.map(s => (s.id === item.id ? updated : s)) }));
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível atualizar a sugestão.'); }
  };

  const startNew = () => {
    if (projectId !== 'TODOS') { setCreatingFor(projectId); return; }
    setChosenProject(data.projects.find(p => p.status === 'EM_ANDAMENTO')?.id ?? data.projects[0]?.id ?? '');
    setChoosing(true);
  };

  const openCount = data.tasks.filter(t => projectsById.get(t.projectId)?.status !== 'ARQUIVADO' && !isTaskDone(t, doneColumnIds)).length;
  const selectableProjects = data.projects.filter(p => matchesProjectStatus(p.status, projectStatus) || p.id === projectId);

  return (
    <div className="cx-page animate-fade-in">
      <div className="cx-head">
        <div>
          <h1 className="cx-title">Central de Atividades</h1>
          <p className="cx-sub">As atividades de todos os projetos num lugar só: filtre, conclua, mude de etapa e crie sem trocar de projeto.</p>
        </div>
        <div className="cx-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}><RefreshCw className="w-4 h-4" /> Atualizar</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={startNew} disabled={data.projects.length === 0}><Plus className="w-4 h-4" /> Nova atividade</button>
        </div>
      </div>

      {error && <div className="cx-note cx-note-error">{error}</div>}

      <div className="cx-tabs" role="tablist">
        <button type="button" role="tab" className="cx-tab" aria-selected={tab === 'atividades'} onClick={() => setTab('atividades')}>
          <ListChecks className="w-4 h-4" /> Atividades <span className="cx-count">{openCount}</span>
        </button>
        <button type="button" role="tab" className="cx-tab" aria-selected={tab === 'feedback'} onClick={() => setTab('feedback')}>
          <Bug className="w-4 h-4" /> Bugs & sugestões
          <span className={`cx-count ${feedback.bugs.length ? 'cx-count-warn' : ''}`}>{feedback.bugs.length + feedback.suggestions.length}</span>
        </button>
        <button type="button" role="tab" className="cx-tab" aria-selected={tab === 'linha'} onClick={() => setTab('linha')}>
          <Clock className="w-4 h-4" /> Últimas alterações
        </button>
      </div>

      {tab === 'atividades' && (
        <>
          <div className="cx-toolbar">
            <div className="cx-search">
              <Search />
              <input className="input" placeholder="Buscar atividade ou projeto" value={query} onChange={e => setQuery(e.target.value)} aria-label="Buscar" />
            </div>
            <select className="select" value={projectId} onChange={e => setProjectId(e.target.value)} aria-label="Projeto">
              <option value="TODOS">Todos os projetos</option>
              {selectableProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select className="select" value={situation} onChange={e => setSituation(e.target.value as Situation)} aria-label="Situação">
              <option value="ABERTAS">Abertas</option>
              <option value="ATRASADAS">Atrasadas</option>
              <option value="CONCLUIDAS">Concluídas</option>
              <option value="TODAS">Todas</option>
            </select>
            <select className="select" value={priority} onChange={e => setPriority(e.target.value as typeof priority)} aria-label="Prioridade">
              <option value="TODAS">Qualquer prioridade</option>
              {(Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map(p => <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>)}
            </select>
            <select className="select" value={group} onChange={e => setGroup(e.target.value as GroupBy)} aria-label="Agrupar por">
              <option value="PROJETO">Agrupar por projeto</option>
              <option value="PRIORIDADE">Agrupar por prioridade</option>
              <option value="ETAPA">Agrupar por etapa</option>
              <option value="NENHUM">Sem agrupamento</option>
            </select>
            <select className="select" value={order} onChange={e => setOrder(e.target.value as OrderBy)} aria-label="Ordenar">
              <option value="PRIORIDADE">Ordenar por prioridade</option>
              <option value="PRAZO">Ordenar por prazo</option>
              <option value="ATUALIZACAO">Ordenar por atualização</option>
            </select>
            <select className="select" value={assignee} onChange={e => setAssignee(e.target.value as AssigneeFilter)} aria-label="Responsável">
              <option value="TODOS">Qualquer responsável</option>
              <option value="MINHAS">Minhas atividades</option>
              <option value="SEM_RESPONSAVEL">Sem responsável</option>
            </select>
            <select className="select" aria-label="Status do projeto" value={projectStatus} onChange={e => setProjectStatus(e.target.value as ProjectStatusFilter)}>
              <option value="ATIVOS">Projetos ativos (sem arquivados)</option>
              <option value="TODOS">Todos os status</option>
              {(Object.keys(STATUS_META) as ProjectStatus[]).sort((a, b) => STATUS_META[a].order - STATUS_META[b].order).map(st => (
                <option key={st} value={st}>Projetos: {STATUS_META[st].label}</option>
              ))}
            </select>
            <span className="cx-muted">{rows.length} atividade(s)</span>
          </div>

          {loading && data.tasks.length === 0 ? (
            <div className="cx-empty">Carregando atividades...</div>
          ) : groups.length === 0 ? (
            <div className="glass-panel cx-empty">
              Nenhuma atividade com esses filtros.
              {data.projects.length === 0 && <> Cadastre projetos em <Link to="/portfolio" className="cx-link">Central de Projetos</Link>.</>}
            </div>
          ) : (
            groups.map(g => (
              <div key={g.title} className="cx-group">
                <div className="cx-group-title">{g.title} <span className="cx-count">{g.items.length}</span></div>
                {g.items.map(task => {
                  const project = projectsById.get(task.projectId);
                  const done = isTaskDone(task, doneColumnIds);
                  const cols = columnsOf(task.projectId);
                  const late = !done && Boolean(task.dueDate) && new Date(task.dueDate!.length <= 10 ? `${task.dueDate}T12:00:00` : task.dueDate!).getTime() < todayStart();
                  const validated = /Validação de \d{2}\/\d{2}\/\d{4}/.test(task.description || '');
                  return (
                    <div key={task.id} className={`glass-panel cx-task ${done ? 'cx-task-done' : ''}`}>
                      <input type="checkbox" className="cx-check" checked={done} onChange={() => toggleDone(task)} aria-label={`Concluir ${task.title}`} />
                      <div>
                        <button type="button" className="cx-task-title" onClick={() => openEdit(task)}>{task.title}</button>
                        <div className="cx-task-meta">
                          {group !== 'PROJETO' && project && <Link to={`/projects/${project.id}`} className="cx-link">{project.name}</Link>}
                          <span className={`cx-chip ${PRIORITY_CHIP[task.priority]}`}>{PRIORITY_CONFIG[task.priority].label}</span>
                          {task.assigneeId && <span className="cx-chip cx-chip-slate" title={`Responsável: ${task.assigneeName || ''}`}>@{firstName(task.assigneeName) || 'responsável'}</span>}
                          {task.dueDate && <span className={late ? 'cx-warn' : ''}>{late ? 'Atrasada · ' : 'Prazo '}{formatDue(task.dueDate)}</span>}
                          {validated && <span className="cx-chip cx-chip-violet" title="Criada pela validação dos repositórios; a evidência está na descrição"><Sparkles className="w-3 h-3" /> validada no código</span>}
                          <span>atualizada {formatRelativeDays(task.updatedAt || task.createdAt)}</span>
                        </div>
                      </div>
                      <div className="cx-task-side">
                        {cols.length > 0 && (
                          <select
                            className="select"
                            value={task.columnId}
                            onChange={e => { const c = cols.find(col => col.id === e.target.value); if (c) moveTo(task, c); }}
                            aria-label={`Etapa de ${task.title}`}
                          >
                            {cols.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </>
      )}

      {tab === 'feedback' && (
        <div className="cx-grid-2">
          <div className="cx-group">
            <div className="cx-group-title"><Bug className="w-4 h-4" /> Bugs abertos <span className="cx-count cx-count-warn">{feedback.bugs.length}</span></div>
            {feedback.bugs.length === 0 && <div className="glass-panel cx-empty">Nenhum bug aguardando triagem.</div>}
            {feedback.bugs.map(b => (
              <div key={b.id} className="glass-panel cx-task" style={{ gridTemplateColumns: '1fr auto' }}>
                <div>
                  <div className="cx-task-title" style={{ cursor: 'default' }}>{b.title}</div>
                  <div className="cx-task-meta">
                    <Link to={`/projects/${b.projectId}?tab=bugs`} className="cx-link">{projectsById.get(b.projectId)?.name}</Link>
                    <span className={`cx-chip ${b.severity === 'CRITICA' || b.severity === 'ALTA' ? 'cx-chip-rose' : 'cx-chip-amber'}`}>{b.severity.toLowerCase()}</span>
                    <span>{formatRelativeDays(b.createdAt)}</span>
                  </div>
                </div>
                <select className="select" style={{ fontSize: '0.72rem' }} value={b.status} onChange={e => setBugStatus(b, e.target.value as ItemStatus)} aria-label={`Status de ${b.title}`}>
                  {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.replace('_', ' ').toLowerCase()}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="cx-group">
            <div className="cx-group-title"><MessageSquarePlus className="w-4 h-4" /> Sugestões abertas <span className="cx-count">{feedback.suggestions.length}</span></div>
            {feedback.suggestions.length === 0 && <div className="glass-panel cx-empty">Nenhuma sugestão aguardando triagem.</div>}
            {feedback.suggestions.map(s => (
              <div key={s.id} className="glass-panel cx-task" style={{ gridTemplateColumns: '1fr auto' }}>
                <div>
                  <div className="cx-task-title" style={{ cursor: 'default' }}>{s.title}</div>
                  <div className="cx-task-meta">
                    <Link to={`/projects/${s.projectId}?tab=suggestions`} className="cx-link">{projectsById.get(s.projectId)?.name}</Link>
                    <span>{formatRelativeDays(s.createdAt)}</span>
                  </div>
                </div>
                <select className="select" style={{ fontSize: '0.72rem' }} value={s.status} onChange={e => setSuggestionStatus(s, e.target.value as ItemStatus)} aria-label={`Status de ${s.title}`}>
                  {STATUS_OPTIONS.map(o => <option key={o} value={o}>{o.replace('_', ' ').toLowerCase()}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'linha' && (
        <div className="glass-panel" style={{ padding: '0.5rem 1.1rem' }}>
          <div className="cx-note cx-note-info" style={{ margin: '0.6rem 0' }}>
            Mistura o que mudou no Gestor (atividades, bugs, sugestões) com os últimos commits do GitHub registrados no catálogo.
            Os commits refletem a data da última importação.
          </div>
          <div className="cx-timeline">
            {timeline.map(e => (
              <div key={e.id} className="cx-event">
                <div className="cx-event-when">{formatRelativeDays(e.at)}<br />{new Date(e.at).toLocaleDateString('pt-BR')}</div>
                <div>
                  <div className="cx-event-title">{e.title}</div>
                  <div className="cx-task-meta">
                    <span className={`cx-chip ${KIND_CHIP[e.kind]}`}>{KIND_LABEL[e.kind]}</span>
                    <Link to={`/projects/${e.projectId}`} className="cx-link">{e.projectName}</Link>
                    {e.detail && <span>{e.detail}</span>}
                  </div>
                </div>
              </div>
            ))}
            {timeline.length === 0 && <div className="cx-empty">Sem alterações registradas.</div>}
          </div>
        </div>
      )}

      {choosing && (
        <div className="cx-overlay" role="dialog" aria-modal="true" aria-label="Escolher projeto">
          <div className="cx-modal" style={{ maxWidth: '28rem' }}>
            <div className="cx-modal-head"><h2 className="cx-modal-title">Em qual projeto?</h2></div>
            <select className="select" value={chosenProject} onChange={e => setChosenProject(e.target.value)} aria-label="Projeto da nova atividade">
              {data.projects.filter(p => p.status !== 'ARQUIVADO').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <div className="cx-modal-foot">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setChoosing(false)}>Cancelar</button>
              <button type="button" className="btn btn-primary btn-sm" disabled={!chosenProject} onClick={() => { setChoosing(false); setCreatingFor(chosenProject); }}>Continuar</button>
            </div>
          </div>
        </div>
      )}

      <TaskModal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        projectId={editing?.projectId ?? ''}
        columns={editing ? columnsOf(editing.projectId) : []}
        taskToEdit={editing}
        onSaved={updated => { if (updated) replaceTask(updated); else load(); }}
        onDelete={id => setData(d => ({ ...d, tasks: d.tasks.filter(t => t.id !== id) }))}
      />
      <TaskModal
        isOpen={Boolean(creatingFor)}
        onClose={() => setCreatingFor(null)}
        projectId={creatingFor ?? ''}
        columns={creatingFor ? columnsOf(creatingFor) : []}
        defaultColumnId={creatingFor ? (columnsOf(creatingFor).find(c => !isDoneColumn(c))?.id) : undefined}
        taskToEdit={null}
        onSaved={created => { if (created) setData(d => ({ ...d, tasks: [...d.tasks, created] })); else load(); }}
      />
    </div>
  );
};

export default ActivitiesPage;
