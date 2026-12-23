import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Plug, RefreshCw, Wallet } from 'lucide-react';
import { ColumnChart } from '@/components/charts/Charts';
import { PROVIDER_INFO } from '@/data/integrationProviders';
import type { HostingerSummary, IntegrationResult, NetlifySummary, StripeSummary } from '@/types/integrations';

export const money = (value: number, currency: string) => {
  try { return value.toLocaleString('pt-BR', { style: 'currency', currency }); } catch { return `${currency} ${value.toFixed(2)}`; }
};
const monthLabel = (m: string) => { const [y, mo] = m.split('-'); return `${mo}/${y.slice(2)}`; };
const dateLabel = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');

const STATUS_LABEL: Record<string, string> = { active: 'Ativa', paused: 'Pausada', cancelled: 'Cancelada', not_renewing: 'Não renova', transferred: 'Transferida', in_trial: 'Em teste', future: 'Futura' };

const UsageBar: React.FC<{ label: string; used: number; included?: number; hint?: string }> = ({ label, used, included, hint }) => {
  const pct = included ? Math.min(100, (used / included) * 100) : null;
  const color = pct === null ? 'var(--chart-1)' : pct >= 90 ? 'var(--danger-400)' : pct >= 70 ? 'var(--chart-3)' : 'var(--chart-2)';
  return (
    <div title={hint}>
      <div className="dash-bar-head"><span className="dash-bar-label">{label}</span><span className="dash-bar-value">{used}{included ? ` / ${included}` : ''}</span></div>
      {pct !== null && <div className="dash-bar-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={included} aria-valuenow={used}><span style={{ width: `${Math.max(pct, used > 0 ? 2 : 0)}%`, background: color }} /></div>}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string; sub?: string }> = ({ label, value, sub }) => (
  <div className="glass-panel cx-kpi">
    <span className="cx-kpi-label">{label}</span>
    <span className="cx-kpi-value">{value}</span>
    {sub && <span className="cx-kpi-sub">{sub}</span>}
  </div>
);

const Notes: React.FC<{ notes: string[] }> = ({ notes }) => notes.length ? <ul className="cx-muted" style={{ margin: 0, paddingLeft: '1.1rem' }}>{notes.map(n => <li key={n}>{n}</li>)}</ul> : null;

const StripeBlock: React.FC<{ s: StripeSummary }> = ({ s }) => {
  const current = s.months[s.months.length - 1];
  const last12 = s.months.reduce((a, m) => ({ gross: a.gross + m.gross, net: a.net + m.net }), { gross: 0, net: 0 });
  return (
    <>
      <div className="cx-kpis cx-kpis-money">
        <Stat label="Receita líquida (mês atual)" value={money(current.net, s.currency)} sub={`bruta ${money(current.gross, s.currency)} · taxas ${money(current.fees, s.currency)} · reembolsos ${money(current.refunds, s.currency)}`} />
        <Stat label="Receita recorrente (MRR)" value={s.mrr === null ? '—' : money(s.mrr, s.currency)} sub={s.activeSubscriptions === null ? 'sem permissão para assinaturas' : `${s.activeSubscriptions} assinaturas ativas`} />
        <Stat label="Últimos 12 meses" value={money(last12.net, s.currency)} sub={`líquida · bruta ${money(last12.gross, s.currency)}`} />
        <Stat label="Saldo Stripe" value={money(s.available, s.currency)} sub={`${money(s.pending, s.currency)} a liberar`} />
      </div>
      <section className="glass-panel dash-card" aria-label="Receita por mês">
        <h2>Receita por mês (Stripe{s.livemode ? '' : ' — modo de teste'})</h2>
        <ColumnChart
          points={s.months.map(m => ({ label: monthLabel(m.month), a: Math.round(m.gross), b: Math.round(m.net) }))}
          aLabel="Bruta" bLabel="Líquida" aColor="var(--chart-1)" bColor="var(--chart-2)" format={n => money(n, s.currency)}
          ariaLabel={`Receita por mês em ${s.currency}; últimos 12 meses: bruta ${money(last12.gross, s.currency)}, líquida ${money(last12.net, s.currency)}`}
        />
        <Notes notes={s.notes} />
      </section>
    </>
  );
};

const HostingerBlock: React.FC<{ h: HostingerSummary }> = ({ h }) => (
  <section className="glass-panel dash-card" aria-label="Assinaturas Hostinger">
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <h2>Hostinger: assinaturas</h2>
      <span className="cx-muted">{h.monthlyTotals.length ? `Custo mensal: ${h.monthlyTotals.map(t => money(t.amount, t.currency)).join(' + ')}` : 'Nenhuma assinatura com renovação automática'}</span>
    </div>
    <div className="cx-table-wrap">
      <table className="cx-table" style={{ minWidth: 640 }}>
        <thead><tr><th>Assinatura</th><th>Situação</th><th className="cx-num">Por mês</th><th className="cx-num">Cobrança</th><th>Próxima cobrança</th></tr></thead>
        <tbody>
          {h.subscriptions.map(s => (
            <tr key={s.id} style={s.counts ? undefined : { opacity: 0.6 }}>
              <td><span className="cx-name">{s.name}</span></td>
              <td>{STATUS_LABEL[s.status] ?? s.status}{!s.autoRenew && s.status === 'active' ? ' · sem renovação automática' : ''}</td>
              <td className="cx-num">{money(s.monthlyCost, s.currency)}</td>
              <td className="cx-num">{money(s.periodPrice, s.currency)} <span className="cx-muted">{s.periodLabel}</span></td>
              <td>{s.autoRenew ? dateLabel(s.nextBillingAt) : `vence ${dateLabel(s.expiresAt)}`}</td>
            </tr>
          ))}
          {h.subscriptions.length === 0 && <tr><td colSpan={5} className="dash-empty">Nenhuma assinatura encontrada.</td></tr>}
        </tbody>
      </table>
    </div>
    <Notes notes={h.notes} />
  </section>
);

const NetlifyBlock: React.FC<{ n: NetlifySummary }> = ({ n }) => (
  <section className="glass-panel dash-card" aria-label="Uso da Netlify">
    <h2>Netlify: plano e uso</h2>
    {n.accounts.length === 0 ? <p className="dash-empty">Nenhuma equipe encontrada.</p> : n.accounts.map(a => (
      <div key={a.id} className="space-y-2">
        <p className="text-sm text-white font-semibold">{a.name} <span className="cx-chip cx-chip-slate">{a.plan}</span></p>
        {a.buildMinutes && <UsageBar label="Minutos de build" used={a.buildMinutes.used} included={a.buildMinutes.included} hint={a.buildMinutes.periodEnd ? `Período até ${dateLabel(a.buildMinutes.periodEnd)}` : undefined} />}
        {a.sites && <UsageBar label="Sites" used={a.sites.used} included={a.sites.included} />}
        {a.collaborators && <UsageBar label="Colaboradores" used={a.collaborators.used} included={a.collaborators.included} />}
      </div>
    ))}
    <Notes notes={n.notes} />
  </section>
);

/** Dados reais das integrações conectadas, na aba Financeiro do dashboard. */
export const FinanceLive: React.FC<{
  results: IntegrationResult[] | null; loading: boolean; error: string | null; demo: boolean; onRefresh: () => void;
}> = ({ results, loading, error, demo, onRefresh }) => (
  <>
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <h2 className="dash-section-title flex items-center gap-1.5" style={{ margin: 0 }}><Wallet className="w-3.5 h-3.5" />Dados reais das integrações</h2>
      <div className="flex items-center gap-2">
        <Link to="/profile#integracoes-titulo" className="cx-link text-xs"><Plug className="w-3.5 h-3.5" /> Gerenciar integrações</Link>
        {!demo && <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh} disabled={loading}><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar</button>}
      </div>
    </div>

    {demo && <p className="cx-note cx-note-info">Entre com sua conta para conectar Stripe, Hostinger e Netlify e ver receita e custos reais aqui.</p>}
    {!demo && error && <p role="alert" className="cx-note cx-note-error">{error}</p>}
    {!demo && loading && !results && <p className="dash-empty">Consultando os serviços conectados…</p>}
    {!demo && results && results.length === 0 && (
      <p className="cx-note cx-note-info">Nenhuma integração conectada. Conecte em <Link to="/profile#integracoes-titulo" className="cx-link">Meu Perfil → Integrações financeiras</Link> para ver receita (Stripe), assinaturas (Hostinger) e uso (Netlify).</p>
    )}

    {results?.map(r => (
      <React.Fragment key={r.provider}>
        {!r.ok && (
          <p role="alert" className="cx-note cx-note-error"><AlertTriangle className="inline w-3.5 h-3.5 mr-1" /><strong>{PROVIDER_INFO[r.provider].name}:</strong> {r.error}</p>
        )}
        {r.ok && r.data?.provider === 'stripe' && <StripeBlock s={r.data} />}
        {r.ok && r.data?.provider === 'hostinger' && <HostingerBlock h={r.data} />}
        {r.ok && r.data?.provider === 'netlify' && <NetlifyBlock n={r.data} />}
      </React.Fragment>
    ))}
  </>
);
