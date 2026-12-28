import { useMemo } from 'react';
import { ArrowRightIcon, GroupIcon, SwapIcon } from '../components/Icons';
import { SearchableSelect } from '../components/SearchableSelect';
import type { SelectOption } from '../components/SearchableSelect';
import { compareSetups } from '../domain/comparator';
import type {
  CarSetupSchema,
  CarSummary,
  ParsedSetupFile,
  SetupFileEntry,
  TrackSummary,
} from '../domain/types';

interface ComparatorPageProps {
  selectedCar: CarSummary | null;
  selectedTrack: TrackSummary | null;
  setups: SetupFileEntry[];
  setupAEntry: SetupFileEntry | null;
  setupBEntry: SetupFileEntry | null;
  setupAParsed: ParsedSetupFile | null;
  setupBParsed: ParsedSetupFile | null;
  schema: CarSetupSchema;
  onSelectSetupA: (entryId: string) => void;
  onSelectSetupB: (entryId: string) => void;
  onSwapSetups: () => void;
  onOpenSetupBInEditor: () => void;
}

export function ComparatorPage({
  selectedCar,
  selectedTrack,
  setups,
  setupAEntry,
  setupBEntry,
  setupAParsed,
  setupBParsed,
  schema,
  onSelectSetupA,
  onSelectSetupB,
  onSwapSetups,
  onOpenSetupBInEditor,
}: ComparatorPageProps) {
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

  const comparison = useMemo(() => {
    if (!setupAParsed || !setupBParsed) return null;
    return compareSetups(setupAParsed, setupBParsed, schema);
  }, [setupAParsed, setupBParsed, schema]);

  if (!selectedCar) {
    return (
      <section className="liquid-glass rounded-card-lg p-10 text-center flex flex-col items-center gap-3">
        <h1 className="font-headline text-headline-lg text-on-surface">
          Selecione um carro na tela Início
        </h1>
        <p className="text-body-md text-on-surface-muted max-w-md">
          O comparador A/B mostra lado a lado as diferenças reais entre dois setups do mesmo carro.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho e seletores Setup A / B */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-label-md text-on-surface-muted">
            {selectedCar.name}
            {selectedTrack ? ` · ${selectedTrack.name}` : ''}
            {comparison
              ? ` · Exibindo apenas ${comparison.differences.length} ${
                  comparison.differences.length === 1 ? 'diferença' : 'diferenças'
                }`
              : ''}
          </span>
          <h1 className="font-display text-display-xl text-on-surface">Comparador A/B</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SearchableSelect
            label="Setup A (Base)"
            placeholder="Escolher Setup A"
            options={setupOptions}
            selectedId={setupAEntry?.id ?? null}
            onSelect={onSelectSetupA}
            pillClassName="max-w-[260px]"
          />

          <button
            type="button"
            onClick={onSwapSetups}
            disabled={!setupAEntry || !setupBEntry}
            aria-label="Inverter Setup A e Setup B"
            title="Inverter Setup A e Setup B"
            className="w-10 h-10 rounded-full liquid-glass-pill text-on-surface flex items-center justify-center hover:bg-surface-subtle/75 transition-colors disabled:opacity-40"
          >
            <SwapIcon className="w-4 h-4" />
          </button>

          <SearchableSelect
            label="Setup B (Comparado)"
            placeholder="Escolher Setup B"
            options={setupOptions}
            selectedId={setupBEntry?.id ?? null}
            onSelect={onSelectSetupB}
            pillClassName="max-w-[260px] ring-1 ring-coral/35"
          />

          <button
            type="button"
            disabled={!setupBEntry}
            onClick={onOpenSetupBInEditor}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-ink text-on-ink font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change disabled:opacity-40"
          >
            <span>Abrir Setup B no Editor</span>
          </button>
        </div>
      </section>

      {setups.length < 2 ? (
        <section className="liquid-glass rounded-card-lg p-10 text-center flex flex-col items-center gap-3">
          <h2 className="font-headline text-headline-lg text-on-surface">
            São necessários pelo menos 2 setups salvos para comparar
          </h2>
          <p className="text-body-md text-on-surface-muted max-w-lg">
            Este carro possui atualmente {setups.length}{' '}
            {setups.length === 1 ? 'arquivo .ini' : 'arquivos .ini'}. Crie um setup novo no Editor
            ou escolha outro carro com múltiplos setups (como o VDC Onevia).
          </p>
        </section>
      ) : !comparison ? (
        <section className="liquid-glass rounded-card-lg p-10 text-center">
          <p className="text-body-md text-on-surface-muted">
            Carregando comparação entre {setupAEntry?.name} e {setupBEntry?.name}...
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-12 gap-6 items-start">
          {/* Esquerda: somente diferenças agrupadas por sistema */}
          <div className="col-span-12 lg:col-span-8 flex flex-col gap-5">
            {comparison.grouped.length === 0 ? (
              <article className="liquid-glass rounded-card-lg p-8 text-center flex flex-col gap-2">
                <h2 className="font-headline text-headline-lg text-on-surface">
                  Nenhuma diferença encontrada
                </h2>
                <p className="text-body-md text-on-surface-muted">
                  Todos os {comparison.identicalCount} parâmetros comparados têm exatamente o mesmo
                  valor entre <strong className="text-on-surface">{setupAEntry?.name}</strong> e{' '}
                  <strong className="text-on-surface">{setupBEntry?.name}</strong>.
                </p>
              </article>
            ) : (
              comparison.grouped.map((group) => (
                <article
                  key={group.group}
                  className="liquid-glass rounded-card-lg p-7 flex flex-col gap-4"
                >
                  <header className="flex items-center justify-between border-b border-outline pb-3.5">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-full bg-coral-soft text-on-coral-soft flex items-center justify-center">
                        <GroupIcon group={group.group} className="w-4 h-4" />
                      </span>
                      <h2 className="font-headline text-headline-md text-on-surface">
                        {group.groupLabel}
                      </h2>
                    </div>
                    <span className="text-label-md text-on-surface-muted">
                      {group.items.length}{' '}
                      {group.items.length === 1 ? 'alteração' : 'alterações'}
                    </span>
                  </header>

                  <div className="flex flex-col divide-y divide-outline/60">
                    {group.items.map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-12 items-center gap-4 py-3.5 first:pt-1 last:pb-1"
                      >
                        <div className="col-span-12 md:col-span-5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-label text-label-lg text-on-surface">
                              {item.label}
                            </p>
                            {!item.isKnownParameter && (
                              <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-muted font-mono text-[11px]">
                                bruto
                              </span>
                            )}
                          </div>
                          {item.effectExplanation && (
                            <p className="text-body-sm text-on-surface-muted mt-0.5">
                              {item.effectExplanation}
                            </p>
                          )}
                        </div>

                        <div className="col-span-9 md:col-span-5 flex items-center md:justify-end gap-2.5 flex-wrap">
                          <span className="font-mono text-mono-md text-on-surface-muted tabular-nums px-3.5 py-1.5 rounded-full liquid-glass-nested">
                            {item.formattedA}
                          </span>
                          <ArrowRightIcon className="w-4 h-4 text-coral shrink-0" />
                          <span className="font-mono text-mono-md text-on-coral-soft tabular-nums px-3.5 py-1.5 rounded-full bg-coral-soft">
                            {item.formattedB}
                          </span>
                        </div>

                        <div className="col-span-3 md:col-span-2 text-right">
                          <span className="font-mono text-mono-md text-primary tabular-nums">
                            {item.deltaFormatted}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              ))
            )}

            {/* Rodapé com estatística real de parâmetros idênticos */}
            <article className="liquid-glass rounded-card-lg p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-label-md text-on-surface-muted">
                  Parâmetros sem mudança omitidos para foco na análise
                </span>
                <p className="font-headline text-headline-md text-on-surface tabular-nums">
                  {comparison.identicalCount}{' '}
                  {comparison.identicalCount === 1
                    ? 'parâmetro idêntico'
                    : 'parâmetros idênticos'}{' '}
                  de {comparison.totalComparedCount} comparados
                </p>
              </div>
              <div className="flex items-center gap-2 text-label-sm font-mono text-on-surface-muted">
                <span className="px-3 py-1 rounded-full liquid-glass-nested">
                  A: {setupAEntry?.fileName}
                </span>
                <ArrowRightIcon className="w-3.5 h-3.5 text-coral" />
                <span className="px-3 py-1 rounded-full bg-coral-soft text-on-coral-soft">
                  B: {setupBEntry?.fileName}
                </span>
              </div>
            </article>
          </div>

          {/* Direita: Card Coral Liquid Glass com Efeito Combinado gerado por regras */}
          <aside className="col-span-12 lg:col-span-4 lg:sticky lg:top-6 liquid-glass-coral rounded-card-lg p-7 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-3">
              <span className="self-start px-3.5 py-1 rounded-full bg-surface-card/85 text-on-coral-soft font-label text-label-md">
                Efeito combinado (regras)
              </span>
              <h2 className="font-headline text-headline-lg text-on-coral-soft text-balance">
                {comparison.combinedSummary.headline}
              </h2>

              <ul className="flex flex-col gap-2 text-body-md text-on-coral-soft/90 pt-1">
                {comparison.combinedSummary.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              {comparison.combinedSummary.notes.length > 0 && (
                <div className="pt-2 border-t border-outline/60 flex flex-col gap-1">
                  {comparison.combinedSummary.notes.map((note) => (
                    <p key={note} className="text-body-sm text-on-coral-soft/80">
                      {note}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Indicadores de tendência por eixo */}
            <div className="flex flex-col gap-4 liquid-glass-nested rounded-tile p-5">
              <div className="flex items-center justify-between pb-3 border-b border-outline">
                <span className="font-label text-label-md text-on-surface">
                  Direção das mudanças (A → B)
                </span>
                <span className="font-mono text-mono-md text-on-coral-soft tabular-nums">
                  {comparison.differences.length} itens
                </span>
              </div>

              {comparison.combinedSummary.axes.map((axis) => (
                <div key={axis.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-label-md gap-2">
                    <span className="text-on-surface">{axis.label}</span>
                    <span className="font-mono text-label-sm text-on-coral-soft tabular-nums">
                      {axis.deltaLabel}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-surface-subtle rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-surface-enter ${
                        axis.tone === 'coral'
                          ? 'bg-coral'
                          : axis.tone === 'ink'
                            ? 'bg-ink'
                            : 'bg-chart-muted'
                      }`}
                      style={{ width: `${axis.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenSetupBInEditor}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-ink text-on-ink font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change"
            >
              <span>Abrir Setup B no Editor</span>
            </button>
          </aside>
        </section>
      )}
    </div>
  );
}
