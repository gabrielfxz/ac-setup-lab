import { useEffect, useMemo, useRef, useState } from 'react';
import { CarDiagram } from '../components/CarDiagram';
import { AlertIcon, ChevronDownIcon, GroupIcon, LinkIcon, RefreshIcon } from '../components/Icons';
import { ParameterControl } from '../components/ParameterControl';
import { SaveSetupModal } from '../components/SaveSetupModal';
import type { SaveSetupMode } from '../components/SaveSetupModal';
import { SearchableSelect } from '../components/SearchableSelect';
import type { SelectOption } from '../components/SearchableSelect';
import {
  GROUP_ORDER,
  clampToLimit,
  getGroupMeta,
  resolveAllParameters,
  resolveParameter,
} from '../domain/effectCatalog';
import { serializeSetupIni } from '../domain/iniParser';
import { buildSetupQuickReadout } from '../domain/setupBalance';
import type {
  CarSetupSchema,
  CarSummary,
  ParsedSetupFile,
  ResolvedParameter,
  SaveSetupResponse,
  SetupFileEntry,
  SetupGroupId,
  TrackSummary,
} from '../domain/types';

interface EditorPageProps {
  selectedCar: CarSummary | null;
  selectedTrack: TrackSummary | null;
  setups: SetupFileEntry[];
  activeSetupEntry: SetupFileEntry | null;
  baseSetup: ParsedSetupFile | null;
  draftParameters: Record<string, number>;
  schema: CarSetupSchema;
  onSelectSetupEntry: (entryId: string) => void;
  onUpdateParameters: (next: Record<string, number>) => void;
  onResetDraft: () => void;
  onSaveSetup: (params: {
    targetFolder: string;
    fileName: string;
    content: string;
    overwrite: boolean;
  }) => Promise<SaveSetupResponse>;
}

export function EditorPage({
  selectedCar,
  selectedTrack,
  setups,
  activeSetupEntry,
  baseSetup,
  draftParameters,
  schema,
  onSelectSetupEntry,
  onUpdateParameters,
  onResetDraft,
  onSaveSetup,
}: EditorPageProps) {
  const [mirrorAxle, setMirrorAxle] = useState(true);
  const [activeGroup, setActiveGroup] = useState<SetupGroupId | null>(null);
  const [isSaveMenuOpen, setIsSaveMenuOpen] = useState(false);
  const [saveModalMode, setSaveModalMode] = useState<SaveSetupMode>('new');
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);
  const saveMenuRef = useRef<HTMLDivElement | null>(null);
  const groupRefs = useRef<Partial<Record<SetupGroupId, HTMLElement | null>>>({});

  useEffect(() => {
    if (!isSaveMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (saveMenuRef.current && !saveMenuRef.current.contains(event.target as Node)) {
        setIsSaveMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSaveMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSaveMenuOpen]);

  const setupOptions: SelectOption[] = useMemo(
    () =>
      setups.map((s) => ({
        id: s.id,
        label: s.name,
        subtitle: `${s.folder}/${s.fileName}`,
        badge: s.isGeneric ? 'generic' : s.folder,
      })),
    [setups],
  );

  const resolvedParams = useMemo(
    () => resolveAllParameters(draftParameters, schema),
    [draftParameters, schema],
  );

  const modifiedKeys = useMemo(() => {
    const set = new Set<string>();
    if (!baseSetup) return set;
    for (const [key, val] of Object.entries(draftParameters)) {
      if (baseSetup.parameters[key] !== val) {
        set.add(key);
      }
    }
    return set;
  }, [baseSetup, draftParameters]);

  const modifiedGroups = useMemo(() => {
    const groups = new Set<SetupGroupId>();
    for (const p of resolvedParams) {
      if (modifiedKeys.has(p.key)) {
        groups.add(p.group);
      }
    }
    return groups;
  }, [resolvedParams, modifiedKeys]);

  const groupedParameters = useMemo(() => {
    const map = new Map<SetupGroupId, ResolvedParameter[]>();
    for (const param of resolvedParams) {
      const list = map.get(param.group) ?? [];
      list.push(param);
      map.set(param.group, list);
    }
    return GROUP_ORDER.map((groupId) => ({
      id: groupId,
      meta: getGroupMeta(groupId),
      items: map.get(groupId) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [resolvedParams]);

  const liveDraftSetup: ParsedSetupFile | null = useMemo(() => {
    if (!baseSetup) return null;
    return {
      ...baseSetup,
      parameters: draftParameters,
    };
  }, [baseSetup, draftParameters]);

  const liveReadout = useMemo(
    () => buildSetupQuickReadout(liveDraftSetup, schema),
    [liveDraftSetup, schema],
  );

  const changedSummary = useMemo(() => {
    if (!baseSetup) return [];
    return Array.from(modifiedKeys).map((key) => {
      const before = resolveParameter(key, baseSetup.parameters[key] ?? 0, schema);
      const after = resolveParameter(key, draftParameters[key] ?? 0, schema);
      return `${after.label}: ${before.formattedValue} -> ${after.formattedValue}`;
    });
  }, [baseSetup, modifiedKeys, draftParameters, schema]);

  const handleParamChange = (param: ResolvedParameter, nextRawValue: number) => {
    const next = { ...draftParameters, [param.key]: nextRawValue };
    if (mirrorAxle && param.pairKey && Object.prototype.hasOwnProperty.call(draftParameters, param.pairKey)) {
      const pairSpec = schema.parameters[param.pairKey];
      next[param.pairKey] = pairSpec ? clampToLimit(nextRawValue, pairSpec) : nextRawValue;
    }
    onUpdateParameters(next);
  };

  const scrollToGroup = (groupId: SetupGroupId) => {
    setActiveGroup(groupId);
    const el = groupRefs.current[groupId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const suggestedFileName = useMemo(() => {
    if (!activeSetupEntry) return 'novo_setup.ini';
    return `${activeSetupEntry.name}_novo.ini`;
  }, [activeSetupEntry]);

  if (!selectedCar) {
    return (
      <section className="liquid-glass rounded-card-lg p-10 text-center flex flex-col items-center gap-3">
        <h1 className="font-headline text-headline-lg text-on-surface">
          Nenhum carro selecionado
        </h1>
        <p className="text-body-md text-on-surface-muted max-w-md">
          Volte à tela Início para escolher um carro instalado no Assetto Corsa.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho do Editor */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3.5 py-1 rounded-full bg-coral-soft text-on-coral-soft font-label text-label-md">
              {selectedCar.name}
              {selectedTrack ? ` · ${selectedTrack.name}` : ''}
            </span>
            <span className="text-label-md text-on-surface-muted">
              {modifiedKeys.size === 0
                ? 'Sem alterações pendentes'
                : `${modifiedKeys.size} ${modifiedKeys.size === 1 ? 'alteração não salva' : 'alterações não salvas'}`}
            </span>
          </div>
          <h1 className="font-display text-display-xl text-on-surface">
            {activeSetupEntry?.name ?? 'Editor Visual de Setup'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {setupOptions.length > 0 && (
            <SearchableSelect
              label="Setup aberto"
              placeholder="Escolher setup .ini"
              options={setupOptions}
              selectedId={activeSetupEntry?.id ?? null}
              onSelect={onSelectSetupEntry}
              pillClassName="max-w-[280px]"
            />
          )}

          <button
            type="button"
            onClick={() => setMirrorAxle((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-4 py-3 rounded-full font-label text-label-md transition-colors duration-state-change ${
              mirrorAxle
                ? 'bg-coral-soft text-on-coral-soft border border-coral-mid/70'
                : 'liquid-glass-pill text-on-surface-muted hover:text-on-surface'
            }`}
            title="Ao ajustar uma roda, espelha automaticamente para o outro lado do mesmo eixo"
          >
            <LinkIcon className="w-4 h-4" />
            <span>Espelhar eixo: {mirrorAxle ? 'Sim' : 'Não'}</span>
          </button>

          {modifiedKeys.size > 0 && (
            <button
              type="button"
              onClick={onResetDraft}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-ink text-on-ink font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change"
            >
              <RefreshIcon className="w-4 h-4" />
              <span>Descartar</span>
            </button>
          )}

          <div ref={saveMenuRef} className="relative">
            <button
              type="button"
              disabled={!baseSetup}
              aria-expanded={isSaveMenuOpen}
              aria-haspopup="menu"
              onClick={() => setIsSaveMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2.5 pl-7 pr-6 py-3.5 rounded-full bg-primary text-on-primary font-label text-label-lg shadow-[0_10px_24px_-6px_rgba(212,60,32,0.35)] hover:opacity-95 transition-opacity duration-state-change disabled:opacity-45"
            >
              <span>Salvar setup</span>
              <ChevronDownIcon
                className={`w-4 h-4 transition-transform duration-state-change ${
                  isSaveMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isSaveMenuOpen && baseSetup && (
              <div
                role="menu"
                aria-label="Opções de salvamento"
                className="absolute right-0 mt-2 w-72 z-40 rounded-card bg-popover/95 backdrop-blur-2xl border border-outline shadow-[0_24px_56px_-12px_rgba(0,0,0,0.22)] p-2 flex flex-col gap-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={!activeSetupEntry}
                  onClick={() => {
                    setIsSaveMenuOpen(false);
                    setSaveModalMode('current');
                    setIsSaveModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-3 rounded-tile hover:bg-coral-soft/75 transition-colors duration-state-change disabled:opacity-45"
                >
                  <p className="font-label text-label-md text-on-surface">
                    Salvar setup atual
                  </p>
                  <p className="text-label-sm text-on-surface-muted font-mono text-[11px] truncate mt-0.5">
                    {activeSetupEntry
                      ? `${activeSetupEntry.folder}/${activeSetupEntry.fileName} (cria backup)`
                      : 'Nenhum arquivo aberto'}
                  </p>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsSaveMenuOpen(false);
                    setSaveModalMode('new');
                    setIsSaveModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-3 rounded-tile hover:bg-surface-subtle/80 transition-colors duration-state-change"
                >
                  <p className="font-label text-label-md text-on-surface">
                    Salvar como novo setup
                  </p>
                  <p className="text-label-sm text-on-surface-muted mt-0.5">
                    Criar arquivo novo na pista selecionada ou em generic
                  </p>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Banner de aviso quando salvo com sucesso */}
      {lastSavedNotice && (
        <div className="p-4 rounded-card bg-success-soft border border-success/20 text-on-success-soft flex items-center justify-between gap-4">
          <span className="text-body-sm font-medium">{lastSavedNotice}</span>
          <button
            type="button"
            onClick={() => setLastSavedNotice(null)}
            className="text-label-sm underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Aviso informativo para carro sem pasta data aberta */}
      {!schema.hasOpenData && (
        <div className="p-4 rounded-card liquid-glass flex items-center gap-3 text-body-sm text-on-surface-muted">
          <AlertIcon className="w-5 h-5 text-coral shrink-0" />
          <p>
            Este carro não possui pasta <code className="font-mono text-on-surface">data/setup.ini</code> aberta
            {selectedCar.hasDataAcd ? ' (usa data.acd empacotado)' : ''}. Os valores do setup salvo podem ser
            editados pelo campo numérico, com limites marcados como <strong className="text-on-surface">não informados</strong>.
          </p>
        </div>
      )}

      {!baseSetup ? (
        <section className="liquid-glass rounded-card-lg p-10 text-center flex flex-col items-center gap-3">
          <h2 className="font-headline text-headline-lg text-on-surface">
            Nenhum arquivo .ini carregado para {selectedCar.name}
          </h2>
          <p className="text-body-md text-on-surface-muted max-w-lg">
            Salve pelo menos um setup deste carro dentro do Assetto Corsa para editá-lo e
            compará-lo aqui.
          </p>
        </section>
      ) : (
        <>
          {/* Chips rápidos de navegação entre os grupos */}
          <div className="flex flex-wrap items-center gap-2">
            {groupedParameters.map((group) => {
              const isSelected = activeGroup === group.id;
              const isGroupModified = modifiedGroups.has(group.id);
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => scrollToGroup(group.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-label text-label-md transition-colors duration-state-change ${
                    isSelected
                      ? 'bg-ink text-on-ink'
                      : isGroupModified
                        ? 'bg-coral-soft text-on-coral-soft border border-coral-mid/70'
                        : 'liquid-glass-pill text-on-surface hover:bg-surface-subtle/75'
                  }`}
                >
                  <GroupIcon group={group.id} className="w-3.5 h-3.5" />
                  <span>{group.meta.label}</span>
                  <span className="font-mono text-[11px] opacity-70">{group.items.length}</span>
                </button>
              );
            })}
          </div>

          {/* Grid principal do Editor: Diagrama à esquerda + Grupos à direita */}
          <section className="grid grid-cols-12 gap-6 items-start">
            <div className="col-span-12 lg:col-span-4 2xl:col-span-3 lg:sticky lg:top-6">
              <CarDiagram
                carName={selectedCar.name}
                readout={liveReadout}
                activeGroup={activeGroup}
                modifiedGroups={modifiedGroups}
                onSelectGroup={scrollToGroup}
              />
            </div>

            <div className="col-span-12 lg:col-span-8 2xl:col-span-9 grid grid-cols-1 xl:grid-cols-2 gap-5">
              {groupedParameters.map((group) => {
                const groupHasChanges = modifiedGroups.has(group.id);
                const isWideGroup = group.items.length >= 4;
                return (
                  <article
                    key={group.id}
                    ref={(node) => {
                      groupRefs.current[group.id] = node;
                    }}
                    className={`liquid-glass rounded-card-lg p-6 flex flex-col gap-4 scroll-mt-6 ${
                      isWideGroup ? 'xl:col-span-2' : ''
                    } ${activeGroup === group.id ? 'ring-2 ring-coral/35' : ''}`}
                  >
                    <header className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center ${
                            groupHasChanges
                              ? 'bg-coral-soft text-on-coral-soft'
                              : 'bg-surface-subtle text-on-surface'
                          }`}
                        >
                          <GroupIcon group={group.id} className="w-4 h-4" />
                        </span>
                        <div>
                          <h2 className="font-headline text-headline-md text-on-surface">
                            {group.meta.label}
                          </h2>
                          <p className="text-label-sm text-on-surface-muted">
                            {group.meta.description}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-3 py-1 rounded-full font-label text-label-sm shrink-0 ${
                          groupHasChanges
                            ? 'bg-coral-soft text-on-coral-soft'
                            : 'text-on-surface-muted'
                        }`}
                      >
                        {groupHasChanges ? 'Ajustado' : 'Base'}
                      </span>
                    </header>

                    <div
                      className={
                        isWideGroup
                          ? 'grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3.5'
                          : 'flex flex-col gap-3.5'
                      }
                    >
                      {group.items.map((param) => {
                        const isModified = modifiedKeys.has(param.key);
                        const originalResolved =
                          isModified && baseSetup.parameters[param.key] !== undefined
                            ? resolveParameter(param.key, baseSetup.parameters[param.key], schema)
                            : undefined;

                        return (
                          <ParameterControl
                            key={param.key}
                            param={param}
                            schema={schema}
                            isModified={isModified}
                            originalFormattedValue={originalResolved?.formattedValue}
                            onChange={(nextVal) => handleParamChange(param, nextVal)}
                          />
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      {baseSetup && (
        <SaveSetupModal
          isOpen={isSaveModalOpen}
          mode={saveModalMode}
          carName={selectedCar.name}
          carId={selectedCar.id}
          currentFolder={activeSetupEntry?.folder}
          currentFileName={activeSetupEntry?.fileName}
          selectedTrackId={selectedTrack?.id ?? null}
          selectedTrackName={selectedTrack?.name ?? null}
          defaultFileName={suggestedFileName}
          defaultDescription={baseSetup.description ?? ''}
          changedSummary={changedSummary}
          onClose={() => setIsSaveModalOpen(false)}
          onConfirmSave={async ({ targetFolder, fileName, description, overwrite }) => {
            const content = serializeSetupIni(baseSetup, draftParameters, {
              carModel: selectedCar.id,
              description,
            });
            const result = await onSaveSetup({
              targetFolder,
              fileName,
              content,
              overwrite,
            });
            if (result.status === 'saved') {
              setLastSavedNotice(
                result.backupPath
                  ? `Setup salvo em ${result.fullPath} (backup guardado em _backups).`
                  : `Setup novo salvo com sucesso em ${result.fullPath}.`,
              );
            }
            return result;
          }}
        />
      )}
    </div>
  );
}
