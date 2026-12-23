import type { IntegrationProvider } from '@/types/integrations';

export interface ProviderInfo {
  id: IntegrationProvider;
  name: string;
  /** O que o Gestor passa a mostrar. */
  provides: string;
  tokenLabel: string;
  placeholder: string;
  docsUrl: string;
  steps: string[];
}

export const PROVIDER_INFO: Record<IntegrationProvider, ProviderInfo> = {
  stripe: {
    id: 'stripe',
    name: 'Stripe',
    provides: 'Receita bruta, taxas, reembolsos e líquido por mês; receita recorrente (MRR) e saldo.',
    tokenLabel: 'Chave restrita (rk_live_…)',
    placeholder: 'rk_live_…',
    docsUrl: 'https://dashboard.stripe.com/apikeys',
    steps: [
      'No painel da Stripe: Desenvolvedores → Chaves de API → Criar chave restrita.',
      'Dê permissão de Leitura só em: Saldo (Balance) e Assinaturas (Subscriptions). Deixe todo o resto como Nenhuma.',
      'Copie a chave (rk_live_…) e cole aqui. Ela só aparece uma vez.'
    ]
  },
  hostinger: {
    id: 'hostinger',
    name: 'Hostinger',
    provides: 'Assinaturas (hospedagem, domínios, VPS), preço de renovação, custo mensal e próxima cobrança.',
    tokenLabel: 'Token de API',
    placeholder: 'Token da Hostinger',
    docsUrl: 'https://hpanel.hostinger.com/profile/api',
    steps: [
      'No hPanel: Conta → API → Novo token.',
      'Escolha a validade (pode ser sem expiração) e copie o token ao criar.',
      'O Gestor só faz consultas (GET) às suas assinaturas; nunca altera nem renova nada.'
    ]
  },
  netlify: {
    id: 'netlify',
    name: 'Netlify',
    provides: 'Plano, sites, colaboradores e minutos de build usados no período.',
    tokenLabel: 'Personal access token',
    placeholder: 'Token pessoal da Netlify',
    docsUrl: 'https://app.netlify.com/user/applications#personal-access-tokens',
    steps: [
      'Na Netlify: User settings → Applications → Personal access tokens → New access token.',
      'Copie o token ao criar e cole aqui.',
      'A Netlify não informa o valor da fatura pela API; o custo segue vindo da ficha técnica.'
    ]
  }
};

export const PROVIDER_ORDER: IntegrationProvider[] = ['stripe', 'hostinger', 'netlify'];
