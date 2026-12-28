import { formatParameterValue, isBinaryArb } from './effectCatalog';
import type { CarSetupSchema, ParsedSetupFile } from './types';

export interface SetupQuickReadout {
  frontPressure: string;
  rearPressure: string;
  frontCamber: string;
  rearToe: string;
  frontArb: string;
  rearArb: string;
  diffPower: string;
  finalRatio: string;
  summaryLine: string;
  /** Indicador qualitativo de equilíbrio (baseado apenas nos parâmetros reais presentes) */
  rotationPercent: number;
  tractionPercent: number;
  balanceLabel: string;
}

export function buildSetupQuickReadout(
  setup: ParsedSetupFile | null,
  schema: CarSetupSchema,
): SetupQuickReadout | null {
  if (!setup) return null;
  const p = setup.parameters;

  const frontPressure =
    p.PRESSURE_LF !== undefined
      ? formatParameterValue(p.PRESSURE_LF, { scaleMode: 'direct', unit: 'psi' })
      : '—';
  const rearPressure =
    p.PRESSURE_LR !== undefined
      ? formatParameterValue(p.PRESSURE_LR, { scaleMode: 'direct', unit: 'psi' })
      : '—';
  const frontCamber =
    p.CAMBER_LF !== undefined
      ? formatParameterValue(p.CAMBER_LF, { scaleMode: 'tenths_degree', unit: '°' })
      : '—';
  const rearToe =
    p.TOE_OUT_LR !== undefined
      ? formatParameterValue(p.TOE_OUT_LR, { scaleMode: 'direct', unit: 'un.' })
      : '—';

  const frontArbSpec = schema.parameters.ARB_FRONT;
  const frontArb =
    p.ARB_FRONT !== undefined
      ? formatParameterValue(p.ARB_FRONT, {
          scaleMode: 'direct',
          unit: 'N/m',
          spec: frontArbSpec,
          isArbToggle: isBinaryArb('ARB_FRONT', frontArbSpec) || p.ARB_FRONT === 0,
        })
      : '—';

  const rearArbSpec = schema.parameters.ARB_REAR;
  const rearArb =
    p.ARB_REAR !== undefined
      ? formatParameterValue(p.ARB_REAR, {
          scaleMode: 'direct',
          unit: 'N/m',
          spec: rearArbSpec,
          isArbToggle: isBinaryArb('ARB_REAR', rearArbSpec) || p.ARB_REAR === 0,
        })
      : '—';

  const diffPower =
    p.DIFF_POWER !== undefined
      ? formatParameterValue(p.DIFF_POWER, { scaleMode: 'direct', unit: '%' })
      : '—';

  const finalRatio =
    p.FINAL_RATIO !== undefined
      ? formatParameterValue(p.FINAL_RATIO, {
          scaleMode: 'ratio_index',
          unit: '',
          schema,
        })
      : '—';

  // Heurística transparente de tendência (Rotação vs Tração) usando somente os parâmetros presentes
  let rotationBias = 50;
  if (p.PRESSURE_LR !== undefined) {
    if (p.PRESSURE_LR >= 24) rotationBias += 6;
    else if (p.PRESSURE_LR <= 18) rotationBias -= 5;
  }
  if (p.ARB_FRONT !== undefined && p.ARB_REAR !== undefined) {
    if (p.ARB_FRONT === 0 && p.ARB_REAR > 0) rotationBias += 8;
    else if (p.ARB_REAR > p.ARB_FRONT) rotationBias += 5;
    else if (p.ARB_FRONT > p.ARB_REAR * 2) rotationBias -= 4;
  }
  if (p.CAMBER_LF !== undefined && p.CAMBER_LF <= -50) {
    rotationBias += 4;
  }

  const rotationPercent = Math.max(30, Math.min(72, Math.round(rotationBias)));
  const tractionPercent = 100 - rotationPercent;

  let balanceLabel = 'Equilíbrio neutro';
  if (rotationPercent >= 56) balanceLabel = 'Tendência sobresterço controlado';
  else if (rotationPercent <= 44) balanceLabel = 'Foco em tração e estabilidade';

  const summaryParts: string[] = [];
  if (rearPressure !== '—') summaryParts.push(`${rearPressure} tras.`);
  if (frontCamber !== '—') summaryParts.push(`${frontCamber} camber`);
  if (frontArb !== '—') {
    const arbLabel =
      frontArb === 'Desligada' || frontArb === 'Ligada'
        ? frontArb.toLowerCase()
        : frontArb;
    summaryParts.push(`ARB diant. ${arbLabel}`);
  }

  return {
    frontPressure,
    rearPressure,
    frontCamber,
    rearToe,
    frontArb,
    rearArb,
    diffPower,
    finalRatio,
    summaryLine: summaryParts.join(' · ') || `${Object.keys(p).length} parâmetros`,
    rotationPercent,
    tractionPercent,
    balanceLabel,
  };
}
