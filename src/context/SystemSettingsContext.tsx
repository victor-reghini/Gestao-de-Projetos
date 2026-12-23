import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { SystemSettings } from '@/types';
import { SystemSettingsService } from '@/services/systemSettingsService';
import { applyAppearance, getAppearance, saveAppearance, resolveTheme, type Appearance } from '@/services/appearanceService';
import type { ThemeName } from '@/utils/color';
import { useAuth } from './AuthContext';

interface SystemSettingsContextType {
  settings: SystemSettings;
  /** Escolha pessoal (tema e cor), por cima do padrão do sistema. */
  appearance: Appearance;
  /** Tema que está de fato em uso (claro ou escuro), já resolvido. */
  effectiveTheme: ThemeName;
  setAppearance: (next: Partial<Appearance>) => void;
  resetAppearance: () => void;
  isSuperUser: boolean;
  loading: boolean;
  updateSettings: (newSettings: Partial<SystemSettings>) => Promise<void>;
  reloadSettings: () => Promise<void>;
}

const SystemSettingsContext = createContext<SystemSettingsContextType | undefined>(undefined);

export const SystemSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SystemSettings>(() => {
    const initial = SystemSettingsService.getLocalSettings();
    SystemSettingsService.applyTheme(initial);
    return initial;
  });
  const [appearance, setAppearanceState] = useState<Appearance>(() => getAppearance());
  const [osDark, setOsDark] = useState<boolean>(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  // Reaplica sempre que o padrão do sistema, a escolha pessoal ou (no modo automático) o tema do sistema operacional mudam.
  useEffect(() => {
    applyAppearance(settings, appearance);
  }, [settings, appearance, osDark]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setOsDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Várias abas abertas: a mudança feita em uma vale para as outras
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === 'gestao_appearance') setAppearanceState(getAppearance()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setAppearance = useCallback((next: Partial<Appearance>) => {
    setAppearanceState(prev => {
      const merged = { ...prev, ...next };
      saveAppearance(merged);
      return merged;
    });
  }, []);

  const resetAppearance = useCallback(() => {
    saveAppearance({});
    setAppearanceState({});
  }, []);

  const effectiveTheme = resolveTheme(appearance.mode, settings.theme, osDark);
  const [isSuperUser, setIsSuperUser] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Carrega configurações do sistema do Cloud SQL
  const reloadSettings = useCallback(async () => {
    try {
      const loaded = await SystemSettingsService.loadSettings();
      setSettings(loaded);
    } catch (err) {
      console.warn('[SystemSettingsContext] Erro ao recarregar configurações:', err);
    }
  }, []);

  // Validação estrita do Super Usuário no banco de dados relacional
  useEffect(() => {
    let isMounted = true;

    async function verifySuperUser() {
      if (!user) {
        if (isMounted) setIsSuperUser(false);
        return;
      }

      try {
        const hasSuperRole = await SystemSettingsService.checkIsSuperUser(user.id, user.email);
        if (isMounted) {
          setIsSuperUser(hasSuperRole);
        }
      } catch (err) {
        console.warn('[SystemSettingsContext] Erro ao validar superusuário no banco:', err);
        if (isMounted) setIsSuperUser(false);
      }
    }

    verifySuperUser();

    return () => {
      isMounted = false;
    };
  }, [user]);

  // Carga inicial das configurações
  useEffect(() => {
    reloadSettings().finally(() => setLoading(false));
  }, [reloadSettings]);

  // Atualizar configurações (apenas para superusuário validado no DB)
  const updateSettings = async (newSettings: Partial<SystemSettings>) => {
    if (!user) {
      throw new Error('Você precisa estar autenticado para realizar esta ação.');
    }

    const updated = await SystemSettingsService.saveSettings(newSettings, {
      id: user.id,
      email: user.email
    });

    setSettings(updated);
  };

  return (
    <SystemSettingsContext.Provider
      value={{
        settings,
        appearance,
        effectiveTheme,
        setAppearance,
        resetAppearance,
        isSuperUser,
        loading,
        updateSettings,
        reloadSettings
      }}
    >
      {children}
    </SystemSettingsContext.Provider>
  );
};

export const useSystemSettings = () => {
  const context = useContext(SystemSettingsContext);
  if (!context) {
    const local = SystemSettingsService.getLocalSettings();
    return {
      settings: local,
      appearance: getAppearance(),
      effectiveTheme: resolveTheme(getAppearance().mode, local.theme),
      setAppearance: () => {},
      resetAppearance: () => {},
      isSuperUser: false,
      loading: false,
      updateSettings: async () => {},
      reloadSettings: async () => {}
    };
  }
  return context;
};
