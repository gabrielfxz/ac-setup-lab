import type { AppPaths } from '../domain/types';

export const EMPTY_APP_PATHS: AppPaths = {
  gamePath: '',
  setupsPath: '',
  telemetryPath: '',
};

export interface StoredAppConfig {
  paths: AppPaths;
  isConfigured: boolean;
}

const STORAGE_KEY = 'ac-setup-lab:config:v2';

export function loadAppConfig(storage?: Storage): StoredAppConfig {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) {
    return { paths: { ...EMPTY_APP_PATHS }, isConfigured: false };
  }

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) {
      return { paths: { ...EMPTY_APP_PATHS }, isConfigured: false };
    }
    const parsed = JSON.parse(raw) as Partial<{
      paths?: Partial<AppPaths>;
      isConfigured?: boolean;
    }>;

    const paths: AppPaths = {
      gamePath: typeof parsed.paths?.gamePath === 'string' ? parsed.paths.gamePath.trim() : '',
      setupsPath: typeof parsed.paths?.setupsPath === 'string' ? parsed.paths.setupsPath.trim() : '',
      telemetryPath:
        typeof parsed.paths?.telemetryPath === 'string' ? parsed.paths.telemetryPath.trim() : '',
    };

    const hasRequired = Boolean(paths.gamePath && paths.setupsPath);
    return {
      paths,
      isConfigured: Boolean(parsed.isConfigured && hasRequired),
    };
  } catch {
    return { paths: { ...EMPTY_APP_PATHS }, isConfigured: false };
  }
}

export function saveAppConfig(paths: AppPaths, storage?: Storage): StoredAppConfig {
  const normalized: AppPaths = {
    gamePath: paths.gamePath.trim(),
    setupsPath: paths.setupsPath.trim(),
    telemetryPath: paths.telemetryPath.trim(),
  };

  const config: StoredAppConfig = {
    paths: normalized,
    isConfigured: Boolean(normalized.gamePath && normalized.setupsPath),
  };

  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ambiente sem storage persistente disponível
    }
  }

  return config;
}

export function clearAppConfig(storage?: Storage): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ambiente sem storage persistente disponível
  }
}
