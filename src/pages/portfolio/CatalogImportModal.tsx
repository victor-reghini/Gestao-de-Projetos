import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, DownloadCloud, X, XCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { loadPortfolioData, PortfolioData } from '@/services/portfolioService';
import { applyCatalogImport, ImportItemResult } from '@/services/catalogImportService';
import { CATALOG_SNAPSHOT_DATE, PROJECT_CATALOG } from '@/data/projectCatalog';
import { ImportPlanItem, planCatalogImport, planItem } from '@/utils/catalogPlanner';
import '@/styles/central.css';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onDone: () => void;
}

const ACTION_LABEL: Record<ImportPlanItem['action'], { label: string; chip: string }> = {
  CRIAR: { label: 'Criar', chip: 'cx-chip-blue' },
  COMPLETAR: { label: 'Completar', chip: 'cx-chip-amber' },
  EM_DIA: { label: 'Em dia', chip: 'cx-chip-emerald' }
};

export const CatalogImportModal: React.FC<Props> = ({ isOpen, onClose, onDone }) => {
  const finishRef = useRef<() => void>(() => {});
  const { user } = useAuth();
  const [data, setData] = useState<PortfolioData | null>(null);
  const [items, setItems] = useState<ImportPlanItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showUpToDate, setShowUpToDate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [results, setResults] = useState<ImportItemResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setResults(null);
    setError(null);
    setLoading(true);
    loadPortfolioData(user?.id)
      .then(loaded => {
        if (cancelled) return;
        const plan = planCatalogImport(loaded.projects, loaded.tasks, PROJECT_CATALOG);
        setData(loaded);
        setItems(plan);
        setSelected(new Set(plan.filter(i => i.action !== 'EM_DIA').map(i => i.entry.repo)));
      })
      .catch(err => !cancelled && setError(err instanceof Error ? err.message : 'Falha ao ler os projetos existentes.'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [isOpen, user?.id]);

  const usedProjectIds = useMemo(
    () => new Set(items.map(i => i.existing?.id).filter(Boolean) as string[]),
    [items]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !running) finishRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, running]);

  if (!isOpen) return null;

  const visible = items.filter(i => showUpToDate || i.action !== 'EM_DIA');
  const toApply = items.filter(i => selected.has(i.entry.repo) && i.action !== 'EM_DIA');
  const counts = {
    create: items.filter(i => i.action === 'CRIAR').length,
    complete: items.filter(i => i.action === 'COMPLETAR').length,
    upToDate: items.filter(i => i.action === 'EM_DIA').length,
    tasks: toApply.reduce((n, i) => n + i.newTasks.length, 0)
  };

  const relink = (repo: string, projectId: string) => {
    if (!data) return;
    setItems(prev => prev.map(i => {
      if (i.entry.repo !== repo) return i;
      const project = data.projects.find(p => p.id === projectId);
      return planItem(i.entry, project, data.tasks);
    }));
  };

  const toggle = (repo: string) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(repo)) next.delete(repo); else next.add(repo);
    return next;
  });

  const run = async () => {
    if (!user) { setError('Entre na sua conta para gravar os projetos.'); return; }
    setRunning(true);
    setError(null);
    setProgress([0, toApply.length]);
    try {
      setResults(await applyCatalogImport(toApply, { id: user.id, name: user.name }, (done, total) => setProgress([done, total])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha inesperada durante a importação.');
    } finally {
      setRunning(false);
    }
  };

  const finish = () => { onClose(); if (results) onDone(); };
  finishRef.current = finish;
  const failed = results?.filter(r => !r.ok) ?? [];
  const okCount = results ? results.length - failed.length : 0;

  return (
    <div className="cx-overlay" role="dialog" aria-modal="true" aria-label="Importar projetos do GitHub">
      <div className="cx-modal">
        <div className="cx-modal-head">
          <div>
            <h2 className="cx-modal-title">Importar projetos do GitHub</h2>
            <p className="cx-sub">
              Catálogo gerado em {CATALOG_SNAPSHOT_DATE.split('-').reverse().join('/')} a partir dos {PROJECT_CATALOG.length} repositórios.
              Projetos novos entram <strong>privados</strong>; nos existentes só são preenchidos os campos vazios — nada que você escreveu é sobrescrito.
            </p>
          </div>
          <button type="button" className="cx-icon-btn" onClick={finish} aria-label="Fechar"><X className="w-4 h-4" /></button>
        </div>

        {error && <div className="cx-note cx-note-error">{error}</div>}

        {results ? (
          <>
            <div className={`cx-note ${failed.length ? '' : 'cx-note-info'}`}>
              {okCount} de {results.length} projeto(s) gravado(s) · {results.reduce((n, r) => n + r.tasksCreated, 0)} atividade(s) criada(s)
              {failed.length > 0 && ` · ${failed.length} com erro`}.
            </div>
            <div className="cx-plan-list">
              {results.map(r => (
                <div key={r.repo} className="cx-plan">
                  {r.ok ? <CheckCircle2 className="w-4 h-4 cx-ok" /> : <XCircle className="w-4 h-4 cx-warn" />}
                  <div>
                    <strong>{r.repo}</strong> <span className="cx-muted">{ACTION_LABEL[r.action].label} · {r.tasksCreated} atividade(s)</span>
                    {r.error && <div className="cx-warn">{r.error}</div>}
                  </div>
                </div>
              ))}
            </div>
            <div className="cx-modal-foot">
              <span className="cx-muted">Reabra a importação para tentar de novo os que falharam: o que já foi gravado aparece como “Em dia”.</span>
              <button type="button" className="btn btn-primary btn-sm" onClick={finish}>Concluir</button>
            </div>
          </>
        ) : (
          <>
            {loading ? (
              <div className="cx-empty">Comparando com os projetos já cadastrados...</div>
            ) : (
              <>
                <div className="cx-toolbar">
                  <span className="cx-chip cx-chip-blue">{counts.create} novo(s)</span>
                  <span className="cx-chip cx-chip-amber">{counts.complete} a completar</span>
                  <span className="cx-chip cx-chip-emerald">{counts.upToDate} em dia</span>
                  <span className="cx-chip cx-chip-slate">{counts.tasks} atividade(s) a criar</span>
                  <label className="cx-muted" style={{ marginLeft: 'auto', display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input type="checkbox" checked={showUpToDate} onChange={e => setShowUpToDate(e.target.checked)} /> mostrar os que já estão em dia
                  </label>
                </div>

                <div className="cx-plan-list">
                  {visible.map(item => (
                    <div key={item.entry.repo} className="cx-plan">
                      <input
                        type="checkbox"
                        className="cx-check"
                        checked={selected.has(item.entry.repo) && item.action !== 'EM_DIA'}
                        disabled={item.action === 'EM_DIA'}
                        onChange={() => toggle(item.entry.repo)}
                        aria-label={`Importar ${item.entry.name}`}
                      />
                      <div>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <strong style={{ color: 'var(--text-primary)' }}>{item.entry.name}</strong>
                          <span className={`cx-chip ${ACTION_LABEL[item.action].chip}`}>{ACTION_LABEL[item.action].label}</span>
                          <span className="cx-muted cx-mono">{item.entry.repo}</span>
                        </div>
                        <div className="cx-muted">
                          {item.action === 'EM_DIA'
                            ? 'Nada a preencher.'
                            : item.action === 'CRIAR'
                              ? `Projeto novo (${item.entry.status.toLowerCase().replace('_', ' ')}) com ficha técnica${item.newTasks.length ? ` e ${item.newTasks.length} atividade(s)` : ''}.`
                              : `Vai preencher: ${item.changes.join(', ')}.`}
                        </div>
                        <select
                          className="select"
                          value={item.existing?.id ?? ''}
                          onChange={e => relink(item.entry.repo, e.target.value)}
                          aria-label={`Vincular ${item.entry.name} a um projeto`}
                        >
                          <option value="">Criar como projeto novo</option>
                          {(data?.projects ?? [])
                            .filter(p => p.id === item.existing?.id || !usedProjectIds.has(p.id))
                            .map(p => (
                              <option key={p.id} value={p.id}>
                                Completar o existente: {p.name}{item.existing?.id === p.id && item.matchedBy ? ` (encontrado por ${item.matchedBy.toLowerCase()})` : ''}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {visible.length === 0 && <div className="cx-empty">Tudo em dia: nenhum projeto precisa de importação.</div>}
                </div>

                <div className="cx-modal-foot">
                  <span className="cx-muted">
                    {running ? `Gravando ${progress[0]} de ${progress[1]}...` : `${toApply.length} projeto(s) selecionado(s).`}
                  </span>
                  <div className="cx-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={running}>Cancelar</button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={run} disabled={running || toApply.length === 0}>
                      <DownloadCloud className="w-4 h-4" /> Importar {toApply.length} projeto(s)
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
