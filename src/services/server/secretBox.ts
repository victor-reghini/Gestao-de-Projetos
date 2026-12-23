import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Cofre de segredos: AES-256-GCM com chave derivada no servidor.
 *
 * A chave vem de INTEGRATIONS_SECRET (recomendado) ou, na falta dela, é derivada de DATABASE_URL, que já
 * existe só no servidor. Assim um vazamento do banco sozinho não revela os tokens. Trocar a senha do banco
 * (ou o INTEGRATIONS_SECRET) invalida os tokens salvos: a pessoa só precisa informá-los de novo.
 */

const VERSION = 'v1';

export class SecretBoxError extends Error {}

function masterMaterial(env: NodeJS.ProcessEnv = process.env): string {
  const material = env.INTEGRATIONS_SECRET || env.DATABASE_URL;
  if (!material) throw new SecretBoxError('Sem chave de criptografia no servidor (defina INTEGRATIONS_SECRET).');
  return material;
}

function deriveKey(env?: NodeJS.ProcessEnv): Buffer {
  return Buffer.from(hkdfSync('sha256', masterMaterial(env), 'gestor-de-projetos', 'integration-credentials-v1', 32));
}

export function isSecretBoxAvailable(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.INTEGRATIONS_SECRET || env.DATABASE_URL);
}

/** `v1.<iv>.<tag>.<texto cifrado>` em base64url. O contexto (dono+provedor) entra como dado autenticado. */
export function encryptSecret(plain: string, context: string, env?: NodeJS.ProcessEnv): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveKey(env), iv);
  cipher.setAAD(Buffer.from(context));
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [VERSION, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), enc.toString('base64url')].join('.');
}

export function decryptSecret(box: string, context: string, env?: NodeJS.ProcessEnv): string {
  const [version, iv, tag, data] = String(box).split('.');
  if (version !== VERSION || !iv || !tag || !data) throw new SecretBoxError('Segredo salvo em formato desconhecido.');
  try {
    const decipher = createDecipheriv('aes-256-gcm', deriveKey(env), Buffer.from(iv, 'base64url'));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    throw new SecretBoxError('Não foi possível abrir o token salvo (a chave do servidor mudou?). Informe-o novamente.');
  }
}
