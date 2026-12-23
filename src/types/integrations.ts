/** Integrações financeiras: o que o navegador vê. Segredos nunca saem do servidor. */

export type IntegrationProvider = 'stripe' | 'hostinger' | 'netlify';

export interface IntegrationStatus {
  provider: IntegrationProvider;
  connected: boolean;
  /** Identificação não secreta (ex.: "Modo real", e-mail da conta Netlify). */
  label?: string;
  /** Final do token, só para a pessoa reconhecer qual está salvo. */
  hint?: string;
  connectedAt?: string;
  lastSyncAt?: string;
  lastError?: string | null;
}

export interface StripeMonth { month: string; gross: number; fees: number; refunds: number; net: number }

export interface StripeSummary {
  provider: 'stripe';
  currency: string;
  livemode: boolean;
  /** Últimos 12 meses (valores em unidades da moeda, não centavos). */
  months: StripeMonth[];
  /** Receita recorrente mensal das assinaturas ativas; null se a chave não tem permissão para assinaturas. */
  mrr: number | null;
  activeSubscriptions: number | null;
  available: number;
  pending: number;
  /** Houve mais movimentos do que o limite lido: os meses mais antigos podem estar incompletos. */
  truncated: boolean;
  otherCurrencies: string[];
  notes: string[];
}

export interface HostingerSubscription {
  id: string;
  name: string;
  status: string;
  currency: string;
  /** Preço da renovação convertido para mês. */
  monthlyCost: number;
  /** Preço cobrado por período (ex.: "R$ 418,80 a cada 12 meses"). */
  periodPrice: number;
  periodLabel: string;
  autoRenew: boolean;
  nextBillingAt?: string | null;
  expiresAt?: string | null;
  /** Entra na soma do custo mensal. */
  counts: boolean;
}

export interface HostingerSummary {
  provider: 'hostinger';
  subscriptions: HostingerSubscription[];
  monthlyTotals: { currency: string; amount: number }[];
  notes: string[];
}

export interface NetlifyAccountSummary {
  id: string;
  name: string;
  plan: string;
  billingPeriod?: string;
  sites?: { used: number; included?: number };
  collaborators?: { used: number; included?: number };
  buildMinutes?: { used: number; included?: number; previous?: number; periodEnd?: string };
}

export interface NetlifySummary {
  provider: 'netlify';
  accounts: NetlifyAccountSummary[];
  notes: string[];
}

export type IntegrationSummary = StripeSummary | HostingerSummary | NetlifySummary;

export interface IntegrationResult {
  provider: IntegrationProvider;
  ok: boolean;
  fetchedAt: string;
  error?: string;
  data?: IntegrationSummary;
}
