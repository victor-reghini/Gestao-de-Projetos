import { linkWithPopup, User as FirebaseUser } from 'firebase/auth';
import { googleProvider } from './firebase';

export type ProviderKey = 'password' | 'google';

const PROVIDER_IDS: Record<ProviderKey, string> = { password: 'password', google: 'google.com' };

/** Provedores de login já vinculados à conta (e-mail/senha, Google). */
export function getLinkedProviders(fbUser: Pick<FirebaseUser, 'providerData'> | null | undefined): Record<ProviderKey, boolean> {
  const ids = new Set((fbUser?.providerData ?? []).map(p => p?.providerId));
  return { password: ids.has(PROVIDER_IDS.password), google: ids.has(PROVIDER_IDS.google) };
}

const LINK_ERRORS: Record<string, string> = {
  'auth/credential-already-in-use': 'Esta conta Google já está vinculada a outro usuário do sistema.',
  'auth/provider-already-linked': 'Sua conta já tem o Google vinculado.',
  'auth/email-already-in-use': 'O e-mail dessa conta Google já pertence a outro usuário.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.',
  'auth/unauthorized-domain': 'Este domínio não está autorizado no Firebase Authentication.',
  'auth/operation-not-allowed': 'O login com Google não está habilitado no Firebase Authentication.'
};

/** Traduz erros do Firebase; retorna null quando o usuário apenas fechou/cancelou a janela. */
export function linkErrorMessage(error: unknown): string | null {
  const code = (error as { code?: string })?.code;
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  if (code && LINK_ERRORS[code]) return LINK_ERRORS[code];
  return (error as Error)?.message || 'Não foi possível vincular a conta Google.';
}

/**
 * Vincula o Google à conta atual ("Adicionar conta"): o usuário passa a entrar por e-mail/senha OU Google
 * mantendo os mesmos dados. Lança Error com mensagem em português; retorna false se o usuário cancelou.
 */
export async function linkGoogleAccount(
  fbUser: FirebaseUser,
  link: typeof linkWithPopup = linkWithPopup
): Promise<boolean> {
  if (getLinkedProviders(fbUser).google) throw new Error(LINK_ERRORS['auth/provider-already-linked']);
  try {
    await link(fbUser, googleProvider);
    await fbUser.reload();
    return true;
  } catch (error) {
    const message = linkErrorMessage(error);
    if (message === null) return false;
    throw new Error(message);
  }
}
