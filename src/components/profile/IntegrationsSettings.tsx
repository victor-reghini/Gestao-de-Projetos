import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, Plug, Trash2, TriangleAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { IntegrationService } from '@/services/integrationService';
import { PROVIDER_INFO, PROVIDER_ORDER } from '@/data/integrationProviders';
import type { IntegrationProvider, IntegrationStatus } from '@/types/integrations';

const formatDate = (iso?: string) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');

const ProviderCard: React.FC<{ status: IntegrationStatus; canStore: boolean; onChanged: () => void }> = ({ status, canStore, onChanged }) => {
  const info = PROVIDER_INFO[status.provider];
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await IntegrationService.save(status.provider, secret);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setSecret(''); setOpen(false); onChanged();
  };

  const remove = async () => {
    if (!window.confirm(`Remover a conexão com ${info.name}? O token salvo será apagado.`)) return;
    setBusy(true);
    const r = await IntegrationService.remove(status.provider);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    onChanged();
  };

  return (
    <li className="glass-panel" style={{ padding: '1rem 1.1rem' }}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-white">{info.name}</h4>
            {status.connected
              ? <span className="cx-chip cx-chip-emerald"><CheckCircle2 className="w-3 h-3" /> conectada</span>
              : <span className="cx-chip cx-chip-slate">não conectada</span>}
          </div>
          <p className="text-xs text-slate-400 mt-1">{info.provides}</p>
          {status.connected && (
            <p className="text-xs text-slate-400 mt-1.5">
              {status.label && <>{status.label} · </>}token <code>{status.hint}</code> · conectada em {formatDate(status.connectedAt)}
              {status.lastSyncAt && <> · última consulta {formatDate(status.lastSyncAt)}</>}
            </p>
          )}
          {status.connected && status.lastError && (
            <p role="alert" className="text-xs mt-1.5 flex items-start gap-1.5" style={{ color: 'var(--danger-300)' }}>
              <TriangleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {status.lastError}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setOpen(o => !o); setError(null); }} disabled={busy}>
            {status.connected ? 'Trocar token' : 'Conectar'}
          </button>
          {status.connected && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={busy} aria-label={`Remover ${info.name}`} title="Remover">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <form onSubmit={save} className="mt-4 pt-4 space-y-3" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <ol className="text-xs text-slate-300 space-y-1 list-decimal pl-5">
            {info.steps.map(s => <li key={s}>{s}</li>)}
          </ol>
          <a href={info.docsUrl} target="_blank" rel="noreferrer" className="cx-link text-xs">Abrir {info.name} <ExternalLink className="w-3 h-3" /></a>
          <div>
            <label htmlFor={`tok-${status.provider}`} className="block text-xs font-semibold text-slate-300 mb-1">{info.tokenLabel}</label>
            <input
              id={`tok-${status.provider}`} type="password" autoComplete="off" spellCheck={false}
              className="input font-mono text-xs" placeholder={info.placeholder}
              value={secret} onChange={e => setSecret(e.target.value)} required
            />
            <p className="text-[11px] text-slate-400 mt-1">Testamos o token na {info.name} antes de salvar. Ele é guardado cifrado no servidor e nunca volta para a tela.</p>
          </div>
          {error && <p role="alert" className="text-xs" style={{ color: 'var(--danger-300)' }}>{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !secret.trim() || !canStore}>
              {busy ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Testando…</> : 'Testar e salvar'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOpen(false); setSecret(''); setError(null); }}>Cancelar</button>
          </div>
        </form>
      )}
      {!open && error && <p role="alert" className="text-xs mt-2" style={{ color: 'var(--danger-300)' }}>{error}</p>}
    </li>
  );
};

/** Conexão com os serviços que geram custo ou receita. Só a própria pessoa, logada, vê e altera. */
export const IntegrationsSettings: React.FC = () => {
  const { isDemo } = useAuth();
  const [statuses, setStatuses] = useState<IntegrationStatus[] | null>(null);
  const [canStore, setCanStore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (isDemo) return;
    const r = await IntegrationService.list();
    if (r.ok) { setStatuses(r.value.statuses); setCanStore(r.value.canStore); setError(null); }
    else setError(r.error);
  }, [isDemo]);

  useEffect(() => { load(); }, [load]);

  // Link do dashboard (/profile#integracoes-titulo): rola até aqui quando a lista carrega.
  useEffect(() => {
    if (statuses && window.location.hash === '#integracoes-titulo') document.getElementById('integracoes-titulo')?.scrollIntoView?.({ block: 'start' });
  }, [statuses]);

  return (
    <section aria-labelledby="integracoes-titulo" className="mt-10 pt-6 border-t border-slate-800">
      <h3 id="integracoes-titulo" className="text-lg font-bold text-white flex items-center gap-2"><Plug className="w-5 h-5" /> Integrações financeiras</h3>
      <p className="text-xs text-slate-400 mt-1 mb-5">
        Conecte os serviços que geram custo ou receita para o dashboard mostrar valores reais. Use sempre tokens <strong>somente leitura</strong>:
        eles ficam cifrados no servidor, nada vai para o código e só você consegue consultá-los.
      </p>

      {isDemo && <p className="cx-note cx-note-info">O modo demonstração não guarda integrações. Entre com sua conta para conectar.</p>}
      {!isDemo && error && <p role="alert" className="cx-note cx-note-error">{error}</p>}
      {!isDemo && !canStore && <p role="alert" className="cx-note">O servidor ainda não tem chave de criptografia (INTEGRATIONS_SECRET ou DATABASE_URL), então não é possível salvar tokens.</p>}
      {!isDemo && !statuses && !error && <p className="text-xs text-slate-400 flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando…</p>}

      {!isDemo && statuses && (
        <ul className="space-y-3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {PROVIDER_ORDER.map(id => {
            const status = statuses.find(s => s.provider === id) ?? ({ provider: id as IntegrationProvider, connected: false } as IntegrationStatus);
            return <ProviderCard key={id} status={status} canStore={canStore} onChanged={load} />;
          })}
          <li className="text-xs text-slate-400">
            Firebase / Google Cloud não tem uma API simples de custo (exige exportar o faturamento para o BigQuery). Por enquanto, anote esses valores na ficha técnica do projeto.
          </li>
        </ul>
      )}
    </section>
  );
};
