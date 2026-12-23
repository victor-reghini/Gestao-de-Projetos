import type { SystemSettings } from '@/types';
import { deriveAccent, DEFAULT_ACCENT, type ThemeName } from '@/utils/color';

/**
 * Aparência = escolha PESSOAL do usuário (neste navegador), por cima do padrão definido pelo superusuário.
 *  - mode:   'light' | 'dark' | 'auto' (acompanha o sistema operacional). Sem escolha, vale o tema padrão do sistema.
 *  - accent: cor de destaque. Sem escolha, vale a cor padrão do sistema.
 */
export type ThemeMode = 'light' | 'dark' | 'auto';
export interface Appearance {
  mode?: ThemeMode;
  accent?: string;
}

export const APPEARANCE_KEY = 'gestao_appearance';
/** Tokens já calculados; o script de index.html os aplica antes da primeira pintura (sem "piscar"). */
export const THEME_TOKENS_KEY = 'gestao_theme_tokens';

export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Azul', hex: '#2563eb' },
  { name: 'Índigo', hex: '#4f46e5' },
  { name: 'Violeta', hex: '#7c3aed' },
  { name: 'Rosa', hex: '#db2777' },
  { name: 'Vermelho', hex: '#dc2626' },
  { name: 'Laranja', hex: '#ea580c' },
  { name: 'Verde', hex: '#16a34a' },
  { name: 'Turquesa', hex: '#0d9488' },
  { name: 'Grafite', hex: '#475569' }
];

export function getAppearance(): Appearance {
  try {
    const raw = localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw);
    const out: Appearance = {};
    if (v.mode === 'light' || v.mode === 'dark' || v.mode === 'auto') out.mode = v.mode;
    if (typeof v.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.accent)) out.accent = v.accent;
    return out;
  } catch {
    return {};
  }
}

export function saveAppearance(next: Appearance): void {
  try {
    if (!next.mode && !next.accent) localStorage.removeItem(APPEARANCE_KEY);
    else localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next));
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
}

export function prefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(mode: ThemeMode | undefined, systemDefault: ThemeName, osPrefersDark: boolean = prefersDark()): ThemeName {
  if (mode === 'light' || mode === 'dark') return mode;
  if (mode === 'auto') return osPrefersDark ? 'dark' : 'light';
  return systemDefault === 'light' ? 'light' : 'dark';
}

export interface AppliedAppearance {
  theme: ThemeName;
  accent: string;
}

export function applyAppearance(system: Pick<SystemSettings, 'theme' | 'primaryColor' | 'secondaryColor'>, appearance: Appearance): AppliedAppearance {
  const theme = resolveTheme(appearance.mode, system.theme);
  const accent = appearance.accent || system.primaryColor || DEFAULT_ACCENT;
  if (typeof document === 'undefined') return { theme, accent };

  const root = document.documentElement;
  root.setAttribute('data-theme', theme);

  const t = deriveAccent(accent, theme);
  const vars: Record<string, string> = {
    '--primary': t.primary,
    '--primary-hover': t.primaryHover,
    '--primary-contrast': t.contrast,
    '--primary-text': t.text,
    '--primary-text-hover': t.textHover
  };
  if (system.secondaryColor) vars['--accent-purple'] = system.secondaryColor;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#ffffff' : '#111a2e');

  try {
    localStorage.setItem(THEME_TOKENS_KEY, JSON.stringify({ theme, vars }));
  } catch {
    /* ignora */
  }
  return { theme, accent };
}
