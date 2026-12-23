import React, { useState } from 'react';
import { CheckCircle2, Link2, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getLinkedProviders, linkGoogleAccount } from '@/services/accountLinking';

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8a6.1 6.1 0 0 1 0-12.2c1.9 0 3.2.8 3.9 1.5l2.6-2.5A9.8 9.8 0 0 0 12 2a10 10 0 1 0 0 20c5.8 0 9.6-4 9.6-9.8 0-.7-.1-1.2-.2-2H12z" />
  </svg>
);

/** Mostra os métodos de login da conta e permite vincular o Google a uma conta existente. */
export const ConnectedAccounts: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [, force] = useState(0);

  // Modo demonstração (sem conta real): não há o que vincular.
  if (!firebaseUser) return null;

  const linked = getLinkedProviders(firebaseUser);

  const handleLink = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (await linkGoogleAccount(firebaseUser)) {
        setMessage({ type: 'success', text: 'Conta Google vinculada. A partir de agora você pode entrar também com o Google.' });
        force(n => n + 1);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Falha ao vincular a conta Google.' });
    } finally {
      setBusy(false);
    }
  };

  const row = 'flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-800 bg-slate-900/60';

  return (
    <section className="mt-8 pt-6 border-t border-slate-800" aria-labelledby="connected-accounts-title">
      <h3 id="connected-accounts-title" className="text-lg font-semibold text-white flex items-center gap-2 mb-1">
        <Link2 className="w-5 h-5 text-indigo-400" /> Contas conectadas
      </h3>
      <p className="text-xs text-slate-400 mb-4">Formas de entrar na sua conta. Vincular o Google não cria outra conta: seus projetos e dados continuam os mesmos.</p>

      <div className="space-y-2">
        <div className={row}>
          <span className="flex items-center gap-2 text-sm text-slate-200"><Mail className="w-4 h-4 text-slate-400" /> E-mail e senha</span>
          {linked.password
            ? <span className="flex items-center gap-1 text-xs text-emerald-300"><CheckCircle2 className="w-4 h-4" /> Conectado</span>
            : <span className="text-xs text-slate-500">Não configurado</span>}
        </div>
        <div className={row}>
          <span className="flex items-center gap-2 text-sm text-slate-200"><GoogleMark /> Google</span>
          {linked.google
            ? <span className="flex items-center gap-1 text-xs text-emerald-300"><CheckCircle2 className="w-4 h-4" /> Conectado</span>
            : (
              <button type="button" onClick={handleLink} disabled={busy} className="btn btn-secondary btn-sm">
                {busy ? 'Abrindo Google…' : 'Adicionar conta Google'}
              </button>
            )}
        </div>
      </div>

      {message && (
        <p role="status" className={`mt-3 text-sm ${message.type === 'success' ? 'text-emerald-300' : 'text-rose-300'}`}>{message.text}</p>
      )}
    </section>
  );
};
