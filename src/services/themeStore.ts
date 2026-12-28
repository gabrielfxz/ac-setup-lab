export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'ac-setup-lab:theme:v1';

export function loadTheme(storage?: Storage): ThemeMode {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return 'light';

  try {
    const raw = store.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') {
      return raw;
    }
  } catch {
    // fallback para tema claro
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode, storage?: Storage): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ambiente sem storage persistente
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}
