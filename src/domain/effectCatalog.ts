import efeitosRaw from '../data/efeitos.json';
import type {
  CarSetupSchema,
  ParameterEffectDefinition,
  ParameterLimitSpec,
  ResolvedParameter,
  SetupGroupId,
  ValueScaleMode,
} from './types';

interface EfeitosFile {
  groups: Record<SetupGroupId, { label: string; description: string }>;
  parameters: Record<string, ParameterEffectDefinition>;
}

const efeitosData = efeitosRaw as EfeitosFile;

export const GROUP_ORDER: SetupGroupId[] = [
  'pneus',
  'alinhamento',
  'suspensao',
  'amortecedores',
  'diferencial',
  'freios',
  'relacao',
  'motor_turbo',
  'outros',
];

export function getGroupMeta(groupId: SetupGroupId): { label: string; description: string } {
  return efeitosData.groups[groupId] ?? efeitosData.groups.outros;
}

export function getParameterEffect(key: string): ParameterEffectDefinition | undefined {
  return efeitosData.parameters[key.toUpperCase()];
}

export function inferGroupFromRawTab(rawTab?: string): SetupGroupId {
  if (!rawTab) return 'outros';
  const upper = rawTab.toUpperCase();
  if (upper.includes('TYRE')) return 'pneus';
  if (upper.includes('ALIGN')) return 'alinhamento';
  if (upper.includes('SUSP')) return 'suspensao';
  if (upper.includes('DAMP')) return 'amortecedores';
  if (upper.includes('DRIVE') || upper.includes('DIFF')) return 'diferencial';
  if (upper.includes('BRAKE')) return 'freios';
  if (upper.includes('GEAR')) return 'relacao';
  if (upper.includes('ENGINE') || upper.includes('TURBO')) return 'motor_turbo';
  return 'outros';
}

export function formatPtNumber(value: number, decimals = 0, showPlus = false): string {
  const absFixed = Math.abs(value).toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (value < 0) return `-${absFixed}`;
  if (value > 0 && showPlus) return `+${absFixed}`;
  return absFixed;
}

export function formatParameterValue(
  rawValue: number,
  options: {
    scaleMode: ValueScaleMode;
    unit: string;
    decimals?: number;
    spec?: ParameterLimitSpec;
    schema?: CarSetupSchema;
    isArbToggle?: boolean;
  },
): string {
  const { scaleMode, unit, decimals = 0, spec, schema, isArbToggle } = options;

  if (scaleMode === 'tyre_index') {
    const compound = schema?.tyreCompounds.find((c) => c.index === rawValue);
    if (compound) return compound.name;
    const opt = spec?.options?.find((o) => o.index === rawValue);
    if (opt) return opt.label;
    return `Composto #${rawValue}`;
  }

  if (scaleMode === 'ratio_index') {
    const ratio = schema?.finalRatios.find((r) => r.index === rawValue);
    if (ratio) return ratio.label.replace('.', ',');
    const opt = spec?.options?.find((o) => o.index === rawValue);
    if (opt) return opt.label.replace('.', ',');
    return `Índice #${rawValue}`;
  }

  if (isArbToggle) {
    return rawValue === 0 ? 'Desligada' : 'Ligada';
  }

  if (scaleMode === 'tenths_degree') {
    const degrees = rawValue / 10;
    return `${formatPtNumber(degrees, 1, degrees > 0)}°`;
  }

  if (scaleMode === 'clicks') {
    const suffix = Math.abs(rawValue) === 1 ? 'clique' : 'cliques';
    return `${formatPtNumber(rawValue, 0)} ${suffix}`;
  }

  if (scaleMode === 'percent_x10') {
    return `${formatPtNumber(rawValue * 10, 0)}%`;
  }

  const formatted = formatPtNumber(rawValue, decimals);
  if (!unit) return formatted;
  if (unit === '%' || unit === '°') return `${formatted}${unit}`;
  return `${formatted} ${unit}`;
}

export function formatParameterDelta(
  rawA: number,
  rawB: number,
  options: {
    scaleMode: ValueScaleMode;
    unit: string;
    decimals?: number;
    spec?: ParameterLimitSpec;
    schema?: CarSetupSchema;
    isArbToggle?: boolean;
  },
): string {
  const { scaleMode, unit, decimals = 0, schema, isArbToggle } = options;

  if (isArbToggle) {
    return rawB === 0 ? 'Off' : 'On';
  }

  if (scaleMode === 'tyre_index') {
    return rawB > rawA ? `+#${rawB - rawA}` : `-${rawA - rawB}`;
  }

  if (scaleMode === 'ratio_index') {
    const ratioA = schema?.finalRatios.find((r) => r.index === rawA);
    const ratioB = schema?.finalRatios.find((r) => r.index === rawB);
    if (ratioA && ratioB) {
      const diff = ratioB.numericValue - ratioA.numericValue;
      return formatPtNumber(diff, 2, true);
    }
    return formatPtNumber(rawB - rawA, 0, true);
  }

  if (scaleMode === 'tenths_degree') {
    const diffDeg = (rawB - rawA) / 10;
    return `${formatPtNumber(diffDeg, 1, true)}°`;
  }

  if (scaleMode === 'clicks') {
    const diff = rawB - rawA;
    const suffix = Math.abs(diff) === 1 ? 'clique' : 'cliques';
    return `${formatPtNumber(diff, 0, true)} ${suffix}`;
  }

  if (scaleMode === 'percent_x10') {
    return `${formatPtNumber((rawB - rawA) * 10, 0, true)}%`;
  }

  const diff = rawB - rawA;
  const formatted = formatPtNumber(diff, decimals, true);
  if (!unit) return formatted;
  if (unit === '%' || unit === '°') return `${formatted}${unit}`;
  return `${formatted} ${unit}`;
}

export function isBinaryArb(key: string, spec?: ParameterLimitSpec): boolean {
  if (!key.startsWith('ARB_') || !spec) return false;
  return spec.minRaw === 0 && spec.maxRaw > 0 && spec.stepRaw === spec.maxRaw;
}

export function clampToLimit(value: number, spec?: ParameterLimitSpec): number {
  if (!spec) return value;
  const clamped = Math.min(spec.maxRaw, Math.max(spec.minRaw, value));
  if (spec.stepRaw > 0) {
    const steps = Math.round((clamped - spec.minRaw) / spec.stepRaw);
    const snapped = spec.minRaw + steps * spec.stepRaw;
    return Math.min(spec.maxRaw, Math.max(spec.minRaw, snapped));
  }
  return clamped;
}

export function resolveParameter(
  key: string,
  rawValue: number,
  schema: CarSetupSchema,
): ResolvedParameter {
  const upperKey = key.toUpperCase();
  const effect = getParameterEffect(upperKey);
  const spec = schema.parameters[upperKey];
  const isKnownParameter = Boolean(effect);

  const scaleMode: ValueScaleMode =
    spec?.scaleMode ?? effect?.scaleMode ?? 'direct';
  const unit = effect?.unit ?? (scaleMode === 'clicks' ? 'cliques' : '');
  const group: SetupGroupId =
    effect?.group ?? inferGroupFromRawTab(spec?.rawTab);
  const isArbToggle = isBinaryArb(upperKey, spec);

  let physicalDetail: string | undefined;
  if (
    scaleMode === 'clicks' &&
    spec?.physicalMin !== undefined &&
    spec?.physicalStep !== undefined
  ) {
    const physicalVal = spec.physicalMin + rawValue * spec.physicalStep;
    physicalDetail = `${formatPtNumber(physicalVal, 0)} N·s/m`;
  }

  const formattedValue = formatParameterValue(rawValue, {
    scaleMode,
    unit,
    decimals: effect?.decimals ?? 0,
    spec,
    schema,
    isArbToggle,
  });

  return {
    key: upperKey,
    // Parâmetro desconhecido aparece sempre com o nome bruto, sem inventar explicação
    label: isKnownParameter && effect ? effect.label : upperKey,
    group,
    rawValue,
    formattedValue,
    unit,
    scaleMode,
    hasKnownLimits: Boolean(spec),
    minRaw: spec?.minRaw,
    maxRaw: spec?.maxRaw,
    stepRaw: spec?.stepRaw,
    physicalDetail,
    options: spec?.options,
    isKnownParameter,
    increaseEffect: effect?.increaseEffect,
    decreaseEffect: effect?.decreaseEffect,
    interactionNote: effect?.interactionNote,
    axle: effect?.axle,
    side: effect?.side,
    pairKey: effect?.pairKey,
  };
}

export function resolveAllParameters(
  setupParams: Record<string, number>,
  schema: CarSetupSchema,
): ResolvedParameter[] {
  // Inclui todos os parâmetros presentes no setup salvo.
  // Se o carro tem data/setup.ini aberto, exibe os parâmetros presentes no setup
  // com seus limites reais; parâmetros fora do setup.ini ficam marcados como limites não informados.
  const keys = Object.keys(setupParams);
  return keys.map((key) => resolveParameter(key, setupParams[key], schema));
}
