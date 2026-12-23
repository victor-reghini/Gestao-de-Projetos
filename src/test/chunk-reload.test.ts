import { describe, it, expect, vi } from 'vitest';
import { isChunkLoadError, reloadOnceForNewVersion, installChunkErrorRecovery } from '@/utils/chunkReload';

const memStore = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('recuperação de chunk antigo após deploy', () => {
  it('reconhece o erro do navegador (Chrome, Firefox, Safari)', () => {
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: https://x/assets/flowDiagram-ABC.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Parse error on line 2: Syntax error in text'))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });

  it('recarrega uma única vez por minuto (nunca entra em loop)', () => {
    const store = memStore(); const reload = vi.fn();
    expect(reloadOnceForNewVersion(store, reload, 1_000_000)).toBe(true);
    expect(reloadOnceForNewVersion(store, reload, 1_030_000)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadOnceForNewVersion(store, reload, 1_061_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('o evento vite:preloadError dispara a recarga e é tratado (preventDefault)', () => {
    const reload = vi.fn();
    const orig = window.location;
    Object.defineProperty(window, 'location', { value: { ...orig, reload }, configurable: true });
    sessionStorage.clear();
    installChunkErrorRecovery(window);
    const ev = new Event('vite:preloadError', { cancelable: true });
    window.dispatchEvent(ev);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
    const ev2 = new Event('vite:preloadError', { cancelable: true });
    window.dispatchEvent(ev2);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(ev2.defaultPrevented).toBe(false);
    Object.defineProperty(window, 'location', { value: orig, configurable: true });
  });
});
