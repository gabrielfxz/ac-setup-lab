import { describe, expect, it } from 'vitest';
import { loadTheme, saveTheme } from '../src/services/themeStore';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('themeStore', () => {
  it('inicia em modo claro por padrão e persiste alternância para escuro', () => {
    const storage = createMemoryStorage();
    expect(loadTheme(storage)).toBe('light');

    saveTheme('dark', storage);
    expect(loadTheme(storage)).toBe('dark');

    saveTheme('light', storage);
    expect(loadTheme(storage)).toBe('light');
  });

  it('ignora valores inválidos no storage', () => {
    const storage = createMemoryStorage();
    storage.setItem('ac-setup-lab:theme:v1', 'invalid');
    expect(loadTheme(storage)).toBe('light');
  });
});
