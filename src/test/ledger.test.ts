import { describe, it, expect } from 'vitest';
import type { LedgerEntry } from '@/types/ledger';
import { chargeInMonth, isActive, monthlyEquivalent, nextChargeDate, summarizeLedger, validateLedgerInput } from '@/utils/ledger';

const entry = (o: Partial<LedgerEntry>): LedgerEntry => ({
  id: 'e', kind: 'cost', name: 'x', tool: 'T', amount: 100, currency: 'BRL', recurrence: 'monthly', startDate: '2026-03-10', endDate: null,
  createdAt: '2026-03-10T00:00:00Z', updatedAt: '2026-03-10T00:00:00Z', ...o
});
const NOW = new Date('2026-12-23T12:00:00Z');

describe('validateLedgerInput', () => {
  const ok = { kind: 'cost', name: ' Domínio ', tool: 'Domínio', amount: '55,60', currency: 'brl', recurrence: 'yearly', startDate: '2026-05-10' };

  it('normaliza: trim, vírgula decimal, moeda em maiúsculas', () => {
    const r = validateLedgerInput(ok);
    expect(r).toMatchObject({ ok: true, value: { name: 'Domínio', amount: 55.6, currency: 'BRL', endDate: null, projectId: null, notes: '' } });
  });
  it.each([
    [{ kind: 'x' }, /custo ou receita/], [{ name: '  ' }, /descrição/], [{ amount: 0 }, /maior que zero/], [{ amount: '-3' }, /maior que zero/],
    [{ amount: 'abc' }, /maior que zero/], [{ amount: Infinity }, /maior que zero/], [{ currency: 'REAIS' }, /Moeda/], [{ recurrence: 'daily' }, /recorrência/],
    [{ startDate: '2026-02-30' }, /primeira cobrança/], [{ startDate: '10/05/2026' }, /primeira cobrança/], [{ endDate: '2026-01-01' }, /antes do início/], [{ endDate: 'ontem' }, /término inválida/],
    [{ name: 'a'.repeat(121) }, /120/], [{ notes: 'a'.repeat(1001) }, /1000/]
  ])('rejeita %j', (patch, msg) => {
    const r = validateLedgerInput({ ...ok, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(msg);
  });
  it('avulso ignora data de término', () => {
    const r = validateLedgerInput({ ...ok, recurrence: 'once', endDate: '2027-01-01' });
    expect(r.ok && r.value.endDate).toBeNull();
  });
  it('rejeita lixo', () => { expect(validateLedgerInput(null).ok).toBe(false); expect(validateLedgerInput('x').ok).toBe(false); });
});

describe('cobranças por mês', () => {
  it('mensal: todo mês a partir do início, até o fim', () => {
    const e = entry({ endDate: '2026-06-30' });
    expect([ '2026-02', '2026-03', '2026-06', '2026-07'].map(m => chargeInMonth(e, m))).toEqual([0, 100, 100, 0]);
  });
  it('anual: só no mês do aniversário', () => {
    const e = entry({ recurrence: 'yearly', startDate: '2025-05-10' });
    expect(['2025-04', '2025-05', '2025-06', '2026-05', '2027-05'].map(m => chargeInMonth(e, m))).toEqual([0, 100, 0, 100, 100]);
  });
  it('avulso: só no mês da data', () => {
    const e = entry({ recurrence: 'once', startDate: '2026-08-15' });
    expect(['2026-07', '2026-08', '2026-09'].map(m => chargeInMonth(e, m))).toEqual([0, 100, 0]);
  });
  it('equivalente mensal: anual ÷ 12, avulso 0', () => {
    expect(monthlyEquivalent({ recurrence: 'yearly', amount: 120 })).toBe(10);
    expect(monthlyEquivalent({ recurrence: 'once', amount: 120 })).toBe(0);
  });
  it('em vigor: depende de início, término e recorrência', () => {
    expect(isActive(entry({}), NOW)).toBe(true);
    expect(isActive(entry({ endDate: '2026-06-01' }), NOW)).toBe(false);
    expect(isActive(entry({ startDate: '2027-01-01' }), NOW)).toBe(false);
    expect(isActive(entry({ recurrence: 'once' }), NOW)).toBe(false);
  });
});

describe('nextChargeDate', () => {
  it('anual: próximo aniversário, inclusive no ano seguinte', () => {
    const e = { recurrence: 'yearly' as const, startDate: '2025-05-10', endDate: null };
    expect(nextChargeDate(e, '2026-05-01')).toBe('2026-05-10');
    expect(nextChargeDate(e, '2026-12-23')).toBe('2027-05-10');
  });
  it('29/02 cai em 28/02 em ano comum', () => {
    expect(nextChargeDate({ recurrence: 'yearly', startDate: '2024-02-29', endDate: null }, '2026-01-01')).toBe('2026-02-28');
  });
  it('respeita o término e o avulso passado', () => {
    expect(nextChargeDate({ recurrence: 'yearly', startDate: '2025-05-10', endDate: '2026-12-31' }, '2026-12-23')).toBeNull();
    expect(nextChargeDate({ recurrence: 'once', startDate: '2026-01-01', endDate: null }, '2026-12-23')).toBeNull();
    expect(nextChargeDate({ recurrence: 'once', startDate: '2027-01-01', endDate: null }, '2026-12-23')).toBe('2027-01-01');
    expect(nextChargeDate({ recurrence: 'monthly', startDate: '2026-01-01', endDate: null }, '2026-12-23')).toBeNull();
  });
});

describe('summarizeLedger', () => {
  const entries = [
    entry({ id: 'a', name: 'Firebase', tool: 'Firebase', amount: 30, startDate: '2026-01-05' }),
    entry({ id: 'b', name: 'Domínio', tool: 'Domínio', recurrence: 'yearly', amount: 120, startDate: '2025-12-30' }),
    entry({ id: 'c', name: 'Cliente', kind: 'revenue', tool: 'Freela', amount: 500, startDate: '2026-06-01' }),
    entry({ id: 'd', name: 'Avulso', recurrence: 'once', amount: 80, startDate: '2026-10-02' }),
    entry({ id: 'e', name: 'USD', currency: 'USD', amount: 5, startDate: '2026-12-01' }),
    entry({ id: 'f', name: 'Cancelado', tool: 'Velho', amount: 999, startDate: '2025-01-01', endDate: '2025-12-31' })
  ];
  const [main, usd] = summarizeLedger(entries, NOW);

  it('a moeda de maior movimento vem primeiro e moedas não se misturam', () => {
    expect(main.currency).toBe('BRL');
    expect(usd.currency).toBe('USD');
    expect(usd.monthlyCost).toBe(5);
  });
  it('recorrentes em vigor, mensalizados (anual ÷ 12), sem avulsos nem encerrados', () => {
    expect(main.monthlyCost).toBe(40); // 30 + 120/12
    expect(main.monthlyRevenue).toBe(500);
    expect(main.monthlyNet).toBe(460);
    expect(main.byTool).toEqual([{ tool: 'Firebase', monthly: 30 }, { tool: 'Domínio', monthly: 10 }]);
  });
  it('12 meses terminando no atual, com avulsos e anual no mês certo', () => {
    expect(main.months).toHaveLength(12);
    expect(main.months[0].month).toBe('2026-01');
    expect(main.months[11].month).toBe('2026-12');
    expect(main.months.find(m => m.month === '2026-10')!.cost).toBe(30 + 80);
    expect(main.months.find(m => m.month === '2026-12')!.cost).toBe(30 + 120); // aniversário do anual cai em dezembro
    expect(main.months.find(m => m.month === '2026-11')!.cost).toBe(30);
  });
  it('próximas cobranças em 60 dias', () => {
    expect(main.upcoming.map(u => [u.entry.id, u.date])).toEqual([['b', '2026-12-30']]);
  });
  it('sem lançamentos: lista vazia', () => expect(summarizeLedger([], NOW)).toEqual([]));
});
