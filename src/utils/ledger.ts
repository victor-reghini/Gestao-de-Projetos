import type { LedgerEntry, LedgerInput, LedgerKind, LedgerRecurrence } from '@/types/ledger';

/** Regras do registro manual: validação (cliente e servidor) e totais por mês. Funções puras. */

export const LEDGER_TOOLS = ['Firebase / Google Cloud', 'Domínio', 'Hostinger', 'Netlify', 'Neon', 'Stripe (taxas)', 'GitHub', 'IA / APIs', 'E-mail / Workspace', 'Outro'];
export const CURRENCIES = ['BRL', 'USD', 'EUR'];
export const RECURRENCE_LABEL: Record<LedgerRecurrence, string> = { monthly: 'Mensal', yearly: 'Anual', once: 'Avulso' };
export const KIND_LABEL: Record<LedgerKind, string> = { cost: 'Custo', revenue: 'Receita' };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDay = (s: unknown): s is string => {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export type Validation = { ok: true; value: Required<Pick<LedgerInput, 'kind' | 'name' | 'tool' | 'amount' | 'currency' | 'recurrence' | 'startDate'>> & { endDate: string | null; projectId: string | null; notes: string } } | { ok: false; error: string };

export function validateLedgerInput(raw: any): Validation {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dados inválidos.' };
  const kind = raw.kind;
  if (kind !== 'cost' && kind !== 'revenue') return { ok: false, error: 'Escolha se é custo ou receita.' };
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) return { ok: false, error: 'Informe uma descrição.' };
  if (name.length > 120) return { ok: false, error: 'A descrição pode ter até 120 caracteres.' };
  const tool = typeof raw.tool === 'string' ? raw.tool.trim() : '';
  if (tool.length > 60) return { ok: false, error: 'O nome da ferramenta pode ter até 60 caracteres.' };
  const amount = typeof raw.amount === 'string' ? Number(raw.amount.replace(',', '.')) : raw.amount;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'O valor precisa ser maior que zero.' };
  if (amount > 1_000_000_000) return { ok: false, error: 'Valor alto demais.' };
  const currency = typeof raw.currency === 'string' ? raw.currency.trim().toUpperCase() : 'BRL';
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: 'Moeda inválida (use o código com 3 letras, como BRL).' };
  const recurrence = raw.recurrence;
  if (recurrence !== 'monthly' && recurrence !== 'yearly' && recurrence !== 'once') return { ok: false, error: 'Escolha a recorrência.' };
  if (!isIsoDay(raw.startDate)) return { ok: false, error: 'Informe a data da primeira cobrança.' };
  const endDate = raw.endDate ? raw.endDate : null;
  if (endDate !== null) {
    if (!isIsoDay(endDate)) return { ok: false, error: 'Data de término inválida.' };
    if (endDate < raw.startDate) return { ok: false, error: 'O término não pode ser antes do início.' };
  }
  const notes = typeof raw.notes === 'string' ? raw.notes.trim() : '';
  if (notes.length > 1000) return { ok: false, error: 'As observações podem ter até 1000 caracteres.' };
  const projectId = typeof raw.projectId === 'string' && raw.projectId.trim() ? raw.projectId.trim().slice(0, 100) : null;
  return { ok: true, value: { kind, name, tool, amount: Math.round(amount * 100) / 100, currency, recurrence, startDate: raw.startDate, endDate: recurrence === 'once' ? null : endDate, projectId, notes } };
}

const monthKey = (iso: string) => iso.slice(0, 7);
const addMonths = (key: string, n: number): string => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** Quanto este lançamento cobra no mês `ym` (YYYY-MM): mensal todo mês ativo; anual no mês do aniversário; avulso no mês da data. */
export function chargeInMonth(e: Pick<LedgerEntry, 'recurrence' | 'startDate' | 'endDate' | 'amount'>, ym: string): number {
  const start = monthKey(e.startDate);
  if (ym < start) return 0;
  if (e.endDate && ym > monthKey(e.endDate)) return 0;
  if (e.recurrence === 'once') return ym === start ? e.amount : 0;
  if (e.recurrence === 'monthly') return e.amount;
  return ym.slice(5) === start.slice(5) ? e.amount : 0;
}

/** Equivalente por mês, para comparar tudo na mesma régua (anual ÷ 12). Avulso não entra: não recorre. */
export function monthlyEquivalent(e: Pick<LedgerEntry, 'recurrence' | 'amount'>): number {
  return e.recurrence === 'monthly' ? e.amount : e.recurrence === 'yearly' ? e.amount / 12 : 0;
}

export const isActive = (e: Pick<LedgerEntry, 'endDate' | 'startDate' | 'recurrence'>, now: Date): boolean => {
  const today = now.toISOString().slice(0, 10);
  if (e.recurrence === 'once') return false;
  return e.startDate <= today && (!e.endDate || e.endDate >= today);
};

export interface LedgerMonth { month: string; cost: number; revenue: number }
export interface LedgerCurrencySummary {
  currency: string;
  /** Recorrentes em vigor, convertidos em valor por mês. */
  monthlyCost: number;
  monthlyRevenue: number;
  monthlyNet: number;
  months: LedgerMonth[];
  /** Total lançado nos últimos 12 meses (inclui avulsos). */
  last12Cost: number;
  last12Revenue: number;
  byTool: { tool: string; monthly: number }[];
  /** Cobranças anuais/avulsas nos próximos 60 dias. */
  upcoming: { entry: LedgerEntry; date: string }[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Resumo por moeda (nunca soma moedas diferentes). A primeira é a de maior movimento. */
export function summarizeLedger(entries: LedgerEntry[], now: Date = new Date(), windowMonths = 12): LedgerCurrencySummary[] {
  const currencies = [...new Set(entries.map(e => e.currency))];
  const nowKey = now.toISOString().slice(0, 7);
  const keys = Array.from({ length: windowMonths }, (_, i) => addMonths(nowKey, i - (windowMonths - 1)));
  const horizon = new Date(now.getTime() + 60 * 86400000).toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);

  const out = currencies.map<LedgerCurrencySummary>(currency => {
    const list = entries.filter(e => e.currency === currency);
    const months = keys.map(month => ({
      month,
      cost: round2(list.filter(e => e.kind === 'cost').reduce((s, e) => s + chargeInMonth(e, month), 0)),
      revenue: round2(list.filter(e => e.kind === 'revenue').reduce((s, e) => s + chargeInMonth(e, month), 0))
    }));
    const active = list.filter(e => isActive(e, now));
    const sum = (kind: LedgerKind) => round2(active.filter(e => e.kind === kind).reduce((s, e) => s + monthlyEquivalent(e), 0));
    const toolMap = new Map<string, number>();
    active.filter(e => e.kind === 'cost').forEach(e => { const t = e.tool || 'Sem ferramenta'; toolMap.set(t, (toolMap.get(t) || 0) + monthlyEquivalent(e)); });
    const upcoming = list
      .filter(e => e.recurrence !== 'monthly')
      .map(e => ({ entry: e, date: nextChargeDate(e, today) }))
      .filter((x): x is { entry: LedgerEntry; date: string } => x.date !== null && x.date <= horizon)
      .sort((a, b) => a.date.localeCompare(b.date));
    return {
      currency,
      monthlyCost: sum('cost'), monthlyRevenue: sum('revenue'), monthlyNet: round2(sum('revenue') - sum('cost')),
      months,
      last12Cost: round2(months.reduce((s, m) => s + m.cost, 0)),
      last12Revenue: round2(months.reduce((s, m) => s + m.revenue, 0)),
      byTool: [...toolMap].map(([tool, monthly]) => ({ tool, monthly: round2(monthly) })).sort((a, b) => b.monthly - a.monthly),
      upcoming
    };
  });
  const volume = (s: LedgerCurrencySummary) => s.last12Cost + s.last12Revenue + s.monthlyCost + s.monthlyRevenue;
  return out.sort((a, b) => volume(b) - volume(a));
}

/** Próxima data de cobrança de um anual/avulso a partir de `today` (YYYY-MM-DD); null se já encerrou. */
export function nextChargeDate(e: Pick<LedgerEntry, 'recurrence' | 'startDate' | 'endDate'>, today: string): string | null {
  if (e.recurrence === 'monthly') return null;
  if (e.recurrence === 'once') return e.startDate >= today ? e.startDate : null;
  const [, mm, dd] = e.startDate.split('-');
  let year = Number(today.slice(0, 4));
  for (let i = 0; i < 3; i++, year++) {
    const date = `${year}-${mm}-${dd}`;
    const real = isIsoDay(date) ? date : `${year}-${mm}-28`; // 29/02 em ano comum
    if (real >= today && real >= e.startDate) return e.endDate && real > e.endDate ? null : real;
  }
  return null;
}
