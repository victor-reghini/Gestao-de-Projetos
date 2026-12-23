/**
 * Cores com contraste garantido (WCAG 2.x).
 * A cor de destaque é escolhida pelo usuário, então nada aqui assume um azul: o texto sobre o destaque,
 * o destaque sobre a superfície e o texto colorido sobre a superfície são ajustados até atingirem o contraste mínimo.
 */

export type Rgb = [number, number, number];
export type ThemeName = 'light' | 'dark';

export function parseHex(input: string): Rgb | null {
  let c = (input || '').trim().replace(/^#/, '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return null;
  const n = parseInt(c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const toHex = ([r, g, b]: Rgb): string =>
  '#' + [r, g, b].map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

export function luminance([r, g, b]: Rgb): number {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb([h, s, l]: [number, number, number]): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255];
}

/** Clareia (amount > 0) ou escurece (amount < 0) mantendo o matiz. amount em pontos de luminosidade HSL (0–1). */
export function shift(rgb: Rgb, amount: number): Rgb {
  const [h, s, l] = rgbToHsl(rgb);
  return hslToRgb([h, s, Math.min(1, Math.max(0, l + amount))]);
}

/** Move `color` na direção dada até ter `min` de contraste contra `against` (ou chegar ao limite). */
export function ensureContrast(color: Rgb, against: Rgb, min: number, direction: 'lighter' | 'darker'): Rgb {
  let out = color;
  // margem pequena: o arredondamento para #RRGGBB pode tirar uns centésimos do contraste
  for (let i = 0; i < 40 && contrastRatio(out, against) < min + 0.05; i++) {
    out = shift(out, direction === 'lighter' ? 0.025 : -0.025);
  }
  return out;
}

const DARK_SURFACE: Rgb = [0x11, 0x1a, 0x2e];
const LIGHT_SURFACE: Rgb = [0xff, 0xff, 0xff];
const INK: Rgb = [0x0b, 0x12, 0x20];
const WHITE: Rgb = [255, 255, 255];

export interface AccentTokens {
  /** Preenchimento (botões, barras). */
  primary: string;
  primaryHover: string;
  /** Texto sobre o preenchimento (branco ou quase preto, o que tiver mais contraste). */
  contrast: string;
  /** Texto/ícone colorido sobre a superfície (links, itens ativos). */
  text: string;
  textHover: string;
}

export const DEFAULT_ACCENT = '#2563eb';

export function deriveAccent(hex: string, theme: ThemeName): AccentTokens {
  const base = parseHex(hex) ?? (parseHex(DEFAULT_ACCENT) as Rgb);
  const surface = theme === 'dark' ? DARK_SURFACE : LIGHT_SURFACE;
  // o preenchimento precisa se destacar da superfície (componentes de interface: 3:1)
  const primary = ensureContrast(base, surface, 3, theme === 'dark' ? 'lighter' : 'darker');
  const hover = theme === 'dark' ? shift(primary, 0.07) : shift(primary, -0.08);
  const onPrimary = (c: Rgb): Rgb => (contrastRatio(WHITE, c) >= contrastRatio(INK, c) ? WHITE : INK);
  // texto colorido legível sobre a superfície (4.5:1)
  const text = ensureContrast(base, surface, 4.5, theme === 'dark' ? 'lighter' : 'darker');
  const textHover = ensureContrast(theme === 'dark' ? shift(text, 0.1) : shift(text, -0.1), surface, 4.5, theme === 'dark' ? 'lighter' : 'darker');
  return {
    primary: toHex(primary),
    primaryHover: toHex(hover),
    contrast: toHex(onPrimary(primary)),
    text: toHex(text),
    textHover: toHex(textHover)
  };
}

/** Aviso amigável quando a cor escolhida precisa ser ajustada para ficar legível. */
export function accentWarning(hex: string, theme: ThemeName): string | null {
  const base = parseHex(hex);
  if (!base) return 'Cor inválida. Use o formato #RRGGBB.';
  const t = deriveAccent(hex, theme);
  return t.primary.toLowerCase() !== toHex(base).toLowerCase()
    ? 'Essa cor é muito parecida com o fundo do tema atual; ela será ajustada automaticamente para manter a leitura.'
    : null;
}
