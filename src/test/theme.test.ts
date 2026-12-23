import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { contrastRatio, deriveAccent, parseHex, accentWarning, type Rgb } from '@/utils/color';
import { applyAppearance, getAppearance, resolveTheme, saveAppearance, ACCENT_PRESETS, APPEARANCE_KEY, THEME_TOKENS_KEY } from '@/services/appearanceService';

const rgb = (h: string) => parseHex(h) as Rgb;
const SURFACE = { dark: rgb('#111a2e'), light: rgb('#ffffff') };

describe('contraste da cor de destaque', () => {
  const samples = ['#2563eb', '#ffff00', '#000000', '#ffffff', '#111a2e', '#f5f7fa', '#ff00ff', '#00ffff', '#7c3aed', '#16a34a', '#475569', '#fde047', '#1e1b4b'];
  for (const theme of ['dark', 'light'] as const) {
    it.each(samples)(`(${theme}) %s: texto sobre o botão ≥ 4.5, botão ≥ 3 e texto colorido ≥ 4.5 sobre a superfície`, hex => {
      const t = deriveAccent(hex, theme);
      expect(contrastRatio(rgb(t.contrast), rgb(t.primary))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(rgb(t.primary), SURFACE[theme])).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(rgb(t.text), SURFACE[theme])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(rgb(t.textHover), SURFACE[theme])).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('os presets do app já têm contraste adequado nos dois temas', () => {
    for (const p of ACCENT_PRESETS) for (const theme of ['dark', 'light'] as const) {
      const t = deriveAccent(p.hex, theme);
      expect(contrastRatio(rgb(t.contrast), rgb(t.primary))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('cor inválida cai no azul padrão e avisa', () => {
    expect(deriveAccent('xyz', 'dark').primary).toBe(deriveAccent('#2563eb', 'dark').primary);
    expect(accentWarning('xyz', 'dark')).toMatch(/inválida/);
  });

  it('avisa quando a cor se confunde com o fundo e ajusta sozinha', () => {
    expect(accentWarning('#111a2e', 'dark')).toMatch(/ajustada/);
    expect(accentWarning('#2563eb', 'dark')).toBeNull();
  });
});

describe('tema: padrão do sistema + escolha pessoal', () => {
  beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute('data-theme'); document.documentElement.removeAttribute('style'); });

  it('sem escolha vale o padrão do sistema; com escolha vale a do usuário', () => {
    expect(resolveTheme(undefined, 'dark', false)).toBe('dark');
    expect(resolveTheme(undefined, 'light', true)).toBe('light');
    expect(resolveTheme('light', 'dark', true)).toBe('light');
    expect(resolveTheme('dark', 'light', false)).toBe('dark');
  });

  it('automático acompanha o sistema operacional', () => {
    expect(resolveTheme('auto', 'light', true)).toBe('dark');
    expect(resolveTheme('auto', 'dark', false)).toBe('light');
  });

  it('applyAppearance grava data-theme, os tokens de destaque e o cache usado antes da primeira pintura', () => {
    const sys = { theme: 'dark' as const, primaryColor: '#2563eb', secondaryColor: '#8b5cf6' };
    applyAppearance(sys, { mode: 'light', accent: '#16a34a' });
    const root = document.documentElement;
    expect(root.getAttribute('data-theme')).toBe('light');
    const t = deriveAccent('#16a34a', 'light');
    expect(root.style.getPropertyValue('--primary')).toBe(t.primary);
    expect(root.style.getPropertyValue('--primary-contrast')).toBe(t.contrast);
    const cached = JSON.parse(localStorage.getItem(THEME_TOKENS_KEY)!);
    expect(cached.theme).toBe('light');
    expect(cached.vars['--primary']).toBe(t.primary);
  });

  it('a cor do usuário vence a do sistema; sem ela vale a do sistema', () => {
    const sys = { theme: 'dark' as const, primaryColor: '#7c3aed', secondaryColor: '#8b5cf6' };
    expect(applyAppearance(sys, {}).accent).toBe('#7c3aed');
    expect(applyAppearance(sys, { accent: '#dc2626' }).accent).toBe('#dc2626');
  });

  it('a escolha é guardada, validada e pode ser apagada', () => {
    saveAppearance({ mode: 'dark', accent: '#dc2626' });
    expect(getAppearance()).toEqual({ mode: 'dark', accent: '#dc2626' });
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ mode: 'neon', accent: 'vermelho' }));
    expect(getAppearance()).toEqual({});
    saveAppearance({});
    expect(localStorage.getItem(APPEARANCE_KEY)).toBeNull();
  });
});

describe('index.css: tudo é token', () => {
  const css = readFileSync('src/index.css', 'utf8');
  // fora dos blocos de definição dos temas não pode sobrar cor fixa: senão o tema claro quebra de novo
  const afterTokens = css.slice(css.indexOf('* {\n  box-sizing'));
  it('sem cores hexadecimais fixas depois dos tokens', () => {
    expect(afterTokens.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
  });
  it('sem rgb()/rgba() fixos (exceto sombras)', () => {
    const offenders = afterTokens.split('\n').filter(l => /rgba?\(/.test(l) && !/box-shadow/.test(l));
    expect(offenders).toEqual([]);
  });
  it('o tema claro redefine superfícies, texto e linhas', () => {
    const light = css.slice(css.indexOf('[data-theme="light"] {'), css.indexOf('* {\n  box-sizing'));
    for (const token of ['--bg-main', '--bg-surface', '--text-primary', '--s-300', '--line-3', '--primary-text', '--ok-400', '--danger-400']) {
      expect(light).toContain(token + ':');
    }
  });
});
