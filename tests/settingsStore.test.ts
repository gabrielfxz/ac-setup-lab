import { describe, expect, it } from 'vitest';
import {
  clearAppConfig,
  loadAppConfig,
  saveAppConfig,
} from '../src/services/settingsStore';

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

describe('settingsStore', () => {
  it('inicia sem caminhos fixos e com isConfigured=false na primeira abertura', () => {
    const storage = createMemoryStorage();
    const config = loadAppConfig(storage);

    expect(config.isConfigured).toBe(false);
    expect(config.paths.gamePath).toBe('');
    expect(config.paths.setupsPath).toBe('');
    expect(config.paths.telemetryPath).toBe('');
  });

  it('marca isConfigured=true quando jogo e setups são informados mesmo com telemetria vazia', () => {
    const storage = createMemoryStorage();
    const saved = saveAppConfig(
      {
        gamePath: '  D:\\Games\\assettocorsa  ',
        setupsPath: 'C:\\Users\\piloto\\Documents\\Assetto Corsa\\setups',
        telemetryPath: '',
      },
      storage,
    );

    expect(saved.isConfigured).toBe(true);
    expect(saved.paths.gamePath).toBe('D:\\Games\\assettocorsa');

    const reloaded = loadAppConfig(storage);
    expect(reloaded.isConfigured).toBe(true);
    expect(reloaded.paths.setupsPath).toBe(
      'C:\\Users\\piloto\\Documents\\Assetto Corsa\\setups',
    );
    expect(reloaded.paths.telemetryPath).toBe('');
  });

  it('mantém isConfigured=false se faltar alguma pasta obrigatória', () => {
    const storage = createMemoryStorage();
    const saved = saveAppConfig(
      {
        gamePath: 'D:\\Games\\assettocorsa',
        setupsPath: '',
        telemetryPath: '',
      },
      storage,
    );

    expect(saved.isConfigured).toBe(false);
    expect(loadAppConfig(storage).isConfigured).toBe(false);
  });

  it('permite limpar a configuração para reabrir o setup inicial', () => {
    const storage = createMemoryStorage();
    saveAppConfig(
      {
        gamePath: 'D:\\Games\\assettocorsa',
        setupsPath: 'C:\\Users\\piloto\\Documents\\Assetto Corsa\\setups',
        telemetryPath: '',
      },
      storage,
    );
    clearAppConfig(storage);
    expect(loadAppConfig(storage).isConfigured).toBe(false);
  });
});
