import React, { useMemo, useState } from 'react';
import { ExternalLink, GitBranch, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ProjectService } from '@/services/dbService';
import { PROJECT_CATALOG, CATALOG_SNAPSHOT_DATE } from '@/data/projectCatalog';
import { findCatalogEntry } from '@/utils/catalogPlanner';
import { INFRA_CATEGORY_LABEL, formatBRL, formatRelativeDays, summarizeCosts } from '@/utils/portfolioUtils';
import { isValidUrl } from '@/utils/validationUtils';
import { CostConfidence, InfraCategory, InfraItem, Project, ProjectCategory, TechProfile } from '@/types';
import '@/styles/central.css';

interface Props {
  project: Project;
  canEdit: boolean;
  onSaved: (project: Project) => void;
}

const CATEGORIES: Record<ProjectCategory, string> = { PRODUTO: 'Produto', FERRAMENTA: 'Ferramenta', ESTUDO: 'Estudo', PERFIL: 'Perfil' };
const CONFIDENCE: Record<CostConfidence, { label: string; chip: string }> = {
  CONFIRMADO: { label: 'Confirmado', chip: 'cx-chip-emerald' },
  ESTIMADO: { label: 'Estimado', chip: 'cx-chip-amber' },
  DESCONHECIDO: { label: 'A confirmar', chip: 'cx-chip-rose' }
};

const blankProfile = (): TechProfile => ({ category: 'PRODUTO', infra: [], tools: [], reviewedAt: new Date().toISOString().slice(0, 10) });
const newItem = (): InfraItem => ({ id: `infra-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name: '', category: 'HOSPEDAGEM', monthlyCost: 0, confidence: 'DESCONHECIDO' });

/** Aceita só NOME_DA_VARIAVEL: se o usuário colar NOME=valor, o valor é descartado para nunca guardar segredo. */
export function parseEnvNames(text: string): string[] {
  const names = text.split(/[\n,;]+/).map(l => l.split('=')[0].trim().toUpperCase()).filter(n => /^[A-Z][A-Z0-9_]*$/.test(n));
  return [...new Set(names)];
}

const splitList = (text: string) => [...new Set(text.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean))];

export const TechProfileTab: React.FC<Props> = ({ project, canEdit, onSaved }) => {
  const { user } = useAuth();
  const profile = project.techProfile;
  const catalogEntry = useMemo(() => findCatalogEntry(project, PROJECT_CATALOG), [project]);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TechProfile>(profile ?? blankProfile());
  const [toolsText, setToolsText] = useState('');
  const [envText, setEnvText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startEdit = () => {
    const base = profile ?? blankProfile();
    setDraft({ ...base, infra: base.infra.map(i => ({ ...i })) });
    setToolsText((base.tools ?? []).join('\n'));
    setEnvText((base.envVars ?? []).join('\n'));
    setError(null);
    setEditing(true);
  };

  const patchItem = (id: string, changes: Partial<InfraItem>) =>
    setDraft(d => ({ ...d, infra: d.infra.map(i => (i.id === id ? { ...i, ...changes } : i)) }));

  const save = async () => {
    if (draft.productionUrl && !isValidUrl(draft.productionUrl)) { setError('A URL de produção é inválida (use https://...).'); return; }
    if (draft.infra.some(i => !i.name.trim())) { setError('Todo item de infraestrutura precisa de um nome.'); return; }
    if (draft.infra.some(i => !Number.isFinite(i.monthlyCost) || i.monthlyCost < 0)) { setError('O custo mensal precisa ser um número maior ou igual a zero.'); return; }

    const next: TechProfile = {
      ...draft,
      productionUrl: draft.productionUrl?.trim() || undefined,
      hostingSummary: draft.hostingSummary?.trim() || undefined,
      notes: draft.notes?.trim() || undefined,
      infra: draft.infra.map(i => ({ ...i, name: i.name.trim(), plan: i.plan?.trim() || undefined })),
      tools: splitList(toolsText),
      envVars: parseEnvNames(envText),
      reviewedAt: new Date().toISOString().slice(0, 10)
    };
    setSaving(true);
    setError(null);
    try {
      const updated = await ProjectService.update(project.id, { techProfile: next }, user?.id);
      onSaved(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a ficha técnica.');
    } finally {
      setSaving(false);
    }
  };

  const costs = summarizeCosts(profile?.infra);

  if (editing) {
    return (
      <div className="glass-panel cx-card">
        <div className="cx-head">
          <h3>Editar ficha técnica</h3>
          <div className="cx-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)} disabled={saving}><X className="w-4 h-4" /> Cancelar</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving}><Save className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar'}</button>
          </div>
        </div>
        <div className="cx-note">Não registre senhas, tokens ou chaves aqui — apenas os <strong>nomes</strong> das variáveis de ambiente.</div>
        {error && <div className="cx-note cx-note-error">{error}</div>}

        <div className="cx-form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="tp-cat">Categoria</label>
            <select id="tp-cat" className="select" value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value as ProjectCategory })}>
              {(Object.keys(CATEGORIES) as ProjectCategory[]).map(c => <option key={c} value={c}>{CATEGORIES[c]}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="tp-url">URL de produção</label>
            <input id="tp-url" className="input" placeholder="https://..." value={draft.productionUrl ?? ''} onChange={e => setDraft({ ...draft, productionUrl: e.target.value })} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label" htmlFor="tp-host">Onde está hospedado (resumo)</label>
            <input id="tp-host" className="input" placeholder="Ex.: Front na Netlify, banco na Neon" value={draft.hostingSummary ?? ''} onChange={e => setDraft({ ...draft, hostingSummary: e.target.value })} />
          </div>
        </div>

        <div>
          <div className="cx-head" style={{ marginBottom: '0.5rem' }}>
            <h3>Infraestrutura e custos (R$ por mês)</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDraft(d => ({ ...d, infra: [...d.infra, newItem()] }))}><Plus className="w-4 h-4" /> Adicionar item</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {draft.infra.map(item => (
              <div key={item.id} className="cx-infra-row">
                <input className="input" placeholder="Serviço (ex.: Netlify)" aria-label="Serviço" value={item.name} onChange={e => patchItem(item.id, { name: e.target.value })} />
                <select className="select" aria-label="Tipo" value={item.category} onChange={e => patchItem(item.id, { category: e.target.value as InfraCategory })}>
                  {(Object.keys(INFRA_CATEGORY_LABEL) as InfraCategory[]).map(c => <option key={c} value={c}>{INFRA_CATEGORY_LABEL[c]}</option>)}
                </select>
                <input className="input" placeholder="Plano" aria-label="Plano" value={item.plan ?? ''} onChange={e => patchItem(item.id, { plan: e.target.value })} />
                <input className="input" type="number" min={0} step="0.01" aria-label="Custo mensal" value={item.monthlyCost} onChange={e => patchItem(item.id, { monthlyCost: e.target.value === '' ? 0 : Number(e.target.value) })} />
                <select className="select" aria-label="Certeza do custo" value={item.confidence} onChange={e => patchItem(item.id, { confidence: e.target.value as CostConfidence })}>
                  {(Object.keys(CONFIDENCE) as CostConfidence[]).map(c => <option key={c} value={c}>{CONFIDENCE[c].label}</option>)}
                </select>
                <button type="button" className="cx-icon-btn" aria-label={`Remover ${item.name || 'item'}`} onClick={() => setDraft(d => ({ ...d, infra: d.infra.filter(i => i.id !== item.id) }))}><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            {draft.infra.length === 0 && <div className="cx-muted">Nenhum item. Adicione hospedagem, banco de dados, domínio, APIs pagas etc.</div>}
          </div>
        </div>

        <div className="cx-form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="tp-tools">Ferramentas e serviços (um por linha)</label>
            <textarea id="tp-tools" className="textarea" rows={5} value={toolsText} onChange={e => setToolsText(e.target.value)} placeholder={'Stripe\nGitHub Actions\nDocker'} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="tp-env">Variáveis de ambiente — só os nomes</label>
            <textarea id="tp-env" className="textarea" rows={5} value={envText} onChange={e => setEnvText(e.target.value)} placeholder={'DATABASE_URL\nSTRIPE_SECRET_KEY'} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label" htmlFor="tp-notes">Observações</label>
            <textarea id="tp-notes" className="textarea" rows={3} value={draft.notes ?? ''} onChange={e => setDraft({ ...draft, notes: e.target.value })} />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="glass-panel cx-card">
        <h3>Este projeto ainda não tem ficha técnica</h3>
        <p className="cx-muted">
          A ficha reúne onde o projeto está hospedado, quanto custa operá-lo, as ferramentas e as variáveis de ambiente.
          {catalogEntry ? ' Há dados deste repositório no catálogo: use “Importar do GitHub” na Central de Projetos para preenchê-la.' : ' Preencha manualmente.'}
        </p>
        {canEdit && <div><button type="button" className="btn btn-primary btn-sm" onClick={startEdit}><Pencil className="w-4 h-4" /> Preencher ficha técnica</button></div>}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="cx-grid-2">
        <div className="glass-panel cx-card">
          <div className="cx-head">
            <h3>Ficha técnica</h3>
            {canEdit && <button type="button" className="btn btn-secondary btn-sm" onClick={startEdit}><Pencil className="w-4 h-4" /> Editar</button>}
          </div>
          <dl className="cx-kv">
            <dt>Categoria</dt><dd>{CATEGORIES[profile.category]}</dd>
            <dt>Produção</dt>
            <dd>{profile.productionUrl ? <a className="cx-link" href={profile.productionUrl} target="_blank" rel="noreferrer">{profile.productionUrl} <ExternalLink className="w-3 h-3" /></a> : <span className="cx-muted">não informada</span>}</dd>
            <dt>Hospedagem</dt><dd>{profile.hostingSummary || <span className="cx-muted">não informada</span>}</dd>
            <dt>Repositório</dt>
            <dd>{project.repository ? <a className="cx-link cx-mono" href={project.repository.url} target="_blank" rel="noreferrer"><GitBranch className="w-3 h-3" /> {project.repository.owner}/{project.repository.name} · {project.repository.defaultBranch}</a> : <span className="cx-muted">não informado</span>}</dd>
            <dt>Revisada em</dt><dd>{new Date(`${profile.reviewedAt}T12:00:00`).toLocaleDateString('pt-BR')} <span className="cx-muted">({formatRelativeDays(`${profile.reviewedAt}T12:00:00`)})</span></dd>
            {profile.notes && (<><dt>Observações</dt><dd style={{ whiteSpace: 'pre-line' }}>{profile.notes}</dd></>)}
          </dl>
        </div>

        <div className="glass-panel cx-card">
          <h3>Custo de operação</h3>
          <div className="cx-kpis" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div className="cx-kpi"><span className="cx-kpi-label">Por mês</span><span className="cx-kpi-value">{formatBRL(costs.total)}</span></div>
            <div className="cx-kpi"><span className="cx-kpi-label">Por ano</span><span className="cx-kpi-value">{formatBRL(costs.total * 12)}</span></div>
          </div>
          <div className="cx-muted">
            Confirmado {formatBRL(costs.confirmed)} · estimado {formatBRL(costs.estimated)}
            {costs.unknownCount > 0 && <span className="cx-warn"> · {costs.unknownCount} item(ns) sem valor conhecido (o custo real é maior)</span>}
          </div>
        </div>
      </div>

      <div className="glass-panel cx-table-wrap">
        <table className="cx-table" style={{ minWidth: 720 }}>
          <thead><tr><th>Serviço</th><th>Tipo</th><th>Plano</th><th className="cx-num">Custo/mês</th><th>Certeza</th><th>Observações</th></tr></thead>
          <tbody>
            {profile.infra.map(i => (
              <tr key={i.id}>
                <td>{i.url ? <a className="cx-link" href={i.url} target="_blank" rel="noreferrer">{i.name} <ExternalLink className="w-3 h-3" /></a> : <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{i.name}</span>}</td>
                <td>{INFRA_CATEGORY_LABEL[i.category]}</td>
                <td>{i.plan || '—'}</td>
                <td className="cx-num">{i.confidence === 'DESCONHECIDO' ? <span className="cx-muted">a confirmar</span> : formatBRL(i.monthlyCost)}</td>
                <td><span className={`cx-chip ${CONFIDENCE[i.confidence].chip}`}>{CONFIDENCE[i.confidence].label}</span></td>
                <td className="cx-muted" style={{ maxWidth: '24rem' }}>{i.notes}</td>
              </tr>
            ))}
            {profile.infra.length === 0 && <tr><td colSpan={6}><div className="cx-empty">Nenhum item de infraestrutura cadastrado.</div></td></tr>}
          </tbody>
        </table>
      </div>

      <div className="cx-grid-2">
        <div className="glass-panel cx-card">
          <h3>Tecnologias</h3>
          <div className="cx-tags">{(project.technologies ?? []).map(t => <span key={t} className="cx-tech">{t}</span>)}</div>
          {(project.technologies ?? []).length === 0 && <span className="cx-muted">nenhuma cadastrada</span>}
          <h3>Ferramentas e serviços</h3>
          <div className="cx-tags">{profile.tools.map(t => <span key={t} className="cx-tech">{t}</span>)}</div>
          {profile.tools.length === 0 && <span className="cx-muted">nenhuma cadastrada</span>}
          {profile.envVars && profile.envVars.length > 0 && (
            <>
              <h3>Variáveis de ambiente (nomes)</h3>
              <div className="cx-tags">{profile.envVars.map(v => <span key={v} className="cx-tech cx-mono">{v}</span>)}</div>
            </>
          )}
        </div>

        <div className="glass-panel cx-card">
          <h3>Atividade no GitHub</h3>
          {catalogEntry ? (
            <>
              <div className="cx-muted">
                Último commit {formatRelativeDays(catalogEntry.activity.lastCommitAt)} · {catalogEntry.activity.commits30d} commit(s) nos últimos 30 dias
                (levantamento de {CATALOG_SNAPSHOT_DATE.split('-').reverse().join('/')}).
              </div>
              <div className="cx-timeline">
                {catalogEntry.activity.recent.map(c => (
                  <div key={c.sha} className="cx-event" style={{ gridTemplateColumns: '5.5rem 1fr' }}>
                    <div className="cx-event-when">{new Date(c.date).toLocaleDateString('pt-BR')}</div>
                    <div><div className="cx-event-title" style={{ fontWeight: 500 }}>{c.message}</div><span className="cx-muted cx-mono">{c.sha}</span></div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <span className="cx-muted">Sem levantamento do GitHub para este projeto.</span>
          )}
        </div>
      </div>
    </div>
  );
};
