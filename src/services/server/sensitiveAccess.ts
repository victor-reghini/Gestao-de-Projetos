import { createPublicKey, verify as cryptoVerify, type JsonWebKey } from 'node:crypto';
import { mayContainSensitive, redactSensitive } from '../../utils/sensitive';

/**
 * Quem pode ver textos sensíveis e como a resposta da API é "limpa" para os demais.
 *
 * A identidade do navegador NÃO vem do cabeçalho X-User-Id (qualquer um pode forjá-lo; o uid do dono
 * aparece nos dados públicos). Vem de um ID token do Firebase (X-Firebase-Token), verificado aqui com
 * as chaves públicas do Google, ou de um token de API do usuário.
 */

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

type Jwk = JsonWebKey & { kid?: string };
let jwksCache: { keys: Jwk[]; expires: number } | null = null;
let warnedMissingProject = false;

export interface TokenVerifyDeps {
  projectId?: string;
  fetchJwks?: () => Promise<Jwk[]>;
  now?: () => number; // ms
}

async function defaultFetchJwks(): Promise<Jwk[]> {
  if (jwksCache && jwksCache.expires > Date.now()) return jwksCache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error(`JWKS HTTP ${res.status}`);
  const data = (await res.json()) as { keys: Jwk[] };
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1] || 3600);
  jwksCache = { keys: data.keys, expires: Date.now() + maxAge * 1000 };
  return data.keys;
}

export function getFirebaseProjectId(): string | undefined {
  const id = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  if (!id && !warnedMissingProject) {
    warnedMissingProject = true;
    console.warn('[sensíveis] FIREBASE_PROJECT_ID não definido: nenhum login do navegador será reconhecido e os textos sensíveis ficarão ocultos para todos.');
  }
  return id || undefined;
}

const b64 = (s: string) => Buffer.from(s, 'base64url');

export interface FirebaseClaims {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
  picture?: string;
}

/** Retorna o uid do ID token do Firebase se (e somente se) ele for válido para este projeto. */
export async function verifyFirebaseIdToken(token: string | undefined, deps: TokenVerifyDeps = {}): Promise<string | null> {
  return (await verifyFirebaseIdTokenClaims(token, deps))?.uid ?? null;
}

/** Igual a verifyFirebaseIdToken, mas devolve também e-mail, nome e foto (já verificados). */
export async function verifyFirebaseIdTokenClaims(token: string | undefined, deps: TokenVerifyDeps = {}): Promise<FirebaseClaims | null> {
  if (!token) return null;
  const projectId = deps.projectId ?? getFirebaseProjectId();
  if (!projectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(b64(parts[0]).toString('utf8'));
    const payload = JSON.parse(b64(parts[1]).toString('utf8'));
    if (header.alg !== 'RS256' || !header.kid) return null;

    const nowSec = Math.floor((deps.now?.() ?? Date.now()) / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat === 'number' && payload.iat > nowSec + 300) return null;

    const keys = await (deps.fetchJwks ?? defaultFetchJwks)();
    const jwk = keys.find(k => k.kid === header.kid);
    if (!jwk) return null;
    const ok = cryptoVerify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: 'jwk' }), b64(parts[2]));
    if (!ok) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: payload.email_verified === true,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      picture: typeof payload.picture === 'string' ? payload.picture : undefined
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Limpeza da resposta
// ---------------------------------------------------------------------------

export interface ViewableProjects {
  /** Super usuário vê tudo. */
  all?: boolean;
  ids: Set<string>;
}

export interface RedactDeps {
  /** Dos projectIds dados, quais o usuário enxerga por completo (dono, membro ou super usuário). */
  resolveViewable: (projectIds: string[], viewerId: string) => Promise<ViewableProjects>;
}

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
const isObj = (v: unknown): v is { [k: string]: Json } => typeof v === 'object' && v !== null && !Array.isArray(v);
const isProjectLike = (o: { [k: string]: Json }) => typeof o.slug === 'string' && typeof o.ownerId === 'string';

function collectProjectIds(node: Json, into: Set<string>) {
  if (Array.isArray(node)) return node.forEach(n => collectProjectIds(n, into));
  if (!isObj(node)) return;
  if (typeof node.projectId === 'string') into.add(node.projectId);
  if (isProjectLike(node) && typeof node.id === 'string') into.add(node.id);
  Object.values(node).forEach(v => collectProjectIds(v, into));
}

/** Remove os trechos sensíveis de todo texto da resposta que o `viewerId` não pode ver. */
export async function redactJsonForViewer(data: Json, viewerId: string | null, deps: RedactDeps): Promise<Json> {
  const ids = new Set<string>();
  collectProjectIds(data, ids);
  const viewable: ViewableProjects = viewerId && ids.size > 0
    ? await deps.resolveViewable([...ids], viewerId).catch(() => ({ ids: new Set<string>() }))
    : { ids: new Set<string>() };

  const canSeeProject = (projectId: string) => Boolean(viewerId) && (viewable.all || viewable.ids.has(projectId));

  const walk = (node: Json, allowed: boolean): Json => {
    if (typeof node === 'string') return allowed ? node : redactSensitive(node);
    if (Array.isArray(node)) return node.map(n => walk(n, allowed));
    if (!isObj(node)) return node;

    let here = allowed;
    if (typeof node.projectId === 'string') {
      here = canSeeProject(node.projectId);
    } else if (isProjectLike(node)) {
      const members = Array.isArray(node.members) ? node.members : [];
      here = Boolean(viewerId) && (
        node.ownerId === viewerId ||
        members.some(m => isObj(m) && m.userId === viewerId) ||
        (typeof node.id === 'string' && canSeeProject(node.id))
      );
    } else if (typeof node.ownerId === 'string') {
      // ideia (ou outro item pessoal): só o dono
      here = Boolean(viewerId) && (node.ownerId === viewerId || Boolean(viewable.all));
    }
    const out: { [k: string]: Json } = {};
    for (const [k, v] of Object.entries(node)) {
      // Links de anexos funcionam como chave de acesso ao arquivo: só dono/membros os recebem.
      if (k === 'attachments' && !here) continue;
      out[k] = walk(v, here);
    }
    return out;
  };

  return walk(data, false);
}

/** Há algo a limpar? (texto sensível ou anexos). */
const needsRedaction = (body: string) => mayContainSensitive(body) || body.includes('"attachments":[{');

export async function redactResponseBody(
  body: string,
  viewerId: string | null,
  deps: RedactDeps
): Promise<string> {
  if (!needsRedaction(body)) return body;
  try {
    const parsed = JSON.parse(body) as Json;
    return JSON.stringify(await redactJsonForViewer(parsed, viewerId, deps));
  } catch {
    return body; // não é JSON
  }
}
