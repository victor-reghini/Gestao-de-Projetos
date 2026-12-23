/** Lançamento manual de custo ou receita (ferramentas sem API: Firebase, domínios, assinaturas avulsas...). */
export type LedgerKind = 'cost' | 'revenue';
export type LedgerRecurrence = 'monthly' | 'yearly' | 'once';

export interface LedgerEntry {
  id: string;
  kind: LedgerKind;
  /** Descrição curta: "Domínio .dev", "Firebase (Blaze)". */
  name: string;
  /** Ferramenta/serviço para agrupar: "Firebase", "Domínio"... */
  tool: string;
  /** Valor de cada cobrança, sempre positivo. */
  amount: number;
  /** ISO 4217: BRL, USD, EUR... */
  currency: string;
  recurrence: LedgerRecurrence;
  /** YYYY-MM-DD: primeira cobrança (ou a data, se for avulso). */
  startDate: string;
  /** YYYY-MM-DD: última cobrança possível (cancelamento). Vazio = continua. */
  endDate?: string | null;
  projectId?: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type LedgerInput = Pick<LedgerEntry, 'kind' | 'name' | 'tool' | 'amount' | 'currency' | 'recurrence' | 'startDate'> &
  Partial<Pick<LedgerEntry, 'endDate' | 'projectId' | 'notes'>>;
