import { invoke } from '@tauri-apps/api/core';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { parseCarSetupSchema } from '../domain/setupSchemaParser';
import type {
  AppPaths,
  CarSetupSchema,
  CarSpecs,
  CarSummary,
  PathValidation,
  SaveSetupRequest,
  SaveSetupResponse,
  SetupFileEntry,
  TrackLayout,
  TrackSummary,
} from '../domain/types';
import { parseUiCarJson } from '../domain/uiMetadataParser';

interface CarSummaryPayload {
  id: string;
  name: string;
  brand: string;
  carClass: string;
  tags: string[];
  specs: CarSpecs;
  hasOpenData: boolean;
  hasDataAcd: boolean;
  year?: number;
}

interface TrackSummaryPayload {
  id: string;
  name: string;
  country?: string;
  city?: string;
  length?: string;
  layouts: TrackLayout[];
}

interface RawCarDataFiles {
  setupIni: string | null;
  finalRto: string | null;
  tyresIni: string | null;
  uiCarJson: string | null;
}

export interface DetectedPaths {
  gamePath: string | null;
  setupsPath: string | null;
  telemetryPath: string | null;
}

export interface LoadedCarDetails {
  schema: CarSetupSchema;
  powerCurve: Array<[number, number]>;
  torqueCurve: Array<[number, number]>;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export interface StorageAdapter {
  validatePaths(paths: AppPaths): Promise<PathValidation>;
  detectDefaultPaths(): Promise<DetectedPaths>;
  pickDirectory(title: string, defaultPath?: string): Promise<string | null>;
  listCars(gamePath: string): Promise<CarSummary[]>;
  listTracks(gamePath: string): Promise<TrackSummary[]>;
  loadCarDetails(gamePath: string, carId: string): Promise<LoadedCarDetails>;
  listSetups(setupsPath: string, carId: string): Promise<SetupFileEntry[]>;
  readSetupFile(
    setupsPath: string,
    carId: string,
    folder: string,
    fileName: string,
  ): Promise<string>;
  saveSetupFile(request: SaveSetupRequest): Promise<SaveSetupResponse>;
}

class TauriStorageAdapter implements StorageAdapter {
  async validatePaths(paths: AppPaths): Promise<PathValidation> {
    return invoke<PathValidation>('validate_paths', {
      gamePath: paths.gamePath,
      setupsPath: paths.setupsPath,
      telemetryPath: paths.telemetryPath,
    });
  }

  async detectDefaultPaths(): Promise<DetectedPaths> {
    return invoke<DetectedPaths>('detect_default_paths');
  }

  async pickDirectory(title: string, defaultPath?: string): Promise<string | null> {
    const selected = await openDialog({
      title,
      directory: true,
      multiple: false,
      defaultPath: defaultPath?.trim() ? defaultPath.trim() : undefined,
    });
    if (typeof selected === 'string') {
      return selected;
    }
    return null;
  }

  async listCars(gamePath: string): Promise<CarSummary[]> {
    const rawList = await invoke<CarSummaryPayload[]>('list_cars', { gamePath });
    return rawList.map((entry) => ({
      ...entry,
      powerCurve: [],
      torqueCurve: [],
    }));
  }

  async listTracks(gamePath: string): Promise<TrackSummary[]> {
    return invoke<TrackSummaryPayload[]>('list_tracks', { gamePath });
  }

  async loadCarDetails(gamePath: string, carId: string): Promise<LoadedCarDetails> {
    const files = await invoke<RawCarDataFiles>('read_car_data_files', { gamePath, carId });
    const schema = parseCarSetupSchema({
      setupIniContent: files.setupIni,
      finalRtoContent: files.finalRto,
      tyresIniContent: files.tyresIni,
    });
    const fullMeta = files.uiCarJson
      ? parseUiCarJson({
          id: carId,
          rawJson: files.uiCarJson,
          hasOpenData: schema.hasOpenData,
          hasDataAcd: false,
        })
      : null;

    return {
      schema,
      powerCurve: fullMeta?.powerCurve ?? [],
      torqueCurve: fullMeta?.torqueCurve ?? [],
    };
  }

  async listSetups(setupsPath: string, carId: string): Promise<SetupFileEntry[]> {
    return invoke<SetupFileEntry[]>('list_setups', { setupsPath, carId });
  }

  async readSetupFile(
    setupsPath: string,
    carId: string,
    folder: string,
    fileName: string,
  ): Promise<string> {
    return invoke<string>('read_setup_file', {
      setupsPath,
      carId,
      folder,
      fileName,
    });
  }

  async saveSetupFile(request: SaveSetupRequest): Promise<SaveSetupResponse> {
    return invoke<SaveSetupResponse>('save_setup_file', { payload: request });
  }
}

class BrowserUnavailableAdapter implements StorageAdapter {
  private readonly reason =
    'Acesso a arquivos locais requer executar o app desktop via Tauri (`npm run tauri:dev`).';

  async validatePaths(): Promise<PathValidation> {
    return {
      gameExists: false,
      carsDirExists: false,
      tracksDirExists: false,
      setupsExists: false,
      telemetryExists: false,
    };
  }

  async detectDefaultPaths(): Promise<DetectedPaths> {
    return { gamePath: null, setupsPath: null, telemetryPath: null };
  }

  async pickDirectory(): Promise<string | null> {
    return null;
  }

  async listCars(): Promise<CarSummary[]> {
    throw new Error(this.reason);
  }

  async listTracks(): Promise<TrackSummary[]> {
    throw new Error(this.reason);
  }

  async loadCarDetails(): Promise<LoadedCarDetails> {
    return {
      schema: { hasOpenData: false, parameters: {}, finalRatios: [], tyreCompounds: [] },
      powerCurve: [],
      torqueCurve: [],
    };
  }

  async listSetups(): Promise<SetupFileEntry[]> {
    return [];
  }

  async readSetupFile(): Promise<string> {
    throw new Error(this.reason);
  }

  async saveSetupFile(): Promise<SaveSetupResponse> {
    throw new Error(this.reason);
  }
}

export const storageAdapter: StorageAdapter = isTauriRuntime()
  ? new TauriStorageAdapter()
  : new BrowserUnavailableAdapter();
