import { clampToLimit, formatParameterValue, isBinaryArb } from '../domain/effectCatalog';
import type { CarSetupSchema, ResolvedParameter } from '../domain/types';

interface ParameterControlProps {
  param: ResolvedParameter;
  schema: CarSetupSchema;
  isModified: boolean;
  originalFormattedValue?: string;
  onChange: (nextRawValue: number) => void;
}

export function ParameterControl({
  param,
  schema,
  isModified,
  originalFormattedValue,
  onChange,
}: ParameterControlProps) {
  const spec = schema.parameters[param.key];
  const binaryArb = isBinaryArb(param.key, spec);
  const hasOptions = Boolean(param.options && param.options.length > 0);

  const handleNumericInput = (rawText: string) => {
    const normalized = rawText.replace(',', '.');
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return;

    let nextRaw = parsed;
    if (param.scaleMode === 'tenths_degree') {
      nextRaw = Math.round(parsed * 10);
    } else if (param.scaleMode === 'percent_x10') {
      nextRaw = Math.round(parsed / 10);
    }

    onChange(spec ? clampToLimit(nextRaw, spec) : nextRaw);
  };

  // Valor exibido no input numérico (na unidade humana para camber/turbo)
  const displayNumericValue =
    param.scaleMode === 'tenths_degree'
      ? Number((param.rawValue / 10).toFixed(1))
      : param.scaleMode === 'percent_x10'
        ? param.rawValue * 10
        : param.rawValue;

  const displayMin =
    param.minRaw !== undefined
      ? param.scaleMode === 'tenths_degree'
        ? Number((param.minRaw / 10).toFixed(1))
        : param.scaleMode === 'percent_x10'
          ? param.minRaw * 10
          : param.minRaw
      : undefined;

  const displayMax =
    param.maxRaw !== undefined
      ? param.scaleMode === 'tenths_degree'
        ? Number((param.maxRaw / 10).toFixed(1))
        : param.scaleMode === 'percent_x10'
          ? param.maxRaw * 10
          : param.maxRaw
      : undefined;

  const displayStep =
    param.stepRaw !== undefined
      ? param.scaleMode === 'tenths_degree'
        ? Number((param.stepRaw / 10).toFixed(1))
        : param.scaleMode === 'percent_x10'
          ? param.stepRaw * 10
          : param.stepRaw
      : 1;

  const minLabel =
    param.minRaw !== undefined
      ? formatParameterValue(param.minRaw, {
          scaleMode: param.scaleMode,
          unit: param.unit,
          spec,
          schema,
          isArbToggle: binaryArb,
        })
      : null;

  const maxLabel =
    param.maxRaw !== undefined
      ? formatParameterValue(param.maxRaw, {
          scaleMode: param.scaleMode,
          unit: param.unit,
          spec,
          schema,
          isArbToggle: binaryArb,
        })
      : null;

  return (
    <div
      className={`flex flex-col gap-2.5 p-4 rounded-tile transition-colors duration-state-change ${
        isModified
          ? 'bg-coral-soft/55 border border-coral-mid/70'
          : 'liquid-glass-nested'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-label text-label-lg text-on-surface">
              {param.label}
            </span>
            {!param.isKnownParameter && (
              <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-muted font-mono text-[11px]">
                Parâmetro bruto
              </span>
            )}
            {!param.hasKnownLimits && (
              <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-muted font-label text-[11px]">
                Limites não informados
              </span>
            )}
          </div>
          {param.physicalDetail && (
            <span className="text-label-sm text-on-surface-muted font-mono">
              {param.physicalDetail}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isModified && originalFormattedValue && (
            <span className="font-mono text-[11px] text-on-surface-muted line-through tabular-nums">
              {originalFormattedValue}
            </span>
          )}
          <span
            className={`font-mono text-mono-md tabular-nums px-3.5 py-1 rounded-full ${
              isModified
                ? 'bg-coral-soft text-on-coral-soft'
                : 'bg-surface-subtle text-on-surface'
            }`}
          >
            {param.formattedValue}
          </span>
        </div>
      </div>

      {/* Controle principal: Toggle (ARB binária), Select (Composto/Relação final) ou Slider + Campo Numérico */}
      {binaryArb && spec ? (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-body-sm text-on-surface-muted">
            {param.rawValue === 0
              ? 'Desligada (0 N/m)'
              : `Ligada (${spec.maxRaw.toLocaleString('pt-BR')} N/m)`}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={param.rawValue > 0}
            aria-label={param.label}
            onClick={() => onChange(param.rawValue > 0 ? 0 : spec.maxRaw)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-state-change ${
              param.rawValue > 0 ? 'bg-coral' : 'bg-outline-strong'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-state-change ${
                param.rawValue > 0 ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      ) : hasOptions && param.options ? (
        <div className="flex items-center gap-3">
          <input
            type="range"
            aria-label={param.label}
            min={param.minRaw ?? 0}
            max={param.maxRaw ?? param.options.length - 1}
            step={1}
            value={param.rawValue}
            onChange={(e) => onChange(Number(e.target.value))}
            className="ac-slider flex-1"
          />
          <select
            aria-label={`Selecionar ${param.label}`}
            value={param.rawValue}
            onChange={(e) => onChange(Number(e.target.value))}
            className="max-w-[200px] px-3 py-1.5 rounded-full bg-control/90 border border-outline font-mono text-label-md text-on-surface focus:outline-none focus:border-coral"
          >
            {param.options.map((opt) => (
              <option key={opt.index} value={opt.index}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          {param.hasKnownLimits &&
          param.minRaw !== undefined &&
          param.maxRaw !== undefined &&
          param.stepRaw !== undefined ? (
            <input
              type="range"
              aria-label={param.label}
              min={param.minRaw}
              max={param.maxRaw}
              step={param.stepRaw}
              value={clampToLimit(param.rawValue, spec)}
              onChange={(e) => onChange(clampToLimit(Number(e.target.value), spec))}
              className="ac-slider flex-1"
            />
          ) : (
            <div className="flex-1 text-label-sm text-on-surface-muted italic">
              Sem faixa definida em data/setup.ini — edite pelo campo numérico.
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              type="number"
              aria-label={`Valor numérico de ${param.label}`}
              value={displayNumericValue}
              min={displayMin}
              max={displayMax}
              step={displayStep}
              onChange={(e) => handleNumericInput(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-full bg-control/90 border border-outline font-mono text-label-md text-on-surface text-right tabular-nums focus:outline-none focus:border-coral"
            />
            {param.unit && (
              <span className="text-label-sm text-on-surface-muted font-mono min-w-[28px]">
                {param.unit}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Faixa real do setup.ini */}
      {minLabel && maxLabel && !binaryArb && (
        <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-muted tabular-nums">
          <span>Mín: {minLabel}</span>
          <span>Máx: {maxLabel}</span>
        </div>
      )}

      {/* Texto curto de efeito (nunca inventado para parâmetro desconhecido) */}
      {param.isKnownParameter && (param.increaseEffect || param.decreaseEffect) && (
        <div className="flex flex-col gap-1 pt-1.5 border-t border-outline/70 text-body-sm text-on-surface-muted">
          {param.increaseEffect && (
            <p>
              <span className="font-medium text-on-surface">Aumentar:</span> {param.increaseEffect}
            </p>
          )}
          {param.decreaseEffect && (
            <p>
              <span className="font-medium text-on-surface">Diminuir:</span> {param.decreaseEffect}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
