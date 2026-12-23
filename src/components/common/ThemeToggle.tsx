import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useSystemSettings } from '@/context/SystemSettingsContext';

/** Alterna entre claro e escuro (vira a escolha pessoal do usuário; mais opções em Meu Perfil → Aparência). */
export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { effectiveTheme, setAppearance } = useSystemSettings();
  const toDark = effectiveTheme === 'light';
  const label = toDark ? 'Mudar para o tema escuro' : 'Mudar para o tema claro';
  return (
    <button
      type="button"
      onClick={() => setAppearance({ mode: toDark ? 'dark' : 'light' })}
      title={label}
      aria-label={label}
      className={`p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors ${className}`}
    >
      {toDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
    </button>
  );
};
