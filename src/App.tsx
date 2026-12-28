import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import type { AppRoute } from './components/AppShell';
import { AlertIcon } from './components/Icons';
import { parseSetupIni } from './domain/iniParser';
import { buildSetupQuickReadout } from './domain/setupBalance';
import type {
  AppPaths,
  CarSetupSchema,
  CarSummary,
  ParsedSetupFile,
  PathValidation,
  SaveSetupResponse,
  SetupFileEntry,
  TrackSummary,
} from './domain/types';
import { ComparatorPage } from './pages/ComparatorPage';
import { EditorPage } from './pages/EditorPage';
import { HomePage } from './pages/HomePage';
import { OnboardingPage } from './pages/OnboardingPage';
import { SettingsPage } from './pages/SettingsPage';
import { loadAppConfig, saveAppConfig } from './services/settingsStore';
import { isTauriRuntime, storageAdapter } from './services/storageAdapter';
import {
  applyThemeToDocument,
  loadTheme,
  saveTheme,
} from './services/themeStore';
import type { ThemeMode } from './services/themeStore';

const EMPTY_SCHEMA: CarSetupSchema = {
  hasOpenData: false,
  parameters: {},
  finalRatios: [],
  tyreCompounds: [],
};

const PREFERRED_DEFAULT_CARS = ['abarth500', 'abarth500_s1'];

const PREFERRED_DEFAULT_TRACKS = ['drift'];

export function App() {
  const initialConfig = useMemo(() => loadAppConfig(), []);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [isConfigured, setIsConfigured] = useState<boolean>(initialConfig.isConfigured);
  const [route, setRoute] = useState<AppRoute>('home');
  const [paths, setPaths] = useState<AppPaths>(initialConfig.paths);
  const [pathValidation, setPathValidation] = useState<PathValidation | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      saveTheme(next);
      return next;
    });
  }, []);

  const [cars, setCars] = useState<CarSummary[]>([]);
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [selectedCarId, setSelectedCarId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedLayoutId, setSelectedLayoutId] = useState<string | null>(null);

  const [schema, setSchema] = useState<CarSetupSchema>(EMPTY_SCHEMA);
  const [selectedCarCurves, setSelectedCarCurves] = useState<{
    powerCurve: Array<[number, number]>;
    torqueCurve: Array<[number, number]>;
  }>({ powerCurve: [], torqueCurve: [] });
  const [setups, setSetups] = useState<SetupFileEntry[]>([]);

  // Estado do Editor
  const [activeSetupId, setActiveSetupId] = useState<string | null>(null);
  const [baseSetup, setBaseSetup] = useState<ParsedSetupFile | null>(null);
  const [draftParameters, setDraftParameters] = useState<Record<string, number>>({});

  // Estado do Comparador A/B
  const [setupAId, setSetupAId] = useState<string | null>(null);
  const [setupBId, setSetupBId] = useState<string | null>(null);
  const [setupAParsed, setSetupAParsed] = useState<ParsedSetupFile | null>(null);
  const [setupBParsed, setSetupBParsed] = useState<ParsedSetupFile | null>(null);

  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedCar = useMemo(() => {
    const base = cars.find((c) => c.id === selectedCarId);
    if (!base) return null;
    return {
      ...base,
      powerCurve: selectedCarCurves.powerCurve,
      torqueCurve: selectedCarCurves.torqueCurve,
    };
  }, [cars, selectedCarId, selectedCarCurves]);

  const selectedTrack = useMemo(
    () => tracks.find((t) => t.id === selectedTrackId) ?? null,
    [tracks, selectedTrackId],
  );

  const activeSetupEntry = useMemo(
    () => setups.find((s) => s.id === activeSetupId) ?? null,
    [setups, activeSetupId],
  );

  const setupAEntry = useMemo(
    () => setups.find((s) => s.id === setupAId) ?? null,
    [setups, setupAId],
  );

  const setupBEntry = useMemo(
    () => setups.find((s) => s.id === setupBId) ?? null,
    [setups, setupBId],
  );

  const unsavedCount = useMemo(() => {
    if (!baseSetup) return 0;
    let count = 0;
    for (const [k, v] of Object.entries(draftParameters)) {
      if (baseSetup.parameters[k] !== v) count += 1;
    }
    return count;
  }, [baseSetup, draftParameters]);

  const activeReadout = useMemo(() => {
    if (!baseSetup) return null;
    return buildSetupQuickReadout({ ...baseSetup, parameters: draftParameters }, schema);
  }, [baseSetup, draftParameters, schema]);

  const loadCatalog = useCallback(async (targetPaths: AppPaths) => {
    setIsLoadingCatalog(true);
    setErrorMessage(null);
    try {
      const validation = await storageAdapter.validatePaths(targetPaths);
      setPathValidation(validation);

      if (!isTauriRuntime()) {
        setErrorMessage(
          'Esta janela está aberta no navegador comum. Para ler e salvar seus arquivos reais do Assetto Corsa, inicie o app Windows via `npm run tauri:dev`.',
        );
        return;
      }

      if (!validation.carsDirExists || !validation.setupsExists) {
        setCars([]);
        setTracks([]);
        setIsConfigured(false);
        return;
      }

      const [loadedCars, loadedTracks] = await Promise.all([
        storageAdapter.listCars(targetPaths.gamePath),
        validation.tracksDirExists
          ? storageAdapter.listTracks(targetPaths.gamePath)
          : Promise.resolve([]),
      ]);

      setCars(loadedCars);
      setTracks(loadedTracks);

      setSelectedCarId((prev) => {
        if (prev && loadedCars.some((c) => c.id === prev)) return prev;
        for (const pref of PREFERRED_DEFAULT_CARS) {
          if (loadedCars.some((c) => c.id === pref)) return pref;
        }
        return loadedCars[0]?.id ?? null;
      });

      setSelectedTrackId((prev) => {
        if (prev && loadedTracks.some((t) => t.id === prev)) return prev;
        for (const pref of PREFERRED_DEFAULT_TRACKS) {
          if (loadedTracks.some((t) => t.id === pref)) return pref;
        }
        return loadedTracks[0]?.id ?? null;
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Falha ao carregar catálogo do Assetto Corsa.');
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    if (!isConfigured) return;
    void loadCatalog(paths);
  }, [isConfigured, loadCatalog, paths]);

  // Atualiza layout padrão ao trocar de pista
  useEffect(() => {
    if (!selectedTrack || selectedTrack.layouts.length === 0) {
      setSelectedLayoutId(null);
      return;
    }
    setSelectedLayoutId((prev) =>
      prev && selectedTrack.layouts.some((l) => l.id === prev)
        ? prev
        : selectedTrack.layouts[0].id,
    );
  }, [selectedTrack]);

  // Carrega data/setup.ini + curva do carro + lista de setups quando troca o carro selecionado
  const refreshCarDataAndSetups = useCallback(
    async (carId: string, preferredActiveId?: string) => {
      try {
        const [carDetails, carSetups] = await Promise.all([
          storageAdapter.loadCarDetails(paths.gamePath, carId),
          storageAdapter.listSetups(paths.setupsPath, carId),
        ]);
        setSchema(carDetails.schema);
        setSelectedCarCurves({
          powerCurve: carDetails.powerCurve,
          torqueCurve: carDetails.torqueCurve,
        });
        setSetups(carSetups);

        if (carSetups.length === 0) {
          setActiveSetupId(null);
          setBaseSetup(null);
          setDraftParameters({});
          setSetupAId(null);
          setSetupBId(null);
          setSetupAParsed(null);
          setSetupBParsed(null);
          return;
        }

        const nextActive =
          (preferredActiveId && carSetups.find((s) => s.id === preferredActiveId)) ||
          carSetups.find((s) => s.fileName.toLowerCase().includes('v3')) ||
          carSetups.find((s) => s.fileName.toLowerCase() === 's.ini') ||
          carSetups[0];
        setActiveSetupId(nextActive.id);

        // Pré-seleção inteligente para o Comparador A/B (ex.: default.ini vs s.ini no Onevia)
        const defaultIni = carSetups.find((s) => s.fileName.toLowerCase() === 'default.ini');
        const tunedS = carSetups.find((s) => s.fileName.toLowerCase() === 's.ini');
        if (defaultIni && tunedS) {
          setSetupAId(defaultIni.id);
          setSetupBId(tunedS.id);
        } else {
          setSetupAId(carSetups[0].id);
          setSetupBId(carSetups[1]?.id ?? carSetups[0].id);
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Erro ao carregar dados do carro.');
      }
    },
    [paths.gamePath, paths.setupsPath],
  );

  useEffect(() => {
    if (!selectedCarId || !isTauriRuntime()) return;
    void refreshCarDataAndSetups(selectedCarId);
  }, [selectedCarId, refreshCarDataAndSetups]);

  // Lê o arquivo .ini ativo para o Editor
  useEffect(() => {
    if (!selectedCarId || !activeSetupEntry || !isTauriRuntime()) return;
    let cancelled = false;
    storageAdapter
      .readSetupFile(paths.setupsPath, selectedCarId, activeSetupEntry.folder, activeSetupEntry.fileName)
      .then((raw) => {
        if (cancelled) return;
        const parsed = parseSetupIni(raw);
        setBaseSetup(parsed);
        setDraftParameters({ ...parsed.parameters });
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(err instanceof Error ? err.message : 'Erro ao ler arquivo de setup.');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCarId, activeSetupEntry, paths.setupsPath]);

  // Lê Setup A e Setup B para o Comparador
  useEffect(() => {
    if (!selectedCarId || !setupAEntry || !isTauriRuntime()) {
      setSetupAParsed(null);
      return;
    }
    let cancelled = false;
    storageAdapter
      .readSetupFile(paths.setupsPath, selectedCarId, setupAEntry.folder, setupAEntry.fileName)
      .then((raw) => {
        if (!cancelled) setSetupAParsed(parseSetupIni(raw));
      })
      .catch(() => {
        if (!cancelled) setSetupAParsed(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCarId, setupAEntry, paths.setupsPath]);

  useEffect(() => {
    if (!selectedCarId || !setupBEntry || !isTauriRuntime()) {
      setSetupBParsed(null);
      return;
    }
    let cancelled = false;
    storageAdapter
      .readSetupFile(paths.setupsPath, selectedCarId, setupBEntry.folder, setupBEntry.fileName)
      .then((raw) => {
        if (!cancelled) setSetupBParsed(parseSetupIni(raw));
      })
      .catch(() => {
        if (!cancelled) setSetupBParsed(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCarId, setupBEntry, paths.setupsPath]);

  const handleSavePaths = async (nextPaths: AppPaths) => {
    const saved = saveAppConfig(nextPaths);
    setPaths(saved.paths);
    setIsConfigured(saved.isConfigured);
    if (saved.isConfigured) {
      await loadCatalog(saved.paths);
    }
  };

  const handleCompleteOnboarding = async (nextPaths: AppPaths) => {
    const saved = saveAppConfig(nextPaths);
    setPaths(saved.paths);
    setIsConfigured(saved.isConfigured);
    setRoute('home');
    if (saved.isConfigured) {
      await loadCatalog(saved.paths);
    }
  };

  const handleSaveSetup = async (params: {
    targetFolder: string;
    fileName: string;
    content: string;
    overwrite: boolean;
  }): Promise<SaveSetupResponse> => {
    if (!selectedCarId) {
      throw new Error('Nenhum carro selecionado para salvar setup.');
    }
    const result = await storageAdapter.saveSetupFile({
      setupsPath: paths.setupsPath,
      carId: selectedCarId,
      targetFolder: params.targetFolder,
      fileName: params.fileName,
      content: params.content,
      overwrite: params.overwrite,
    });

    if (result.status === 'saved') {
      const finalFileName = params.fileName.toLowerCase().endsWith('.ini')
        ? params.fileName
        : `${params.fileName}.ini`;
      const newEntryId = `${params.targetFolder}/${finalFileName}`;
      await refreshCarDataAndSetups(selectedCarId, newEntryId);
    }

    return result;
  };

  if (!isConfigured) {
    return (
      <OnboardingPage
        initialPaths={paths}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onCompleteSetup={handleCompleteOnboarding}
      />
    );
  }

  return (
    <AppShell
      activeRoute={route}
      onNavigate={setRoute}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      unsavedCount={unsavedCount}
    >
      {errorMessage && (
        <div className="p-4 rounded-card bg-coral-soft border border-coral-mid text-on-coral-soft flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-body-sm">
            <AlertIcon className="w-5 h-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-label-sm underline shrink-0"
          >
            Dispensar
          </button>
        </div>
      )}

      {route === 'home' && (
        <HomePage
          cars={cars}
          tracks={tracks}
          selectedCar={selectedCar}
          selectedTrack={selectedTrack}
          selectedLayoutId={selectedLayoutId}
          setups={setups}
          activeSetupEntry={activeSetupEntry}
          activeReadout={activeReadout}
          schema={schema}
          isLoadingCatalog={isLoadingCatalog}
          onSelectCar={setSelectedCarId}
          onSelectTrack={setSelectedTrackId}
          onSelectLayout={setSelectedLayoutId}
          onOpenSetupInEditor={(entry) => {
            setActiveSetupId(entry.id);
            setRoute('editor');
          }}
          onGoToEditor={() => setRoute('editor')}
          onGoToComparator={() => setRoute('comparator')}
          onGoToSettings={() => setRoute('settings')}
        />
      )}

      {route === 'editor' && (
        <EditorPage
          selectedCar={selectedCar}
          selectedTrack={selectedTrack}
          setups={setups}
          activeSetupEntry={activeSetupEntry}
          baseSetup={baseSetup}
          draftParameters={draftParameters}
          schema={schema}
          onSelectSetupEntry={setActiveSetupId}
          onUpdateParameters={setDraftParameters}
          onResetDraft={() => {
            if (baseSetup) setDraftParameters({ ...baseSetup.parameters });
          }}
          onSaveSetup={handleSaveSetup}
        />
      )}

      {route === 'comparator' && (
        <ComparatorPage
          selectedCar={selectedCar}
          selectedTrack={selectedTrack}
          setups={setups}
          setupAEntry={setupAEntry}
          setupBEntry={setupBEntry}
          setupAParsed={setupAParsed}
          setupBParsed={setupBParsed}
          schema={schema}
          onSelectSetupA={setSetupAId}
          onSelectSetupB={setSetupBId}
          onSwapSetups={() => {
            setSetupAId(setupBId);
            setSetupBId(setupAId);
          }}
          onOpenSetupBInEditor={() => {
            if (setupBId) {
              setActiveSetupId(setupBId);
              setRoute('editor');
            }
          }}
        />
      )}

      {route === 'settings' && (
        <SettingsPage
          paths={paths}
          validation={pathValidation}
          isReloading={isLoadingCatalog}
          onSavePaths={handleSavePaths}
          onReopenOnboarding={() => setIsConfigured(false)}
        />
      )}
    </AppShell>
  );
}

export default App;
