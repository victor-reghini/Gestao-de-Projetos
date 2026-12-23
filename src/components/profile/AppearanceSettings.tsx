import React, { useState } from 'react';
import { Check, Monitor, Moon, Sun, RotateCcw } from 'lucide-react';
import { useSystemSettings } from '@/context/SystemSettingsContext';
import { ACCENT_PRESETS, type ThemeMode } from '@/services/appearanceService';
import { accentWarning, contrastRatio, deriveAccent, parseHex, type Rgb } from '@/utils/color';

const MODES: { value: ThemeMode; label: string; hint: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Claro', hint: 'Fundo claro', icon: <Sun className="w-4 h-4" /> },
  { value: 'dark', label: 'Escuro', hint: 'Fundo escuro', icon: <Moon className="w-4 h-4" /> },
  { value: 'auto', label: 'Automático', hint: 'Segue o seu sistema', icon: <Monitor className="w-4 h-4" /> }
];

/** Escolha pessoal de tema e cor de destaque (vale neste navegador; o padrão do sistema é definido pelo superusuário). */
export const AppearanceSettings: React.FC = () => {
  const { settings, appearance, effectiveTheme, setAppearance, resetAppearance } = useSystemSettings();
  const accent = appearance.accent || settings.primaryColor;
  const [custom, setCustom] = useState(accent);
  const mode = appearance.mode;
  const isPreset = ACCENT_PRESETS.some(p => p.hex.toLowerCase() === custom.toLowerCase());
  const warning = isPreset ? null : accentWarning(custom, effectiveTheme);
  const tokens = deriveAccent(accent, effectiveTheme);
  const ratio = contrastRatio(parseHex(tokens.contrast) as Rgb, parseHex(tokens.primary) as Rgb);
  const customized = !!(appearance.mode || appearance.accent);

  const applyCustom = (value: string) => {
    setCustom(value);
    if (/^#[0-9a-fA-F]{6}$/.test(value)) setAppearance({ accent: value.toLowerCase() });
  };

  return (
    <section aria-labelledby="aparencia-titulo" className="mt-10 pt-6 border-t border-slate-800">
      <div className="flex items-center justify-between gap-3 mb-1">
        <h3 id="aparencia-titulo" className="text-lg font-bold text-white">Aparência</h3>
        {customized && (
          <button type="button" onClick={() => { resetAppearance(); setCustom(settings.primaryColor); }} className="btn btn-ghost btn-sm text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Usar o padrão do sistema
          </button>
        )}
      </div>
      <p className="text-xs text-slate-400 mb-5">Vale para você neste navegador. Sem escolha, usamos o padrão definido pelo administrador.</p>

      <div role="radiogroup" aria-label="Tema" className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-6">
        {MODES.map(m => {
          const active = mode === m.value || (!mode && m.value === settings.theme);
          return (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setAppearance({ mode: m.value })}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-colors"
              style={{
                borderColor: active ? 'var(--primary)' : 'var(--border-slate)',
                background: active ? 'color-mix(in srgb, var(--primary) 10%, transparent)' : 'transparent'
              }}
            >
              <span style={{ color: active ? 'var(--primary-text)' : 'var(--text-muted)' }}>{m.icon}</span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white">{m.label}</span>
                <span className="block text-[11px] text-slate-400">{m.hint}</span>
              </span>
              {active && <Check className="w-4 h-4 ml-auto shrink-0" style={{ color: 'var(--primary-text)' }} />}
            </button>
          );
        })}
      </div>

      <p className="text-sm font-semibold text-slate-200 mb-2">Cor de destaque</p>
      <div className="flex flex-wrap items-center gap-2 mb-3" role="radiogroup" aria-label="Cor de destaque">
        {ACCENT_PRESETS.map(p => {
          const active = accent.toLowerCase() === p.hex.toLowerCase();
          return (
            <button
              key={p.hex}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={p.name}
              title={p.name}
              onClick={() => { setCustom(p.hex); setAppearance({ accent: p.hex }); }}
              className="w-8 h-8 rounded-full flex items-center justify-center border-2 transition-transform hover:scale-110"
              style={{ backgroundColor: p.hex, borderColor: active ? 'var(--text-strong)' : 'transparent' }}
            >
              {active && <Check className="w-4 h-4" style={{ color: deriveAccent(p.hex, effectiveTheme).contrast }} />}
            </button>
          );
        })}
        <label className="flex items-center gap-2 ml-2 text-xs text-slate-400">
          Outra cor
          <input
            type="color"
            aria-label="Escolher outra cor"
            value={/^#[0-9a-fA-F]{6}$/.test(custom) ? custom : '#2563eb'}
            onChange={e => applyCustom(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer bg-transparent border border-slate-700"
          />
          <input
            type="text"
            aria-label="Código da cor (#RRGGBB)"
            value={custom}
            onChange={e => applyCustom(e.target.value)}
            maxLength={7}
            className="input !w-24 !py-1 text-xs font-mono"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center rounded-lg px-3 py-1.5 font-semibold" style={{ background: 'var(--primary)', color: 'var(--primary-contrast)' }}>Botão</span>
        <span className="font-semibold" style={{ color: 'var(--primary-text)' }}>Link e item ativo</span>
        <span className="text-slate-400">Contraste do texto no botão: {ratio.toFixed(1)}:1 {ratio >= 4.5 ? '✓' : ''}</span>
      </div>
      {warning && <p role="status" className="text-xs text-amber-400 mt-2">{warning}</p>}
    </section>
  );
};
