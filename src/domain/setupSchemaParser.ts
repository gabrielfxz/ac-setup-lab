import type {
  CarSetupSchema,
  ParameterLimitSpec,
  RatioOption,
  TyreCompoundOption,
  ValueScaleMode,
} from './types';

const IGNORED_SETUP_SECTIONS = new Set(['DISPLAY_METHOD', 'GEARS']);

function stripInlineComment(value: string): string {
  const semiIdx = value.indexOf(';');
  const slashIdx = value.indexOf('//');
  let cut = value.length;
  if (semiIdx !== -1 && semiIdx < cut) cut = semiIdx;
  if (slashIdx !== -1 && slashIdx < cut) cut = slashIdx;
  return value.slice(0, cut).trim();
}

/**
 * Faz o parse de data/final.rto (linhas no formato "3.30|3.30" ou "10/39|3.90").
 */
export function parseRatiosFile(content: string | null | undefined): RatioOption[] {
  if (!content) return [];
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);
  const ratios: RatioOption[] = [];

  for (const rawLine of lines) {
    const cleaned = stripInlineComment(rawLine).trim();
    if (!cleaned) continue;
    const parts = cleaned.split('|');
    if (parts.length < 2) continue;
    const label = parts[0].trim();
    const numericValue = Number(parts[1].trim());
    if (!label || !Number.isFinite(numericValue)) continue;
    ratios.push({
      index: ratios.length,
      label,
      numericValue,
    });
  }

  return ratios;
}

/**
 * Faz o parse dos compostos em data/tyres.ini (seções [FRONT], [FRONT_1], [FRONT_2]...).
 */
export function parseTyreCompounds(content: string | null | undefined): TyreCompoundOption[] {
  if (!content) return [];
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);

  const compounds: Map<number, { name?: string; shortName?: string }> = new Map();
  let currentIndex: number | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith(';') || trimmed.startsWith('//')) continue;

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      const secName = sectionMatch[1].trim().toUpperCase();
      if (secName === 'FRONT') {
        currentIndex = 0;
        if (!compounds.has(0)) compounds.set(0, {});
      } else {
        const indexed = secName.match(/^FRONT_(\d+)$/);
        if (indexed) {
          currentIndex = Number(indexed[1]);
          if (!compounds.has(currentIndex)) compounds.set(currentIndex, {});
        } else {
          currentIndex = null;
        }
      }
      continue;
    }

    if (currentIndex === null) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim().toUpperCase();
    const value = stripInlineComment(trimmed.slice(eqIndex + 1));
    const entry = compounds.get(currentIndex);
    if (!entry) continue;

    if (key === 'NAME') entry.name = value;
    if (key === 'SHORT_NAME') entry.shortName = value;
  }

  return Array.from(compounds.entries())
    .sort((a, b) => a[0] - b[0])
    .filter(([, data]) => Boolean(data.name || data.shortName))
    .map(([index, data]) => ({
      index,
      name: data.name ?? data.shortName ?? `Composto ${index}`,
      shortName: data.shortName ?? data.name ?? `C${index}`,
    }));
}

/**
 * Faz o parse de data/setup.ini do carro para obter limites reais, passos e escala.
 * Regras reais do Assetto Corsa:
 * - CAMBER_*: MIN/MAX no data/setup.ini estão em graus, mas o .ini salvo usa décimos de grau (min*10 .. max*10).
 * - DAMP_* com SHOW_CLICKS >= 1: MIN/MAX/STEP estão em N·s/m, mas o .ini salvo usa cliques (0 .. (MAX-MIN)/STEP, passo 1).
 * - [FINAL_GEAR_RATIO] com RATIOS=final.rto mapeia para [FINAL_RATIO] no setup salvo (índice 0..N-1).
 */
export function parseCarSetupSchema(input: {
  setupIniContent: string | null | undefined;
  finalRtoContent?: string | null;
  tyresIniContent?: string | null;
}): CarSetupSchema {
  const finalRatios = parseRatiosFile(input.finalRtoContent);
  const tyreCompounds = parseTyreCompounds(input.tyresIniContent);

  if (!input.setupIniContent) {
    return {
      hasOpenData: false,
      parameters: {},
      finalRatios,
      tyreCompounds,
    };
  }

  const lines = input.setupIniContent.replace(/^\uFEFF/, '').split(/\r?\n/);
  const rawSections: Record<string, Record<string, string>> = {};
  let currentSection: string | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith(';') || trimmed.startsWith('//') || trimmed.startsWith('#')) {
      continue;
    }

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim().toUpperCase();
      if (!rawSections[currentSection]) {
        rawSections[currentSection] = {};
      }
      continue;
    }

    if (!currentSection) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim().toUpperCase();
    const value = stripInlineComment(trimmed.slice(eqIndex + 1));
    rawSections[currentSection][key] = value;
  }

  const parameters: Record<string, ParameterLimitSpec> = {};

  for (const [sectionKey, fields] of Object.entries(rawSections)) {
    if (IGNORED_SETUP_SECTIONS.has(sectionKey)) continue;

    // Relação final: [FINAL_GEAR_RATIO] no data/setup.ini -> [FINAL_RATIO] no setup salvo
    if (sectionKey === 'FINAL_GEAR_RATIO') {
      if (finalRatios.length > 0) {
        parameters['FINAL_RATIO'] = {
          key: 'FINAL_RATIO',
          displayName: fields.NAME || 'Final Gear Ratio',
          rawTab: fields.TAB || 'GEARS',
          minRaw: 0,
          maxRaw: finalRatios.length - 1,
          stepRaw: 1,
          scaleMode: 'ratio_index',
          options: finalRatios.map((r) => ({ index: r.index, label: r.label })),
        };
      }
      continue;
    }

    const minNum = fields.MIN !== undefined ? Number(fields.MIN) : NaN;
    const maxNum = fields.MAX !== undefined ? Number(fields.MAX) : NaN;
    const stepNum = fields.STEP !== undefined ? Number(fields.STEP) : 1;
    const showClicks = fields.SHOW_CLICKS !== undefined ? Number(fields.SHOW_CLICKS) : 0;

    if (!Number.isFinite(minNum) || !Number.isFinite(maxNum)) {
      continue;
    }

    const safeStep = Number.isFinite(stepNum) && stepNum > 0 ? stepNum : 1;

    if (sectionKey.startsWith('CAMBER_')) {
      // No setup salvo do AC, CAMBER é salvo em décimos de grau (ex.: -75 = -7,5°)
      parameters[sectionKey] = {
        key: sectionKey,
        displayName: fields.NAME,
        rawTab: fields.TAB,
        minRaw: Math.round(minNum * 10),
        maxRaw: Math.round(maxNum * 10),
        stepRaw: safeStep,
        physicalMin: minNum,
        physicalMax: maxNum,
        physicalStep: safeStep / 10,
        showClicks,
        scaleMode: 'tenths_degree',
      };
      continue;
    }

    const isClickDamper =
      sectionKey.startsWith('DAMP_') &&
      showClicks >= 1 &&
      safeStep >= 50 &&
      maxNum > minNum;

    if (isClickDamper) {
      const maxClicks = Math.max(0, Math.round((maxNum - minNum) / safeStep));
      parameters[sectionKey] = {
        key: sectionKey,
        displayName: fields.NAME,
        rawTab: fields.TAB,
        minRaw: 0,
        maxRaw: maxClicks,
        stepRaw: 1,
        physicalMin: minNum,
        physicalMax: maxNum,
        physicalStep: safeStep,
        showClicks,
        scaleMode: 'clicks',
      };
      continue;
    }

    const scaleMode: ValueScaleMode = 'direct';
    parameters[sectionKey] = {
      key: sectionKey,
      displayName: fields.NAME,
      rawTab: fields.TAB,
      minRaw: minNum,
      maxRaw: maxNum,
      stepRaw: safeStep,
      showClicks,
      scaleMode,
    };
  }

  // Adiciona compostos de pneu se vierem do data/tyres.ini
  if (tyreCompounds.length > 0 && !parameters['TYRES']) {
    parameters['TYRES'] = {
      key: 'TYRES',
      displayName: 'Tyres',
      rawTab: 'TYRES',
      minRaw: 0,
      maxRaw: tyreCompounds.length - 1,
      stepRaw: 1,
      scaleMode: 'tyre_index',
      options: tyreCompounds.map((c) => ({ index: c.index, label: c.name })),
    };
  }

  return {
    hasOpenData: true,
    parameters,
    finalRatios,
    tyreCompounds,
  };
}
