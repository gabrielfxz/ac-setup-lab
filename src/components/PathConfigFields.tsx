import { AlertIcon, CheckIcon, FolderIcon } from './Icons';
import type { AppPaths, PathValidation } from '../domain/types';

interface PathConfigFieldsProps {
  paths: AppPaths;
  validation: PathValidation | null;
  onChange: (next: AppPaths) => void;
  onPickDirectory: (field: keyof AppPaths, title: string) => Promise<void>;
}

function StatusBadge({
  tone,
  label,
}: {
  tone: 'success' | 'warning' | 'neutral';
  label: string;
}) {
  const styles =
    tone === 'success'
      ? 'bg-success-soft text-on-success-soft'
      : tone === 'warning'
        ? 'bg-coral-soft text-on-coral-soft'
        : 'bg-surface-subtle text-on-surface-muted';

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm ${styles}`}>
      {tone === 'success' ? (
        <CheckIcon className="w-3.5 h-3.5" />
      ) : tone === 'warning' ? (
        <AlertIcon className="w-3.5 h-3.5" />
      ) : null}
      <span>{label}</span>
    </span>
  );
}

export function PathConfigFields({
  paths,
  validation,
  onChange,
  onPickDirectory,
}: PathConfigFieldsProps) {
  const hasGame = Boolean(paths.gamePath.trim());
  const hasSetups = Boolean(paths.setupsPath.trim());
  const hasTelemetry = Boolean(paths.telemetryPath.trim());

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Pasta do jogo */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="input-game-path"
            className="font-headline text-headline-md text-on-surface flex items-center gap-2"
          >
            <FolderIcon className="w-4 h-4 text-on-surface-muted" />
            <span>Pasta de instalação do Assetto Corsa</span>
            <span className="px-2.5 py-0.5 rounded-full bg-coral-soft text-on-coral-soft font-label text-[11px]">
              Obrigatória
            </span>
          </label>
          <div className="flex items-center gap-2">
            {!hasGame ? (
              <StatusBadge tone="neutral" label="Não informada" />
            ) : validation ? (
              <>
                <StatusBadge
                  tone={validation.carsDirExists ? 'success' : 'warning'}
                  label={validation.carsDirExists ? 'content/cars ok' : 'content/cars não encontrado'}
                />
                <StatusBadge
                  tone={validation.tracksDirExists ? 'success' : 'warning'}
                  label={validation.tracksDirExists ? 'content/tracks ok' : 'content/tracks não encontrado'}
                />
              </>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            id="input-game-path"
            type="text"
            value={paths.gamePath}
            onChange={(e) => onChange({ ...paths, gamePath: e.target.value })}
            placeholder="Ex.: ...\SteamLibrary\steamapps\common\assettocorsa"
            className="flex-1 min-w-0 px-4 py-3 rounded-full bg-control/90 border border-outline font-mono text-mono-md text-on-surface placeholder:text-on-surface-muted/60 focus:outline-none focus:border-coral"
          />
          <button
            type="button"
            onClick={() =>
              void onPickDirectory(
                'gamePath',
                'Selecione a pasta de instalação do Assetto Corsa',
              )
            }
            className="px-5 py-3 rounded-full liquid-glass-pill font-label text-label-md text-on-surface hover:bg-surface-subtle/75 transition-colors shrink-0"
          >
            Procurar pasta...
          </button>
        </div>

        <span className="text-body-sm text-on-surface-muted">
          Pasta raiz onde ficam <code className="font-mono">content\cars</code> e{' '}
          <code className="font-mono">content\tracks</code>. Acessada exclusivamente em modo leitura.
        </span>
      </div>

      {/* 2. Pasta dos setups */}
      <div className="flex flex-col gap-1.5 pt-3 border-t border-outline">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="input-setups-path"
            className="font-headline text-headline-md text-on-surface flex items-center gap-2"
          >
            <FolderIcon className="w-4 h-4 text-coral" />
            <span>Pasta de setups salvos</span>
            <span className="px-2.5 py-0.5 rounded-full bg-coral-soft text-on-coral-soft font-label text-[11px]">
              Obrigatória
            </span>
          </label>
          {!hasSetups ? (
            <StatusBadge tone="neutral" label="Não informada" />
          ) : validation ? (
            <StatusBadge
              tone={validation.setupsExists ? 'success' : 'warning'}
              label={validation.setupsExists ? 'Pasta encontrada' : 'Pasta não encontrada'}
            />
          ) : null}
        </div>

        <div className="flex items-center gap-2.5">
          <input
            id="input-setups-path"
            type="text"
            value={paths.setupsPath}
            onChange={(e) => onChange({ ...paths, setupsPath: e.target.value })}
            placeholder="Ex.: ...\Documents\Assetto Corsa\setups"
            className="flex-1 min-w-0 px-4 py-3 rounded-full bg-control/90 border border-outline font-mono text-mono-md text-on-surface placeholder:text-on-surface-muted/60 focus:outline-none focus:border-coral"
          />
          <button
            type="button"
            onClick={() =>
              void onPickDirectory(
                'setupsPath',
                'Selecione a pasta de setups do Assetto Corsa',
              )
            }
            className="px-5 py-3 rounded-full liquid-glass-pill font-label text-label-md text-on-surface hover:bg-surface-subtle/75 transition-colors shrink-0"
          >
            Procurar pasta...
          </button>
        </div>

        <span className="text-body-sm text-on-surface-muted">
          Onde o Assetto Corsa guarda <code className="font-mono">&lt;carro&gt;\&lt;pista-ou-generic&gt;\*.ini</code>.
          Novos setups são gravados aqui com proteção contra sobrescrita silenciosa.
        </span>
      </div>

      {/* 3. Pasta de telemetria (opcional) */}
      <div className="flex flex-col gap-1.5 pt-3 border-t border-outline">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="input-telemetry-path"
            className="font-headline text-headline-md text-on-surface flex items-center gap-2"
          >
            <FolderIcon className="w-4 h-4 text-on-surface-muted" />
            <span>Pasta de telemetria (Telemetrick)</span>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-on-surface-muted font-label text-[11px]">
              Opcional
            </span>
          </label>
          {!hasTelemetry ? (
            <StatusBadge tone="neutral" label="Opcional — pode configurar depois" />
          ) : validation ? (
            <StatusBadge
              tone={validation.telemetryExists ? 'success' : 'warning'}
              label={validation.telemetryExists ? 'Pasta encontrada' : 'Pasta não encontrada'}
            />
          ) : null}
        </div>

        <div className="flex items-center gap-2.5">
          <input
            id="input-telemetry-path"
            type="text"
            value={paths.telemetryPath}
            onChange={(e) => onChange({ ...paths, telemetryPath: e.target.value })}
            placeholder="Ex.: ...\Documents\Assetto Corsa\apps\telemetrick\exported"
            className="flex-1 min-w-0 px-4 py-3 rounded-full bg-control/90 border border-outline font-mono text-mono-md text-on-surface placeholder:text-on-surface-muted/60 focus:outline-none focus:border-coral"
          />
          <button
            type="button"
            onClick={() =>
              void onPickDirectory(
                'telemetryPath',
                'Selecione a pasta de CSVs exportados do Telemetrick (opcional)',
              )
            }
            className="px-5 py-3 rounded-full liquid-glass-pill font-label text-label-md text-on-surface hover:bg-surface-subtle/75 transition-colors shrink-0"
          >
            Procurar pasta...
          </button>
        </div>

        <span className="text-body-sm text-on-surface-muted">
          Pasta de CSVs exportados pelo Telemetrick (usada nas análises de telemetria da Fase 2).
          Pode deixar em branco se não usar telemetria ainda.
        </span>
      </div>
    </div>
  );
}
