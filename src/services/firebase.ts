import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

// Cache para fallback de valores presentes nos documentos .env
let envFileCache: Record<string, string> | null = null;

function getEnvFileFallback(key: string): string {
  if (envDocCacheLoaded) {
    return envFileCache?.[key] || '';
  }

  envFileCache = {};
  envDocCacheLoaded = true;

  try {
    // 1. Tenta carregar nativamente via Node.js loadEnvFile se disponível (Node 20+)
    if (typeof process !== 'undefined' && typeof (process as any).loadEnvFile === 'function') {
      try {
        (process as any).loadEnvFile('.env');
      } catch {}
    }
  } catch {}

  try {
    // 2. Faz o parsing direto dos arquivos .env e .env.local caso no ambiente Node
    if (typeof process !== 'undefined' && process.versions?.node) {
      const req = typeof (globalThis as any).require === 'function' ? (globalThis as any).require : null;
      if (req) {
        const fs = req('fs');
        const path = req('path');
        for (const envName of ['.env', '.env.local']) {
          const envPath = path.resolve(process.cwd(), envName);
          if (fs.existsSync(envPath)) {
            const lines = fs.readFileSync(envPath, 'utf8').split('\n');
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || trimmed.startsWith('#')) continue;
              const match = trimmed.match(/^([\w.-]+)\s*=\s*(.*)$/);
              if (match) {
                let val = match[2];
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                  val = val.slice(1, -1);
                }
                envFileCache[match[1]] = val;
              }
            }
          }
        }
      }
    }
  } catch {}

  return envFileCache[key] || '';
}

let envDocCacheLoaded = false;

function sanitizeEnvValue(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  let val = raw.trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1).trim();
  }
  if (!val || /^(your_|placeholder|changeme$)/i.test(val)) {
    return '';
  }
  return val;
}

/**
 * Obtém o valor de configuração seguindo a nova regra de negócio:
 * - Valor padrão: Variáveis de ambiente (process.env no Node/Netlify ou import.meta.env no Vite)
 * - Fallback: Valor presente nos documentos .env locais (sem expor secrets diretamente no código)
 */
export const getEnvVar = (key: string, customFallback?: string): string => {
  // 1. Valor padrão: Variáveis de ambiente do host/sistema
  try {
    if (typeof process !== 'undefined' && process?.env) {
      const fromProcess = sanitizeEnvValue(process.env[key]);
      if (fromProcess) return fromProcess;
    }
  } catch {}

  try {
    if (typeof import.meta !== 'undefined' && import.meta?.env) {
      const fromMeta = sanitizeEnvValue(import.meta.env[key]);
      if (fromMeta) return fromMeta;
    }
  } catch {}

  // 2. Fallback: Valor presente nos documentos .env
  const fromEnvDoc = sanitizeEnvValue(getEnvFileFallback(key));
  if (fromEnvDoc) {
    return fromEnvDoc;
  }

  // 3. Fallback adicional se fornecido
  return customFallback || '';
};

// A configuração vem SOMENTE de variáveis de ambiente (nenhum valor padrão no código).
// Produção: .env.production ou variáveis da Netlify · Desenvolvimento: .env.local · Testes: .env.test (projeto fictício).
const firebaseConfig = {
  apiKey: getEnvVar('VITE_FIREBASE_API_KEY'),
  authDomain: getEnvVar('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: getEnvVar('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: getEnvVar('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: getEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: getEnvVar('VITE_FIREBASE_APP_ID')
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

export const FIREBASE_NOT_CONFIGURED_MESSAGE =
  'Firebase não configurado: defina as variáveis VITE_FIREBASE_* (veja .env.example). O login real fica indisponível; o modo demonstração continua funcionando.';

if (!isFirebaseConfigured) {
  console.warn(FIREBASE_NOT_CONFIGURED_MESSAGE);
}

/** Lança um erro claro quando alguma operação real do Firebase é tentada sem configuração. */
export function assertFirebaseConfigured(): void {
  if (!isFirebaseConfigured) throw new Error(FIREBASE_NOT_CONFIGURED_MESSAGE);
}

// Sem configuração, o app é inicializado com valores inertes: nenhuma chamada de rede é feita
// (todas as operações reais são barradas por assertFirebaseConfigured / isFirebaseConfigured).
const INERT_CONFIG = { apiKey: 'firebase-not-configured', projectId: 'firebase-not-configured', appId: 'firebase-not-configured' };

// Initialize Firebase App singleton (Auth & Storage only)
export const app = getApps().length > 0 ? getApp() : initializeApp(isFirebaseConfigured ? firebaseConfig : INERT_CONFIG);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

