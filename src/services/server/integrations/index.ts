import type { IntegrationProvider, IntegrationResult, IntegrationSummary } from '../../../types/integrations';
import { FetchLike, IntegrationError, defaultFetch } from './http';
import { fetchStripe, testStripe, validateStripeKey } from './stripe';
import { fetchHostinger, testHostinger, validateHostingerToken } from './hostinger';
import { fetchNetlify, testNetlify, validateNetlifyToken } from './netlify';

export { IntegrationError } from './http';

export const PROVIDERS: IntegrationProvider[] = ['stripe', 'hostinger', 'netlify'];
export const isProvider = (v: unknown): v is IntegrationProvider => PROVIDERS.includes(v as IntegrationProvider);

interface Connector {
  validate(secret: string): string | null;
  test(secret: string, f: FetchLike): Promise<{ label: string }>;
  fetch(secret: string, f: FetchLike): Promise<IntegrationSummary>;
}

const CONNECTORS: Record<IntegrationProvider, Connector> = {
  stripe: { validate: validateStripeKey, test: testStripe, fetch: (s, f) => fetchStripe(s, f) },
  hostinger: { validate: validateHostingerToken, test: testHostinger, fetch: fetchHostinger },
  netlify: { validate: validateNetlifyToken, test: testNetlify, fetch: fetchNetlify }
};

/** Confere o formato e testa o token no provedor. Lança IntegrationError com mensagem para a pessoa. */
export async function verifyCredential(provider: IntegrationProvider, secret: string, f: FetchLike = defaultFetch): Promise<{ label: string }> {
  const problem = CONNECTORS[provider].validate(secret);
  if (problem) throw new IntegrationError(problem);
  return CONNECTORS[provider].test(secret, f);
}

export async function loadSummary(provider: IntegrationProvider, secret: string, f: FetchLike = defaultFetch): Promise<IntegrationResult> {
  const fetchedAt = new Date().toISOString();
  try {
    return { provider, ok: true, fetchedAt, data: await CONNECTORS[provider].fetch(secret, f) };
  } catch (err) {
    return { provider, ok: false, fetchedAt, error: err instanceof IntegrationError ? err.message : 'Falha inesperada ao consultar o provedor.' };
  }
}
