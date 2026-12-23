import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ isDemo: false }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ isDemo: auth.isDemo, user: { id: 'u1', name: 'Ana' } }) }));

import { IntegrationService } from '@/services/integrationService';
import { IntegrationsSettings } from '@/components/profile/IntegrationsSettings';
import { FinanceLive, money } from '@/pages/dashboard/FinanceLive';
import type { IntegrationResult, IntegrationStatus } from '@/types/integrations';

/** Chave de mentira montada em tempo de execução (o literal inteiro no código dispara o bloqueio de segredos do GitHub). */
const fakeKey = (kind: string, mode: string, rest: string) => [kind, mode, rest].join('_');

const disconnected: IntegrationStatus[] = [{ provider: 'stripe', connected: false }, { provider: 'hostinger', connected: false }, { provider: 'netlify', connected: false }];
const KEY = fakeKey('rk', 'live', 'abcdefghijklmnopqrstuvwx');

describe('Integrações financeiras: configuração', () => {
  beforeEach(() => { auth.isDemo = false; vi.restoreAllMocks(); });

  it('lista os três provedores como não conectados', async () => {
    vi.spyOn(IntegrationService, 'list').mockResolvedValue({ ok: true, value: { statuses: disconnected, canStore: true } });
    render(<IntegrationsSettings />);
    expect(await screen.findByRole('heading', { name: 'Stripe' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hostinger' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Netlify' })).toBeInTheDocument();
    expect(screen.getAllByText('não conectada')).toHaveLength(3);
  });

  it('conecta: o campo é de senha, o token vai ao servidor e depois não aparece na tela', async () => {
    const list = vi.spyOn(IntegrationService, 'list')
      .mockResolvedValueOnce({ ok: true, value: { statuses: disconnected, canStore: true } })
      .mockResolvedValue({ ok: true, value: { statuses: [{ provider: 'stripe', connected: true, label: 'Conta real', hint: '…uvwx', connectedAt: new Date().toISOString() }, ...disconnected.slice(1)], canStore: true } });
    const save = vi.spyOn(IntegrationService, 'save').mockResolvedValue({ ok: true, value: { provider: 'stripe', connected: true } });
    const { container } = render(<IntegrationsSettings />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Conectar' }))[0]);

    const input = screen.getByLabelText(/Chave restrita/);
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autocomplete', 'off');
    fireEvent.change(input, { target: { value: KEY } });
    fireEvent.click(screen.getByRole('button', { name: 'Testar e salvar' }));

    await waitFor(() => expect(save).toHaveBeenCalledWith('stripe', KEY));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('conectada')).toBeInTheDocument();
    expect(container.textContent).not.toContain(KEY);
    expect(container.textContent).toContain('…uvwx');
    expect(screen.queryByLabelText(/Chave restrita/)).toBeNull();
  });

  it('mostra o erro do servidor e mantém o formulário aberto', async () => {
    vi.spyOn(IntegrationService, 'list').mockResolvedValue({ ok: true, value: { statuses: disconnected, canStore: true } });
    vi.spyOn(IntegrationService, 'save').mockResolvedValue({ ok: false, error: 'Stripe: token recusado (inválido, expirado ou revogado).' });
    render(<IntegrationsSettings />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Conectar' }))[0]);
    fireEvent.change(screen.getByLabelText(/Chave restrita/), { target: { value: KEY } });
    fireEvent.click(screen.getByRole('button', { name: 'Testar e salvar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('token recusado');
    expect(screen.getByLabelText(/Chave restrita/)).toBeInTheDocument();
  });

  it('remover pede confirmação', async () => {
    vi.spyOn(IntegrationService, 'list').mockResolvedValue({ ok: true, value: { statuses: [{ provider: 'netlify', connected: true, hint: '…abcd', connectedAt: new Date().toISOString() }, ...disconnected.slice(0, 2)], canStore: true } });
    const remove = vi.spyOn(IntegrationService, 'remove').mockResolvedValue({ ok: true, value: true });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<IntegrationsSettings />);
    const btn = await screen.findByRole('button', { name: 'Remover Netlify' });
    fireEvent.click(btn);
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(btn);
    await waitFor(() => expect(remove).toHaveBeenCalledWith('netlify'));
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('avisa quando o servidor não tem chave de criptografia e bloqueia o salvamento', async () => {
    vi.spyOn(IntegrationService, 'list').mockResolvedValue({ ok: true, value: { statuses: disconnected, canStore: false } });
    render(<IntegrationsSettings />);
    expect(await screen.findByText(/não tem chave de criptografia/)).toBeInTheDocument();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Conectar' }))[0]);
    fireEvent.change(screen.getByLabelText(/Chave restrita/), { target: { value: KEY } });
    expect(screen.getByRole('button', { name: 'Testar e salvar' })).toBeDisabled();
  });

  it('no modo demonstração não consulta nada e explica', () => {
    auth.isDemo = true;
    const list = vi.spyOn(IntegrationService, 'list');
    render(<IntegrationsSettings />);
    expect(screen.getByText(/modo demonstração não guarda integrações/i)).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });
});

describe('Financeiro: dados reais', () => {
  const stripe: IntegrationResult = { provider: 'stripe', ok: true, fetchedAt: '', data: {
    provider: 'stripe', currency: 'BRL', livemode: true, mrr: 68, activeSubscriptions: 2, available: 123.45, pending: 5, truncated: false, otherCurrencies: [], notes: ['Aviso de teste'],
    months: Array.from({ length: 12 }, (_, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, gross: i === 11 ? 150 : 0, fees: i === 11 ? 6.5 : 0, refunds: i === 11 ? 20 : 0, net: i === 11 ? 123.5 : 0 }))
  } };
  const hostinger: IntegrationResult = { provider: 'hostinger', ok: true, fetchedAt: '', data: {
    provider: 'hostinger', notes: [], monthlyTotals: [{ currency: 'BRL', amount: 41.57 }],
    subscriptions: [{ id: '1', name: 'Cloud Startup', status: 'active', currency: 'BRL', monthlyCost: 41.57, periodPrice: 498.8, periodLabel: 'a cada 12 meses', autoRenew: true, nextBillingAt: '2027-02-01T00:00:00Z', counts: true }]
  } };

  const view = (results: IntegrationResult[] | null, extra: Partial<React.ComponentProps<typeof FinanceLive>> = {}) => render(
    <BrowserRouter><FinanceLive results={results} loading={false} error={null} demo={false} onRefresh={() => {}} {...extra} /></BrowserRouter>
  );

  it('formata moeda em pt-BR', () => expect(money(1234.5, 'BRL').replace(/\u00a0/g, ' ')).toBe('R$ 1.234,50'));

  it('mostra receita da Stripe e assinaturas da Hostinger', () => {
    const { container } = view([stripe, hostinger]);
    const text = (container.textContent || '').replace(/\u00a0/g, ' ');
    expect(screen.getByText(/Receita líquida \(mês atual\)/)).toBeInTheDocument();
    expect(text).toContain('R$ 68,00');
    expect(text).toContain('2 assinaturas ativas');
    expect(screen.getByText('Cloud Startup')).toBeInTheDocument();
    expect(text).toContain('R$ 41,57');
    expect(screen.getByText('Aviso de teste')).toBeInTheDocument();
  });

  it('um provedor com erro não esconde os outros', () => {
    view([{ provider: 'stripe', ok: false, fetchedAt: '', error: 'Stripe: token recusado.' }, hostinger]);
    expect(screen.getByRole('alert')).toHaveTextContent('Stripe: token recusado.');
    expect(screen.getByText('Cloud Startup')).toBeInTheDocument();
  });

  it('sem nada conectado, orienta a conectar; no demo, a entrar', () => {
    const { unmount } = view([]);
    expect(screen.getByText(/Nenhuma integração conectada/)).toBeInTheDocument();
    unmount();
    view(null, { demo: true });
    expect(screen.getByText(/Entre com sua conta/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Atualizar/ })).toBeNull();
  });
});
