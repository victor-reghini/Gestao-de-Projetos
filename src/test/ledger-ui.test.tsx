import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { LedgerPanel } from '@/pages/dashboard/LedgerPanel';
import { LedgerService } from '@/services/ledgerService';
import type { LedgerEntry } from '@/types/ledger';

const e = (o: Partial<LedgerEntry>): LedgerEntry => ({
  id: 'e1', kind: 'cost', name: 'Firebase', tool: 'Firebase / Google Cloud', amount: 30, currency: 'BRL', recurrence: 'monthly', startDate: '2026-01-05', endDate: null,
  createdAt: '2026-01-05T00:00:00Z', updatedAt: '2026-01-05T00:00:00Z', ...o
});
const projects = [{ id: 'p1', name: 'Gestor' }];
const text = (c: Element) => (c.textContent || '').replace(/\u00a0/g, ' ');

describe('LedgerPanel', () => {
  beforeEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

  it('mostra totais e lista; avulsos e encerrados não entram no recorrente', async () => {
    vi.spyOn(LedgerService, 'list').mockResolvedValue({ ok: true, value: [
      e({}),
      e({ id: 'e2', name: 'Cliente', kind: 'revenue', tool: 'Freela', amount: 500, startDate: '2026-02-01' }),
      e({ id: 'e3', name: 'Antigo', amount: 999, startDate: '2024-01-01', endDate: '2024-12-31' })
    ] });
    const { container } = render(<LedgerPanel demo={false} projects={projects} />);
    expect(await screen.findByText('Custo recorrente / mês')).toBeInTheDocument();
    const t = text(container);
    expect(t).toContain('R$ 30,00');
    expect(t).toContain('R$ 500,00');
    expect(t).toContain('R$ 470,00');
    expect(t).not.toContain('R$ 999,00/mês');
    expect(screen.getByText('encerrado', { exact: false })).toBeInTheDocument();
  });

  it('vazio: orienta a criar o primeiro lançamento', async () => {
    vi.spyOn(LedgerService, 'list').mockResolvedValue({ ok: true, value: [] });
    render(<LedgerPanel demo={false} projects={projects} />);
    expect(await screen.findByText(/Nenhum lançamento ainda/)).toBeInTheDocument();
  });

  it('cria um lançamento validado e recarrega a lista', async () => {
    const list = vi.spyOn(LedgerService, 'list').mockResolvedValue({ ok: true, value: [] });
    const create = vi.spyOn(LedgerService, 'create').mockResolvedValue({ ok: true, value: e({}) });
    render(<LedgerPanel demo={false} projects={projects} />);
    fireEvent.click(await screen.findByRole('button', { name: /Novo lançamento/ }));
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Domínio' } });
    fireEvent.change(screen.getByLabelText('Valor de cada cobrança'), { target: { value: '55,60' } });
    fireEvent.change(screen.getByLabelText('Recorrência'), { target: { value: 'yearly' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0]).toBe(false);
    expect(create.mock.calls[0][1]).toMatchObject({ kind: 'cost', name: 'Domínio', amount: 55.6, currency: 'BRL', recurrence: 'yearly' });
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('valor inválido: mostra o erro e não envia', async () => {
    vi.spyOn(LedgerService, 'list').mockResolvedValue({ ok: true, value: [] });
    const create = vi.spyOn(LedgerService, 'create');
    render(<LedgerPanel demo={false} projects={projects} />);
    fireEvent.click(await screen.findByRole('button', { name: /Novo lançamento/ }));
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Algo' } });
    fireEvent.change(screen.getByLabelText('Valor de cada cobrança'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('maior que zero');
    expect(create).not.toHaveBeenCalled();
  });

  it('edita e exclui (com confirmação)', async () => {
    vi.spyOn(LedgerService, 'list').mockResolvedValue({ ok: true, value: [e({})] });
    const update = vi.spyOn(LedgerService, 'update').mockResolvedValue({ ok: true, value: e({}) });
    const remove = vi.spyOn(LedgerService, 'remove').mockResolvedValue({ ok: true, value: true });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<LedgerPanel demo={false} projects={projects} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Firebase' }));
    expect(screen.getByLabelText('Valor de cada cobrança')).toHaveValue('30');
    fireEvent.change(screen.getByLabelText('Valor de cada cobrança'), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith(false, 'e1', expect.objectContaining({ amount: 45 })));

    const del = await screen.findByRole('button', { name: 'Excluir Firebase' });
    fireEvent.click(del);
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(del);
    await waitFor(() => expect(remove).toHaveBeenCalledWith(false, 'e1'));
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('erro do servidor aparece no formulário', async () => {
    vi.spyOn(LedgerService, 'list').mockResolvedValue({ ok: true, value: [] });
    vi.spyOn(LedgerService, 'create').mockResolvedValue({ ok: false, error: 'Banco de dados indisponível.' });
    render(<LedgerPanel demo={false} projects={projects} />);
    fireEvent.click(await screen.findByRole('button', { name: /Novo lançamento/ }));
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'X' } });
    fireEvent.change(screen.getByLabelText('Valor de cada cobrança'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Banco de dados indisponível');
  });
});

describe('LedgerService no modo demonstração', () => {
  beforeEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
  const input = { kind: 'cost' as const, name: 'Domínio', tool: 'Domínio', amount: 55.6, currency: 'BRL', recurrence: 'yearly' as const, startDate: '2026-05-10' };

  it('guarda só no navegador (sem chamar a API), edita e remove', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const c = await LedgerService.create(true, input);
    expect(c).toMatchObject({ ok: true });
    const id = c.ok ? c.value.id : '';
    expect((await LedgerService.list(true))).toMatchObject({ ok: true, value: [{ id, name: 'Domínio' }] });
    expect((await LedgerService.update(true, id, { ...input, amount: 60 }))).toMatchObject({ ok: true, value: { amount: 60 } });
    expect((await LedgerService.update(true, 'nao-existe', input)).ok).toBe(false);
    await LedgerService.remove(true, id);
    expect(await LedgerService.list(true)).toEqual({ ok: true, value: [] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejeita dados inválidos também no demo', async () => {
    expect((await LedgerService.create(true, { ...input, amount: -5 })).ok).toBe(false);
  });
});
