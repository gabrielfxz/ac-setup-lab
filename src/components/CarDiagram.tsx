import type { SetupQuickReadout } from '../domain/setupBalance';
import type { SetupGroupId } from '../domain/types';

interface CarDiagramProps {
  carName: string;
  readout: SetupQuickReadout | null;
  activeGroup: SetupGroupId | null;
  modifiedGroups: Set<SetupGroupId>;
  onSelectGroup: (group: SetupGroupId) => void;
}

export function CarDiagram({
  carName,
  readout,
  activeGroup,
  modifiedGroups,
  onSelectGroup,
}: CarDiagramProps) {
  const rearHighlighted =
    activeGroup === 'pneus' ||
    activeGroup === 'diferencial' ||
    modifiedGroups.has('pneus');
  const frontHighlighted =
    activeGroup === 'alinhamento' ||
    activeGroup === 'freios' ||
    modifiedGroups.has('alinhamento');
  const suspensionHighlighted =
    activeGroup === 'suspensao' ||
    activeGroup === 'amortecedores' ||
    modifiedGroups.has('suspensao');

  const rotationPct = readout?.rotationPercent ?? 50;
  const tractionPct = readout?.tractionPercent ?? 50;
  const dashOffset = 119.38 * (1 - rotationPct / 100);

  const cInk = 'rgb(var(--color-on-surface))';
  const cCard = 'rgb(var(--color-surface-card))';
  const cSubtle = 'rgb(var(--color-surface-subtle))';
  const cOutline = 'rgb(var(--color-outline))';
  const cOutlineStrong = 'rgb(var(--color-outline-strong))';
  const cCoral = 'rgb(var(--color-coral))';
  const cCoralSoft = 'rgb(var(--color-coral-soft))';

  return (
    <aside className="liquid-glass rounded-card-lg p-7 flex flex-col justify-between gap-6 h-full">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">Mapa de ajustes</h2>
          <p className="text-body-sm text-on-surface-muted">
            Clique nos pontos para ir ao grupo
          </p>
        </div>
        <span className="px-3.5 py-1 rounded-full bg-surface-subtle font-mono text-mono-md text-on-surface tabular-nums">
          {rotationPct} / {tractionPct}
        </span>
      </header>

      {/* Diagrama top-view limpo em SVG com cores adaptáveis ao tema */}
      <div className="relative flex items-center justify-center py-5 liquid-glass-nested rounded-tile">
        <svg
          viewBox="0 0 280 420"
          className="w-60 h-auto"
          aria-label={`Diagrama visto de cima de ${carName}`}
        >
          <circle
            cx="140"
            cy="312"
            r="84"
            fill={cCoralSoft}
            opacity={rearHighlighted ? 0.78 : 0.45}
          />

          <line
            x1="48"
            y1="108"
            x2="232"
            y2="108"
            stroke={frontHighlighted ? cCoral : cOutlineStrong}
            strokeWidth={frontHighlighted ? 1.75 : 1.5}
            strokeDasharray="4 4"
          />
          <line
            x1="48"
            y1="312"
            x2="232"
            y2="312"
            stroke={rearHighlighted ? cCoral : cOutlineStrong}
            strokeWidth={rearHighlighted ? 1.85 : 1.5}
            strokeDasharray="4 4"
          />
          <line x1="140" y1="34" x2="140" y2="386" stroke={cOutline} strokeWidth="1" />

          {/* Rodas dianteiras -> Alinhamento */}
          <g
            onClick={() => onSelectGroup('alinhamento')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="Ir para Alinhamento"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectGroup('alinhamento');
            }}
          >
            <rect
              x="44"
              y="78"
              width="24"
              height="60"
              rx="8"
              fill={frontHighlighted ? cCoralSoft : cCard}
              stroke={frontHighlighted ? cCoral : cInk}
              strokeWidth="2"
              transform="rotate(-5 56 108)"
            />
            <rect
              x="212"
              y="78"
              width="24"
              height="60"
              rx="8"
              fill={frontHighlighted ? cCoralSoft : cCard}
              stroke={frontHighlighted ? cCoral : cInk}
              strokeWidth="2"
              transform="rotate(-5 224 108)"
            />
          </g>

          {/* Rodas traseiras -> Pneus */}
          <g
            onClick={() => onSelectGroup('pneus')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="Ir para Pneus"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectGroup('pneus');
            }}
          >
            <rect
              x="42"
              y="280"
              width="26"
              height="64"
              rx="8"
              fill={rearHighlighted ? cCoralSoft : cCard}
              stroke={rearHighlighted ? cCoral : cInk}
              strokeWidth="2.2"
            />
            <rect
              x="212"
              y="280"
              width="26"
              height="64"
              rx="8"
              fill={rearHighlighted ? cCoralSoft : cCard}
              stroke={rearHighlighted ? cCoral : cInk}
              strokeWidth="2.2"
            />
          </g>

          {/* Silhueta do chassi */}
          <path
            d="M 88 54 C 88 38, 192 38, 192 54 L 200 130 L 200 296 L 194 366 C 194 380, 86 380, 86 366 L 80 296 L 80 130 Z"
            fill={cCard}
            stroke={cInk}
            strokeWidth="1.75"
          />
          <path
            d="M 96 76 L 184 76 M 102 132 L 178 132 L 170 184 L 110 184 Z"
            fill="none"
            stroke={cOutlineStrong}
            strokeWidth="1.25"
          />
          <rect
            x="104"
            y="188"
            width="72"
            height="96"
            rx="14"
            fill={cSubtle}
            stroke={cOutlineStrong}
            strokeWidth="1.25"
          />
          <path
            d="M 92 346 L 188 346"
            stroke={cInk}
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Ponto central motor/turbo */}
          <g
            onClick={() => onSelectGroup('motor_turbo')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="Ir para Motor e Turbo"
          >
            <circle
              cx="140"
              cy="82"
              r="7"
              fill={activeGroup === 'motor_turbo' ? cCoral : cCard}
              stroke={cInk}
              strokeWidth="1.8"
            />
          </g>

          {/* Ponto ARB / Suspensão dianteira */}
          <g
            onClick={() => onSelectGroup('suspensao')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="Ir para Suspensão"
          >
            <circle
              cx="140"
              cy="112"
              r="6"
              fill={suspensionHighlighted ? cCoralSoft : cCard}
              stroke={suspensionHighlighted ? cCoral : cInk}
              strokeWidth="2"
            />
          </g>

          {/* Ponto diferencial traseiro */}
          <g
            onClick={() => onSelectGroup('diferencial')}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="Ir para Diferencial"
          >
            <circle
              cx="140"
              cy="312"
              r="7"
              fill={activeGroup === 'diferencial' ? cCoral : cCard}
              stroke={cCoral}
              strokeWidth="2"
            />
          </g>

          <circle cx="56" cy="108" r="4.5" fill={frontHighlighted ? cCoral : cInk} />
          <circle cx="224" cy="108" r="4.5" fill={frontHighlighted ? cCoral : cInk} />
          <circle cx="55" cy="312" r="5" fill={cCoral} />
          <circle cx="225" cy="312" r="5" fill={cCoral} />
        </svg>
      </div>

      {/* Callouts rápidos clicáveis */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onSelectGroup('alinhamento')}
          className={`p-3.5 rounded-tile text-left flex flex-col gap-0.5 transition-colors duration-state-change ${
            activeGroup === 'alinhamento'
              ? 'bg-coral-soft/90 border border-coral-mid/70'
              : 'liquid-glass-nested hover:bg-surface-subtle/75'
          }`}
        >
          <span className="text-label-sm text-on-surface-muted">Camber diant.</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {readout?.frontCamber ?? '—'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectGroup('pneus')}
          className={`p-3.5 rounded-tile text-left flex flex-col gap-0.5 transition-colors duration-state-change ${
            activeGroup === 'pneus' || modifiedGroups.has('pneus')
              ? 'bg-coral-soft/85 border border-coral-mid/70'
              : 'liquid-glass-nested hover:bg-surface-subtle/75'
          }`}
        >
          <span className="text-label-sm text-on-coral-soft">Pressão tras.</span>
          <span className="font-mono text-mono-md text-on-coral-soft tabular-nums">
            {readout?.rearPressure ?? '—'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectGroup('suspensao')}
          className={`p-3.5 rounded-tile text-left flex flex-col gap-0.5 transition-colors duration-state-change ${
            activeGroup === 'suspensao'
              ? 'bg-coral-soft/90 border border-coral-mid/70'
              : 'liquid-glass-nested hover:bg-surface-subtle/75'
          }`}
        >
          <span className="text-label-sm text-on-surface-muted">ARB diant.</span>
          <span className="font-mono text-mono-md text-on-surface truncate">
            {readout?.frontArb ?? '—'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectGroup('relacao')}
          className={`p-3.5 rounded-tile text-left flex flex-col gap-0.5 transition-colors duration-state-change ${
            activeGroup === 'relacao'
              ? 'bg-coral-soft/90 border border-coral-mid/70'
              : 'liquid-glass-nested hover:bg-surface-subtle/75'
          }`}
        >
          <span className="text-label-sm text-on-surface-muted">Relação final</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {readout?.finalRatio ?? '—'}
          </span>
        </button>
      </div>

      {/* Indicador de tendência */}
      <div className="flex items-center justify-between gap-4 p-4 rounded-tile liquid-glass-nested">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 relative flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="24" cy="24" r="19" fill="none" stroke={cOutline} strokeWidth="5" />
              <circle
                cx="24"
                cy="24"
                r="19"
                fill="none"
                stroke={cCoral}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray="119.38"
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span className="absolute font-mono text-[11px] text-on-surface tabular-nums">
              {rotationPct}%
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-label text-label-md text-on-surface">Equilíbrio estimado</p>
            <p className="text-body-sm text-on-surface-muted truncate">
              {readout?.balanceLabel ?? 'Carregue um setup'}
            </p>
          </div>
        </div>
        <div className="flex items-end gap-1 h-8 shrink-0">
          <span className="w-1.5 h-5 bg-ink rounded-full" />
          <span className="w-1.5 h-7 bg-coral rounded-full" />
          <span className="w-1.5 h-6 bg-coral-mid rounded-full" />
        </div>
      </div>
    </aside>
  );
}
