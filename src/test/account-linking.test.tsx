import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { getLinkedProviders, linkErrorMessage, linkGoogleAccount } from '@/services/accountLinking';

const user = (ids: string[]) => ({ providerData: ids.map(providerId => ({ providerId })), reload: vi.fn().mockResolvedValue(undefined) }) as any;

describe('vínculo de conta Google', () => {
  it('detecta os provedores já vinculados', () => {
    expect(getLinkedProviders(user(['password']))).toEqual({ password: true, google: false });
    expect(getLinkedProviders(user(['password', 'google.com']))).toEqual({ password: true, google: true });
    expect(getLinkedProviders(null)).toEqual({ password: false, google: false });
  });

  it('vincula via popup e recarrega o usuário', async () => {
    const fb = user(['password']);
    const link = vi.fn().mockResolvedValue({});
    await expect(linkGoogleAccount(fb, link as any)).resolves.toBe(true);
    expect(link).toHaveBeenCalledTimes(1);
    expect(fb.reload).toHaveBeenCalled();
  });

  it('não tenta vincular de novo quando o Google já está conectado', async () => {
    const link = vi.fn();
    await expect(linkGoogleAccount(user(['google.com']), link as any)).rejects.toThrow(/já tem o Google/);
    expect(link).not.toHaveBeenCalled();
  });

  it('cancelamento do popup não é erro; conflito vira mensagem clara', async () => {
    const closed = vi.fn().mockRejectedValue({ code: 'auth/popup-closed-by-user' });
    await expect(linkGoogleAccount(user(['password']), closed as any)).resolves.toBe(false);
    const inUse = vi.fn().mockRejectedValue({ code: 'auth/credential-already-in-use' });
    await expect(linkGoogleAccount(user(['password']), inUse as any)).rejects.toThrow(/outro usuário/);
    expect(linkErrorMessage({ code: 'auth/popup-blocked' })).toMatch(/pop-ups/);
    expect(linkErrorMessage(new Error('x'))).toBe('x');
  });
});

describe('ConnectedAccounts', () => {
  it('não aparece no modo demonstração e mostra o botão para conta real', async () => {
    vi.resetModules();
    vi.doMock('@/context/AuthContext', () => ({ useAuth: () => ({ firebaseUser: null }) }));
    const { ConnectedAccounts: Demo } = await import('@/components/profile/ConnectedAccounts');
    const { container } = render(<Demo />);
    expect(container).toBeEmptyDOMElement();

    vi.resetModules();
    const real = user(['password']);
    vi.doMock('@/context/AuthContext', () => ({ useAuth: () => ({ firebaseUser: real }) }));
    const linkMock = vi.fn().mockResolvedValue({});
    vi.doMock('firebase/auth', async (orig) => ({ ...(await orig<any>()), linkWithPopup: linkMock }));
    const { ConnectedAccounts: Real } = await import('@/components/profile/ConnectedAccounts');
    render(<Real />);
    fireEvent.click(screen.getByText('Adicionar conta Google'));
    await waitFor(() => expect(linkMock).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/vinculada/));
  });
});
