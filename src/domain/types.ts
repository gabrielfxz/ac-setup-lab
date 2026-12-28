export type SetupGroupId =
  | 'pneus'
  | 'alinhamento'
  | 'suspensao'
  | 'amortecedores'
  | 'diferencial'
  | 'freios'
  | 'relacao'
  | 'motor_turbo'
  | 'outros';

export interface AppPaths {
  gamePath: string;
  setupsPath: string;
  telemetryPath: string;
}

export interface PathValidation {
  gameExists: boolean;
  carsDirExists: boolean;
  tracksDirExists: boolean;
  setupsExists: boolean;
  telemetryExists: boolean;
}

export interface CarSpecs {
  bhp?: string;
  torque?: string;
  weight?: string;
  topspeed?: string;
  acceleration?: string;
  pwratio?: string;
}

export interface CarSummary {
  id: string;
  name: string;
  brand: string;
  carClass: string;
  tags: string[];
  specs: CarSpecs;
  powerCurve: Array<[number, number]>;
  torqueCurve: Array<[number, number]>;
  hasOpenData: boolean;
  hasDataAcd: boolean;
  year?: number;
}

export interface TrackLayout {
  id: string;
  name: string;
  length?: string;
  pitboxes?: string;
}

export interface TrackSummary {
  id: string;
  name: string;
  country?: string;
  city?: string;
  length?: string;
  layouts: TrackLayout[];
}

export interface SetupFileEntry {
  id: string;
  name: string;
  fileName: string;
  folder: string; // 'generic' ou id da pista
  fullPath: string;
  modifiedAtMs: number;
  isGeneric: boolean;
}

export interface ParsedSetupFile {
  carModel: string | null;
  author: string | null;
  description: string | null;
  extPatchVersion: string | null;
  parameters: Record<string, number>;
  /** Preserva ordem e seções originais não-numéricas para serialização fiel */
  rawSections: Array<{
    name: string;
    entries: Array<{ key: string; value: string }>;
  }>;
}

export type ValueScaleMode =
  | 'direct'
  | 'tenths_degree'
  | 'clicks'
  | 'ratio_index'
  | 'tyre_index'
  | 'percent_x10';

export interface RatioOption {
  index: number;
  label: string;
  numericValue: number;
}

export interface TyreCompoundOption {
  index: number;
  name: string;
  shortName: string;
}

export interface ParameterLimitSpec {
  /** Nome da seção no arquivo de setup salvo (ex.: FINAL_RATIO, CAMBER_LF, PRESSURE_LR) */
  key: string;
  /** Nome de exibição vindo do data/setup.ini quando existir */
  displayName?: string;
  /** Aba original do data/setup.ini (TYRES, ALIGNMENT, SUSPENSIONS, DAMPERS, DRIVETRAIN, GENERIC, GEARS) */
  rawTab?: string;
  /** Limite mínimo em escala do VALUE salvo no arquivo .ini */
  minRaw: number;
  /** Limite máximo em escala do VALUE salvo no arquivo .ini */
  maxRaw: number;
  /** Passo em escala do VALUE salvo no arquivo .ini */
  stepRaw: number;
  /** Valores originais do data/setup.ini (útil para converter cliques em N·s/m) */
  physicalMin?: number;
  physicalMax?: number;
  physicalStep?: number;
  showClicks?: number;
  scaleMode: ValueScaleMode;
  options?: Array<{ index: number; label: string }>;
}

export interface CarSetupSchema {
  hasOpenData: boolean;
  parameters: Record<string, ParameterLimitSpec>;
  finalRatios: RatioOption[];
  tyreCompounds: TyreCompoundOption[];
}

export interface ParameterEffectDefinition {
  label: string;
  group: SetupGroupId;
  unit: string;
  scaleMode: ValueScaleMode;
  decimals?: number;
  axle?: 'front' | 'rear' | 'center';
  side?: 'left' | 'right' | 'both';
  pairKey?: string;
  increaseEffect: string;
  decreaseEffect: string;
  interactionNote?: string;
  /** Etiquetas para impacto combinado por regras */
  impact?: {
    increaseTags: string[];
    decreaseTags: string[];
  };
}

export interface ResolvedParameter {
  key: string;
  label: string;
  group: SetupGroupId;
  rawValue: number;
  formattedValue: string;
  unit: string;
  scaleMode: ValueScaleMode;
  hasKnownLimits: boolean;
  minRaw?: number;
  maxRaw?: number;
  stepRaw?: number;
  physicalDetail?: string;
  options?: Array<{ index: number; label: string }>;
  isKnownParameter: boolean;
  increaseEffect?: string;
  decreaseEffect?: string;
  interactionNote?: string;
  axle?: 'front' | 'rear' | 'center';
  side?: 'left' | 'right' | 'both';
  pairKey?: string;
}

export interface SetupDiffItem {
  id: string;
  keys: string[];
  label: string;
  group: SetupGroupId;
  valueARaw: number;
  valueBRaw: number;
  formattedA: string;
  formattedB: string;
  deltaFormatted: string;
  direction: 'increase' | 'decrease';
  isKnownParameter: boolean;
  effectExplanation?: string;
  interactionNote?: string;
}

export interface CombinedEffectAxis {
  label: string;
  score: number; // 0..100 para barra visual
  deltaLabel: string; // ex: "+2 sinais", "Mais solta"
  tone: 'coral' | 'ink' | 'muted';
}

export interface CombinedEffectSummary {
  headline: string;
  bullets: string[];
  notes: string[];
  axes: CombinedEffectAxis[];
}

export interface SetupComparisonResult {
  differences: SetupDiffItem[];
  grouped: Array<{
    group: SetupGroupId;
    groupLabel: string;
    items: SetupDiffItem[];
  }>;
  identicalCount: number;
  totalComparedCount: number;
  combinedSummary: CombinedEffectSummary;
}

export interface SaveSetupRequest {
  setupsPath: string;
  carId: string;
  targetFolder: string; // 'generic' ou id da pista
  fileName: string;
  content: string;
  overwrite: boolean;
}

export interface SaveSetupResponse {
  status: 'saved' | 'already_exists';
  fullPath: string;
  backupPath?: string;
}
