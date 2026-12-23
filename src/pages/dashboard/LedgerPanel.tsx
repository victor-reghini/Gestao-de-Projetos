import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Loader2, Pencil, PiggyBank, Plus, Trash2, X } from 'lucide-react';
import { BarList, ColumnChart } from '@/components/charts/Charts';
import { LedgerService } from '@/services/ledgerService';
import type { LedgerEntry, LedgerInput } from '@/types/ledger';
import { CURRENCIES, KIND_LABEL, LEDGER_TOOLS, RECURRENCE_LABEL, isActive, summarizeLedger, validateLedgerInput } from '@/utils/ledger';
import { money } from './FinanceLive';

const today = () => new Date().toISOString().slice(0, 10);
const dayLabel = (iso?: string | null) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');
const monthLabel = (m: string) => { const [y, mo] = m.split('-'); return `${mo}/${y.slice(2)}`; };

type Draft = { kind: string; name: string; tool: string; amount: string; currency: string; recurrence: string; startDate: string; endDate: string; projectId: string; notes: string };
const emptyDraft = (): Draft => ({ kind: 'cost', name: '', tool: '', amount: '', currency: 'BRL', recurrence: 'monthly', startDate: today(), endDate: '', projectId: '', notes: '' });
const toDraft = (e: LedgerEntry): Draft => ({ kind: e.kind, name: e.name, tool: e.tool, amount: String(e.amount).replace('.', ','), currency: e.currency, recurrence: e.recurrence, startDate: e.startDate, endDate: e.endDate ?? '', projectId: e.projectId ?? '', notes: e.notes ?? '' });

const Field: React.FC<{ id: string; label: string; children: React.ReactNode; hint?: string }> = ({ id, label, children, hint }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-semibold text-slate-300 mb-1">{label}</label>
    {children}
    {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
  </div>
);

const EntryForm: React.FC<{
  initial: Draft; editing: boolean; projects: { id: string; name: string }[]; busy: boolean; error: string | null;
  onSubmit: (input: LedgerInput) => void; onCancel: () => void;
}> = ({ initial, editing, projects, busy, error, onSubmit, onCancel }) => {
  const [d, setD] = useState<Draft>(initial);
  const [localError, setLocalError] = useState<string | null>(null);
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD(prev => ({ ...prev, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateLedgerInput({ ...d, projectId: d.projectId || null, endDate: d.endDate || null });
    if (!v.ok) { setLocalError(v.error); return; }
    setLocalError(null);
    onSubmit(v.value);
  };

  return (
    <form onSubmit={submit} className="glass-panel space-y-3" style={{ padding: '1rem 1.1rem' }} aria-label={editing ? 'Editar lançamento' : 'Novo lançamento'}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">{editing ? 'Editar lançamento' : 'Novo lançamento'}</h3>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} aria-label="Fechar formulário"><X className="w-4 h-4" /></button>
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))' }}>
        <Field id="led-kind" label="Tipo">
          <select id="led-kind" className="select" value={d.kind} onChange={set('kind')}><option value="cost">Custo</option><option value="revenue">Receita</option></select>
        </Field>
        <Field id="led-name" label="Descrição">
          <input id="led-name" className="input" value={d.name} onChange={set('name')} maxLength={120} placeholder="Ex.: Domínio meusite.dev" required />
        </Field>
        <Field id="led-tool" label="Ferramenta">
          <input id="led-tool" className="input" list="led-tools" value={d.tool} onChange={set('tool')} maxLength={60} placeholder="Ex.: Domínio" />
          <datalist id="led-tools">{LEDGER_TOOLS.map(t => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field id="led-amount" label="Valor de cada cobrança">
          <input id="led-amount" className="input" inputMode="decimal" value={d.amount} onChange={set('amount')} placeholder="0,00" required />
        </Field>
        <Field id="led-currency" label="Moeda">
          <select id="led-currency" className="select" value={d.currency} onChange={set('currency')}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field id="led-rec" label="Recorrência">
          <select id="led-rec" className="select" value={d.recurrence} onChange={set('recurrence')}>
            <option value="monthly">Mensal</option><option value="yearly">Anual</option><option value="once">Avulso (uma vez)</option>
          </select>
        </Field>
        <Field id="led-start" label={d.recurrence === 'once' ? 'Data' : 'Primeira cobrança'}>
          <input id="led-start" type="date" className="input" value={d.startDate} onChange={set('startDate')} required />
        </Field>
        {d.recurrence !== 'once' && (
          <Field id="led-end" label="Termina em (opcional)" hint="Preencha ao cancelar; vazio = continua.">
            <input id="led-end" type="date" className="input" value={d.endDate} onChange={set('endDate')} />
          </Field>
        )}
        <Field id="led-project" label="Projeto (opcional)">
          <select id="led-project" className="select" value={d.projectId} onChange={set('projectId')}>
            <option value="">Nenhum / geral</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
      </div>
      <Field id="led-notes" label="Observações (opcional)">
        <textarea id="led-notes" className="input" rows={2} value={d.notes} onChange={set('notes')} maxLength={1000} />
      </Field>
      {(localError || error) && <p role="alert" className="text-xs" style={{ color: 'var(--danger-300)' }}>{localError || error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Salvando…</> : editing ? 'Salvar alterações' : 'Adicionar'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
};

/** Custos e receitas lançados à mão: Firebase/Google Cloud, domínios e tudo que não tem API. */
export const LedgerPanel: React.FC<{ demo: boolean; projects: { id: string; name: string }[] }> = ({ demo, projects }) => {
  const [entries, setEntries] = useState<LedgerEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<LedgerEntry | 'new' | null>(null);
  const [filter, setFilter] = useState<'all' | 'cost' | 'revenue'>('all');

  const load = useCallback(async () => {
    const r = await LedgerService.list(demo);
    if (r.ok) { setEntries(r.value); setError(null); } else setError(r.error);
  }, [demo]);
  useEffect(() => { load(); }, [load]);

  const summaries = useMemo(() => summarizeLedger(entries ?? []), [entries]);
  const main = summaries[0];
  const projectName = useMemo(() => new Map(projects.map(p => [p.id, p.name])), [projects]);
  const now = new Date();
  const shown = (entries ?? []).filter(e => filter === 'all' || e.kind === filter);

  const save = async (input: LedgerInput) => {
    setBusy(true); setFormError(null);
    const r = editing && editing !== 'new' ? await LedgerService.update(demo, editing.id, input) : await LedgerService.create(demo, input);
    setBusy(false);
    if (!r.ok) { setFormError(r.error); return; }
    setEditing(null);
    load();
  };

  const remove = async (e: LedgerEntry) => {
    if (!window.confirm(`Excluir "${e.name}"? Os totais passados deixam de incluir este lançamento.`)) return;
    const r = await LedgerService.remove(demo, e.id);
    if (!r.ok) { setError(r.error); return; }
    load();
  };

  return (
    <section aria-labelledby="ledger-title" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 id="ledger-title" className="dash-section-title flex items-center gap-1.5" style={{ margin: 0 }}><PiggyBank className="w-3.5 h-3.5" />Registro manual de custos e receitas</h2>
        {!editing && <button type="button" className="btn btn-primary btn-sm" onClick={() => { setFormError(null); setEditing('new'); }}><Plus className="w-3.5 h-3.5" /> Novo lançamento</button>}
      </div>
      <p className="cx-muted" style={{ margin: 0 }}>
        Para o que não tem API: Firebase/Google Cloud, domínios, assinaturas avulsas, receitas fora da Stripe.
        {demo ? ' No modo demonstração os lançamentos ficam só neste navegador.' : ' Só você vê estes valores.'}
        {' '}Não lance aqui o que já vem das integrações acima, para não contar duas vezes.
      </p>

      {error && <p role="alert" className="cx-note cx-note-error">{error}</p>}

      {editing && (
        <EntryForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? emptyDraft() : toDraft(editing)} editing={editing !== 'new'}
          projects={projects} busy={busy} error={formError} onSubmit={save} onCancel={() => setEditing(null)}
        />
      )}

      {!entries && !error && <p className="dash-empty">Carregando…</p>}
      {entries && entries.length === 0 && !editing && <p className="dash-empty">Nenhum lançamento ainda. Clique em “Novo lançamento” para anotar, por exemplo, a fatura do Firebase ou a renovação de um domínio.</p>}

      {main && (
        <>
          <div className="cx-kpis cx-kpis-money">
            <div className="glass-panel cx-kpi"><span className="cx-kpi-label">Custo recorrente / mês</span><span className="cx-kpi-value">{money(main.monthlyCost, main.currency)}</span><span className="cx-kpi-sub">anuais ÷ 12 · avulsos não entram</span></div>
            <div className="glass-panel cx-kpi"><span className="cx-kpi-label">Receita recorrente / mês</span><span className="cx-kpi-value">{money(main.monthlyRevenue, main.currency)}</span><span className="cx-kpi-sub">lançamentos em vigor</span></div>
            <div className="glass-panel cx-kpi"><span className="cx-kpi-label">Resultado / mês</span><span className="cx-kpi-value" style={{ color: main.monthlyNet < 0 ? 'var(--danger-300)' : undefined }}>{money(main.monthlyNet, main.currency)}</span><span className="cx-kpi-sub">receita − custo</span></div>
            <div className="glass-panel cx-kpi"><span className="cx-kpi-label">Últimos 12 meses</span><span className="cx-kpi-value">{money(main.last12Revenue - main.last12Cost, main.currency)}</span><span className="cx-kpi-sub">custo {money(main.last12Cost, main.currency)} · receita {money(main.last12Revenue, main.currency)}</span></div>
          </div>
          {summaries.length > 1 && (
            <p className="cx-muted" style={{ margin: 0 }}>Outras moedas (não somadas):{' '}
              {summaries.slice(1).map(s => `${s.currency}: custo ${money(s.monthlyCost, s.currency)}/mês, receita ${money(s.monthlyRevenue, s.currency)}/mês`).join(' · ')}
            </p>
          )}

          <div className="dash-grid">
            <section className="glass-panel dash-card dash-col-7" aria-label="Lançado por mês">
              <h2>Lançado por mês ({main.currency})</h2>
              <ColumnChart
                points={main.months.map(m => ({ label: monthLabel(m.month), a: m.cost, b: m.revenue }))}
                aLabel="Custo" bLabel="Receita" aColor="var(--chart-7)" bColor="var(--chart-2)" format={n => money(n, main.currency)}
                ariaLabel={`Custos e receitas lançados por mês em ${main.currency}; 12 meses: custo ${money(main.last12Cost, main.currency)}, receita ${money(main.last12Revenue, main.currency)}`}
              />
            </section>
            <section className="glass-panel dash-card dash-col-5" aria-label="Custo por ferramenta">
              <h2>Custo mensal por ferramenta</h2>
              {main.byTool.length === 0 ? <p className="dash-empty">Sem custos recorrentes em vigor.</p> : <BarList format={n => money(n, main.currency)} rows={main.byTool.slice(0, 8).map(t => ({ label: t.tool, value: t.monthly }))} />}
              {main.upcoming.length > 0 && (
                <>
                  <h2 style={{ marginTop: '1.1rem' }}><CalendarClock className="inline w-3.5 h-3.5 mr-1" />Próximos 60 dias</h2>
                  <ul className="dash-attention" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {main.upcoming.slice(0, 6).map(({ entry, date }) => (
                      <li key={entry.id} className="flex items-center justify-between gap-2 text-xs py-1">
                        <span>{dayLabel(date)} · {entry.name}</span>
                        <span className="cx-muted">{entry.kind === 'cost' ? '−' : '+'}{money(entry.amount, entry.currency)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>
        </>
      )}

      {entries && entries.length > 0 && (
        <section className="glass-panel dash-card" aria-label="Lançamentos">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2>Lançamentos</h2>
            <select className="select" style={{ width: 'auto' }} aria-label="Filtrar lançamentos" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
              <option value="all">Todos</option><option value="cost">Só custos</option><option value="revenue">Só receitas</option>
            </select>
          </div>
          <div className="cx-table-wrap">
            <table className="cx-table" style={{ minWidth: 680 }}>
              <thead><tr><th>Descrição</th><th>Tipo</th><th className="cx-num">Valor</th><th>Recorrência</th><th>Desde</th><th aria-label="Ações" /></tr></thead>
              <tbody>
                {shown.map(e => {
                  const ended = e.recurrence !== 'once' && !isActive(e, now);
                  return (
                    <tr key={e.id} style={ended ? { opacity: 0.6 } : undefined}>
                      <td><span className="cx-name">{e.name}</span><div className="cx-muted">{[e.tool, e.projectId ? projectName.get(e.projectId) : null].filter(Boolean).join(' · ')}</div></td>
                      <td><span className={`cx-chip ${e.kind === 'cost' ? 'cx-chip-rose' : 'cx-chip-emerald'}`}>{KIND_LABEL[e.kind]}</span></td>
                      <td className="cx-num">{money(e.amount, e.currency)}</td>
                      <td>{RECURRENCE_LABEL[e.recurrence]}{e.endDate ? ` · até ${dayLabel(e.endDate)}` : ''}{ended ? ' · encerrado' : ''}</td>
                      <td>{dayLabel(e.startDate)}</td>
                      <td className="cx-num" style={{ whiteSpace: 'nowrap' }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setFormError(null); setEditing(e); }} aria-label={`Editar ${e.name}`}><Pencil className="w-4 h-4" /></button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(e)} aria-label={`Excluir ${e.name}`}><Trash2 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </section>
  );
};
