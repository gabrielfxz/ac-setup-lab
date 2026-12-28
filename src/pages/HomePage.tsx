import { useMemo } from 'react';
import {
  ArrowRightIcon,
  CarIcon,
  CompareIcon,
  SettingsIcon,
  SlidersIcon,
  TrackIcon,
} from '../components/Icons';
import { SearchableSelect } from '../components/SearchableSelect';
import type { SelectOption } from '../components/SearchableSelect';
import type { SetupQuickReadout } from '../domain/setupBalance';
import type {
  CarSetupSchema,
  CarSummary,
  SetupFileEntry,
  TrackSummary,
} from '../domain/types';

interface HomePageProps {
  cars: CarSummary[];
  tracks: TrackSummary[];
  selectedCar: CarSummary | null;
  selectedTrack: TrackSummary | null;
  selectedLayoutId: string | null;
  setups: SetupFileEntry[];
  activeSetupEntry: SetupFileEntry | null;
  activeReadout: SetupQuickReadout | null;
  schema: CarSetupSchema;
  isLoadingCatalog: boolean;
  onSelectCar: (carId: string) => void;
  onSelectTrack: (trackId: string) => void;
  onSelectLayout: (layoutId: string) => void;
  onOpenSetupInEditor: (entry: SetupFileEntry) => void;
  onGoToEditor: () => void;
  onGoToComparator: () => void;
  onGoToSettings: () => void;
}

function buildPowerCurveSvgPath(points: Array<[number, number]>): {
  linePath: string;
  areaPath: string;
  peakPoint: { x: number; y: number } | null;
} {
  if (points.length < 2) {
    return { linePath: '', areaPath: '', peakPoint: null };
  }
  const minX = points[0][0];
  const maxX = points[points.length - 1][0] || 1;
  const maxY = Math.max(...points.map((p) => p[1]), 1);
  const spanX = Math.max(maxX - minX, 1);

  let peakIdx = 0;
  for (let i = 1; i < points.length; i += 1) {
    if (points[i][1] > points[peakIdx][1]) peakIdx = i;
  }

  const coords = points.map(([rpm, power]) => {
    const x = 8 + ((rpm - minX) / spanX) * 190;
    const y = 80 - (power / maxY) * 66;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath = `${linePath} L ${last.x} 84 L ${first.x} 84 Z`;

  return {
    linePath,
    areaPath,
    peakPoint: coords[peakIdx] ?? null,
  };
}

function extractMainPowerValue(bhp?: string): { num: string; unit: string } {
  if (!bhp) return { num: '—', unit: '' };
  const match = bhp.trim().match(/^([\d.,]+)\s*(.*)$/);
  if (!match) return { num: bhp, unit: '' };
  return { num: match[1].replace('.', ','), unit: match[2] || 'cv' };
}

function formatDateShort(ms: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
}

export function HomePage({
  cars,
  tracks,
  selectedCar,
  selectedTrack,
  selectedLayoutId,
  setups,
  activeSetupEntry,
  activeReadout,
  schema,
  isLoadingCatalog,
  onSelectCar,
  onSelectTrack,
  onSelectLayout,
  onOpenSetupInEditor,
  onGoToEditor,
  onGoToComparator,
  onGoToSettings,
}: HomePageProps) {
  const carOptions: SelectOption[] = useMemo(
    () =>
      cars.map((car) => ({
        id: car.id,
        label: car.name,
        subtitle: car.id,
        badge: car.hasOpenData ? 'data aberta' : car.hasDataAcd ? 'data.acd' : undefined,
        searchTokens: `${car.brand} ${car.tags.join(' ')}`,
      })),
    [cars],
  );

  const trackOptions: SelectOption[] = useMemo(
    () =>
      tracks.map((track) => ({
        id: track.id,
        label: track.name,
        subtitle: track.id,
        badge: track.layouts.length > 0 ? `${track.layouts.length} layouts` : track.country,
        searchTokens: `${track.country ?? ''} ${track.city ?? ''}`,
      })),
    [tracks],
  );

  const layoutOptions: SelectOption[] = useMemo(
    () =>
      (selectedTrack?.layouts ?? []).map((layout) => ({
        id: layout.id,
        label: layout.name,
        subtitle: layout.length,
      })),
    [selectedTrack],
  );

  const relevantSetups = useMemo(() => {
    if (!selectedTrack) return setups;
    const trackMatches = setups.filter(
      (s) => s.folder.toLowerCase() === selectedTrack.id.toLowerCase(),
    );
    const genericMatches = setups.filter((s) => s.isGeneric);
    const others = setups.filter(
      (s) =>
        !s.isGeneric && s.folder.toLowerCase() !== selectedTrack.id.toLowerCase(),
    );
    return [...trackMatches, ...genericMatches, ...others];
  }, [setups, selectedTrack]);

  const trackSpecificCount = useMemo(() => {
    if (!selectedTrack) return 0;
    return setups.filter(
      (s) => s.folder.toLowerCase() === selectedTrack.id.toLowerCase(),
    ).length;
  }, [setups, selectedTrack]);

  const genericCount = useMemo(
    () => setups.filter((s) => s.isGeneric).length,
    [setups],
  );

  const curve = useMemo(
    () => buildPowerCurveSvgPath(selectedCar?.powerCurve ?? []),
    [selectedCar],
  );

  const powerReadout = extractMainPowerValue(selectedCar?.specs.bhp);
  const rotationPct = activeReadout?.rotationPercent ?? 50;
  const tractionPct = activeReadout?.tractionPercent ?? 50;
  const ringOffset = 301.59 * (1 - rotationPct / 100);
  const trackDisplayName = selectedTrack?.name ?? 'sua pista';

  return (
    <div className="flex flex-col gap-6">
      {/* Linha de contexto e seletores */}
      <section className="flex flex-wrap items-center justify-between gap-6 py-1">
        <div className="flex flex-wrap items-center gap-3">
          <SearchableSelect
            label="Carro instalado"
            placeholder={isLoadingCatalog ? 'Carregando carros...' : 'Escolha um carro'}
            options={carOptions}
            selectedId={selectedCar?.id ?? null}
            onSelect={onSelectCar}
            icon={<CarIcon className="w-4 h-4 text-on-surface-muted" />}
            emptyText="Nenhum carro encontrado para esta busca"
          />

          <SearchableSelect
            label="Pista instalada"
            placeholder={isLoadingCatalog ? 'Carregando pistas...' : 'Escolha uma pista'}
            options={trackOptions}
            selectedId={selectedTrack?.id ?? null}
            onSelect={onSelectTrack}
            icon={<TrackIcon className="w-4 h-4 text-coral" />}
            emptyText="Nenhuma pista encontrada para esta busca"
          />

          {layoutOptions.length > 0 && (
            <SearchableSelect
              label="Layout"
              placeholder="Layout padrão"
              options={layoutOptions}
              selectedId={selectedLayoutId}
              onSelect={onSelectLayout}
              pillClassName="max-w-[230px]"
            />
          )}

          <button
            type="button"
            onClick={onGoToEditor}
            disabled={!selectedCar}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-primary text-on-primary font-label text-label-lg shadow-[0_10px_24px_-6px_rgba(212,60,32,0.35)] hover:opacity-95 transition-opacity duration-state-change disabled:opacity-45"
          >
            <span>Ajustar setup atual</span>
            <ArrowRightIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-start xl:items-end xl:text-right">
          <h1 className="font-display text-display-xl text-on-surface text-balance">
            Pronto para a próxima sessão em {trackDisplayName}.
          </h1>
          <p className="text-body-md text-on-surface-muted mt-1">
            {activeSetupEntry
              ? `Setup ativo: ${activeSetupEntry.name} (${activeSetupEntry.folder}) · ${setups.length} ${setups.length === 1 ? 'setup salvo' : 'setups salvos'} para este carro`
              : selectedCar
                ? `${setups.length} setups encontrados para ${selectedCar.name}`
                : 'Selecione um carro e uma pista instalados para começar'}
          </p>
        </div>
      </section>

      {/* Bento Grid Linha 1 */}
      <section className="grid grid-cols-12 gap-6 items-stretch">
        {/* Card 1: Resumo do carro + curva real do ui_car.json */}
        <article className="col-span-12 lg:col-span-5 liquid-glass text-on-surface-card rounded-card-lg p-7 flex flex-col justify-between gap-6">
          <header className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <span className="text-label-md text-on-surface-muted">Carro selecionado</span>
              <h2 className="font-headline text-headline-lg text-on-surface mt-0.5 truncate">
                {selectedCar?.name ?? 'Nenhum carro selecionado'}
              </h2>
              <p className="text-body-sm text-on-surface-muted truncate">
                {selectedCar
                  ? `${selectedCar.brand} · ${selectedCar.carClass} · ${selectedCar.id}`
                  : 'Configure o caminho do Assetto Corsa para listar os carros'}
              </p>
            </div>
            {selectedCar && (
              <span
                className={`px-3.5 py-1.5 rounded-full font-label text-label-md shrink-0 ${
                  selectedCar.hasOpenData
                    ? 'bg-coral-soft text-on-coral-soft'
                    : 'bg-surface-subtle text-on-surface-subtle'
                }`}
              >
                {selectedCar.hasOpenData ? 'data aberta' : 'somente data.acd'}
              </span>
            )}
          </header>

          <div className="flex items-end justify-between gap-6">
            <div>
              <span className="text-label-md text-on-surface-muted">Potência declarada</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-display text-display-2xl text-on-surface tabular-nums">
                  {powerReadout.num}
                </span>
                {powerReadout.unit && (
                  <span className="font-headline text-headline-lg text-on-surface-muted">
                    {powerReadout.unit}
                  </span>
                )}
              </div>
            </div>

            {/* Curva de potência real vinda do ui_car.json */}
            <div className="w-52 h-24 shrink-0">
              {curve.linePath ? (
                <svg
                  viewBox="0 0 210 90"
                  className="w-full h-full overflow-visible"
                  aria-label="Curva de potência do carro"
                >
                  <path d={curve.areaPath} fill="rgb(var(--color-coral-soft))" opacity="0.78" />
                  <path
                    d={curve.linePath}
                    fill="none"
                    stroke="rgb(var(--color-coral))"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {curve.peakPoint && (
                    <circle
                      cx={curve.peakPoint.x}
                      cy={curve.peakPoint.y}
                      r="5"
                      fill="rgb(var(--color-coral))"
                      stroke="rgb(var(--color-surface-card))"
                      strokeWidth="2.5"
                    />
                  )}
                </svg>
              ) : (
                <div className="w-full h-full rounded-tile liquid-glass-nested flex items-center justify-center text-label-sm text-on-surface-muted px-3 text-center">
                  Sem curva no ui_car.json
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-outline">
            <div>
              <span className="text-label-sm text-on-surface-muted">Torque</span>
              <p className="font-mono text-mono-md text-on-surface tabular-nums mt-0.5 truncate">
                {selectedCar?.specs.torque ?? '—'}
              </p>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-muted">Peso</span>
              <p className="font-mono text-mono-md text-on-surface tabular-nums mt-0.5 truncate">
                {selectedCar?.specs.weight ?? '—'}
              </p>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-muted">Relação peso/pot.</span>
              <p className="font-mono text-mono-md text-on-surface tabular-nums mt-0.5 truncate">
                {selectedCar?.specs.pwratio ?? '—'}
              </p>
            </div>
          </div>
        </article>

        {/* Card 2: Catálogo e limites do carro selecionado */}
        <article className="col-span-12 md:col-span-7 lg:col-span-4 liquid-glass text-on-surface-card rounded-card-lg p-7 flex flex-col justify-between gap-5">
          <header className="flex items-start justify-between gap-4">
            <div>
              <span className="text-label-md text-on-surface-muted">
                Setups e limites do carro
              </span>
              <h2 className="font-headline text-headline-md text-on-surface mt-0.5">
                {schema.hasOpenData
                  ? `${Object.keys(schema.parameters).length} ajustes em data/setup.ini`
                  : 'Limites não informados'}
              </h2>
            </div>
            <span className="px-3.5 py-1 rounded-full bg-success-soft text-on-success-soft font-mono text-mono-md tabular-nums shrink-0">
              {setups.length} .ini
            </span>
          </header>

          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-display-2xl text-on-surface tabular-nums">
              {setups.length}
            </span>
            <span className="font-headline text-headline-lg text-on-surface-muted">
              {setups.length === 1 ? 'setup salvo' : 'setups salvos'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-tile liquid-glass-nested">
              <span className="text-label-sm text-on-surface-muted">Pasta generic</span>
              <p className="font-mono text-headline-md text-on-surface tabular-nums mt-0.5">
                {genericCount}
              </p>
            </div>
            <div className="p-3.5 rounded-tile liquid-glass-nested">
              <span className="text-label-sm text-on-surface-muted truncate block">
                {selectedTrack ? `Em ${selectedTrack.name}` : 'Na pista'}
              </span>
              <p className="font-mono text-headline-md text-on-surface tabular-nums mt-0.5">
                {trackSpecificCount}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-label-sm text-on-surface-muted pt-1 border-t border-outline">
            <span>{cars.length} carros instalados</span>
            <span>{tracks.length} pistas instaladas</span>
          </div>
        </article>

        {/* Card 3: Equilíbrio visual do setup ativo */}
        <article className="col-span-12 md:col-span-5 lg:col-span-3 liquid-glass text-on-surface-card rounded-card-lg p-7 flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between">
            <span className="text-label-md text-on-surface-muted">Equilíbrio do setup</span>
            <span className="w-3 h-3 rounded-full bg-coral" />
          </header>

          <div className="flex items-center justify-center py-1">
            <div className="relative w-40 h-40 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="48" fill="none" stroke="rgb(var(--color-outline))" strokeWidth="11" />
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke="rgb(var(--color-coral))"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray="301.59"
                  strokeDashoffset={ringOffset}
                />
                <circle cx="60" cy="60" r="34" fill="none" stroke="rgb(var(--color-coral-soft))" strokeWidth="5" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <span className="font-display text-display-lg text-on-surface tabular-nums leading-none">
                  {activeReadout ? `${rotationPct}%` : '—'}
                </span>
                <span className="text-label-sm text-on-surface-muted mt-1">Rotação</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-label-md pt-3 border-t border-outline">
            <span className="text-on-surface-muted">Rotação vs. Tração</span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {activeReadout ? `${rotationPct} / ${tractionPct}` : '—'}
            </span>
          </div>
        </article>
      </section>

      {/* Bento Grid Linha 2 */}
      <section className="grid grid-cols-12 gap-6 items-stretch">
        {/* Setups recentes */}
        <article className="col-span-12 lg:col-span-7 liquid-glass text-on-surface-card rounded-card-lg p-7 flex flex-col justify-between gap-5">
          <header className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Setups recentes</h2>
              <p className="text-body-sm text-on-surface-muted">
                {selectedCar
                  ? `Arquivos .ini salvos para ${selectedCar.name}`
                  : 'Selecione um carro para listar os setups'}
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToComparator}
              disabled={setups.length < 2}
              className="px-4 py-2 rounded-full bg-ink text-on-ink font-label text-label-md hover:opacity-90 transition-opacity duration-state-change disabled:opacity-40"
            >
              Comparar
            </button>
          </header>

          {relevantSetups.length === 0 ? (
            <div className="p-6 rounded-tile liquid-glass-nested text-center flex flex-col gap-2">
              <p className="font-label text-label-lg text-on-surface">
                Nenhum setup salvo encontrado para este carro
              </p>
              <p className="text-body-sm text-on-surface-muted">
                Salve um setup dentro do Assetto Corsa ou verifique a pasta de setups nas
                Configurações.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
              {relevantSetups.slice(0, 8).map((entry) => {
                const isActive = activeSetupEntry?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onOpenSetupInEditor(entry)}
                    className={`w-full flex items-center justify-between gap-4 px-4 py-3 rounded-tile text-left transition-colors duration-state-change ${
                      isActive
                        ? 'bg-coral-soft/75 border border-coral-mid/70 hover:bg-coral-soft/90'
                        : 'liquid-glass-nested hover:bg-surface-subtle/75'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          isActive ? 'bg-coral' : 'bg-ink/70'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="font-label text-label-lg text-on-surface truncate">
                          {entry.name}
                        </p>
                        <p className="text-body-sm text-on-surface-muted font-mono text-[12px] truncate">
                          pasta: {entry.folder} · {entry.fileName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isActive ? (
                        <span className="px-3 py-1 rounded-full bg-surface-card/90 text-on-surface font-label text-label-sm">
                          Ativo
                        </span>
                      ) : (
                        <span className="font-mono text-label-md text-on-surface-muted tabular-nums">
                          {formatDateShort(entry.modifiedAtMs)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </article>

        {/* Atalhos rápidos */}
        <div className="col-span-12 lg:col-span-5 flex flex-col justify-between gap-4">
          <button
            type="button"
            onClick={onGoToEditor}
            className="liquid-glass text-on-surface-card rounded-card-lg p-5 hover:bg-surface-subtle/60 transition-all duration-state-change flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 rounded-full bg-coral-soft text-on-coral-soft flex items-center justify-center shrink-0">
                <SlidersIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-headline text-headline-md text-on-surface">Editor Visual</h3>
                <p className="text-body-sm text-on-surface-muted truncate">
                  {activeReadout?.summaryLine ??
                    'Pneus, camber, ARB, suspensão e amortecedores'}
                </p>
              </div>
            </div>
            <span className="px-4 py-2 rounded-full bg-primary text-on-primary font-label text-label-md shrink-0">
              Abrir
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToComparator}
            className="liquid-glass text-on-surface-card rounded-card-lg p-5 hover:bg-surface-subtle/60 transition-all duration-state-change flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 rounded-full bg-surface-subtle text-on-surface flex items-center justify-center shrink-0">
                <CompareIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-headline text-headline-md text-on-surface">Comparador A/B</h3>
                <p className="text-body-sm text-on-surface-muted truncate">
                  {setups.length >= 2
                    ? `Compare 2 dos ${setups.length} setups com resumo de efeitos`
                    : 'Compare dois setups .ini lado a lado'}
                </p>
              </div>
            </div>
            <span className="w-9 h-9 rounded-full bg-surface-subtle flex items-center justify-center text-on-surface shrink-0">
              <ArrowRightIcon className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToSettings}
            className="liquid-glass text-on-surface-card rounded-card-lg p-5 hover:bg-surface-subtle/60 transition-all duration-state-change flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 rounded-full bg-ink text-on-ink flex items-center justify-center shrink-0">
                <SettingsIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-headline text-headline-md text-on-surface">
                  Caminhos do Assetto Corsa
                </h3>
                <p className="text-body-sm text-on-surface-muted truncate">
                  Jogo, pasta de setups e telemetria Telemetrick
                </p>
              </div>
            </div>
            <span className="w-9 h-9 rounded-full bg-surface-subtle flex items-center justify-center text-on-surface shrink-0">
              <ArrowRightIcon className="w-4 h-4" />
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
