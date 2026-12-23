import { SystemSettings } from '@/types';
import { CloudSqlService } from './cloudSqlService';
import { applyAppearance, getAppearance, type Appearance } from './appearanceService';

const STORAGE_KEY = 'gestao_system_settings';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  id: 'default',
  theme: 'dark',
  primaryColor: '#2563eb',
  secondaryColor: '#8b5cf6',
  allowRegistration: true
};

export const SystemSettingsService = {
  getLocalSettings(): SystemSettings {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_SYSTEM_SETTINGS, ...JSON.parse(stored) };
      }
    } catch {
      // Fallback
    }
    return DEFAULT_SYSTEM_SETTINGS;
  },

  /** Aplica o padrão do sistema + a escolha pessoal do usuário (aparência). */
  applyTheme(settings: SystemSettings, appearance: Appearance = getAppearance()) {
    return applyAppearance(settings, appearance);
  },

  async loadSettings(): Promise<SystemSettings> {
    const local = this.getLocalSettings();
    this.applyTheme(local);

    try {
      const remote = await CloudSqlService.fetchSystemSettings();
      if (remote) {
        const merged = { ...local, ...remote };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch {}
        this.applyTheme(merged);
        return merged;
      }
    } catch (err) {
      console.warn('[SystemSettings] Erro ao buscar configurações remotas, mantendo locais:', err);
    }

    return local;
  },

  async saveSettings(
    newSettings: Partial<SystemSettings>,
    userIdentifier: { id?: string; email?: string }
  ): Promise<SystemSettings> {
    // 1. Persist directly in Cloud SQL database (where super user permission is validated)
    const updated = await CloudSqlService.saveSystemSettings(newSettings, userIdentifier);

    // 2. Cache locally and apply
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    this.applyTheme(updated);

    return updated;
  },

  async checkIsSuperUser(userId?: string, email?: string): Promise<boolean> {
    return await CloudSqlService.checkUserIsSuperUser(userId, email);
  }
};
