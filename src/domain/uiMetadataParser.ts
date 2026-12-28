import type { CarSpecs, CarSummary, TrackLayout, TrackSummary } from './types';

/**
 * Mods do Assetto Corsa frequentemente trazem ui_car.json e ui_track.json com
 * BOM UTF-8, quebras de linha literais dentro de strings JSON ou vírgulas sobrando.
 */
export function parseLenientJson(raw: string): Record<string, unknown> | null {
  if (!raw || !raw.trim()) return null;

  const withoutBom = raw.replace(/^\uFEFF/, '').trim();
  try {
    const parsed = JSON.parse(withoutBom);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    // Segue para sanitização tolerante
  }

  // Sanitiza caracteres de controle literais dentro de strings JSON
  let inString = false;
  let escaped = false;
  let sanitized = '';

  for (let i = 0; i < withoutBom.length; i += 1) {
    const ch = withoutBom[i];
    const code = withoutBom.charCodeAt(i);

    if (inString) {
      if (escaped) {
        sanitized += ch;
        escaped = false;
      } else if (ch === '\\') {
        sanitized += ch;
        escaped = true;
      } else if (ch === '"') {
        sanitized += ch;
        inString = false;
      } else if (code === 0x0a) {
        sanitized += '\\n';
      } else if (code === 0x0d) {
        sanitized += '\\r';
      } else if (code === 0x09) {
        sanitized += '\\t';
      } else if (code < 0x20) {
        sanitized += ' ';
      } else {
        sanitized += ch;
      }
    } else {
      if (ch === '"') {
        inString = true;
      }
      sanitized += ch;
    }
  }

  // Remove trailing commas antes de } ou ]
  const withoutTrailingCommas = sanitized.replace(/,\s*([}\]])/g, '$1');

  try {
    const parsed = JSON.parse(withoutTrailingCommas);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function parseCurve(raw: unknown): Array<[number, number]> {
  if (!Array.isArray(raw)) return [];
  const result: Array<[number, number]> = [];
  for (const point of raw) {
    if (!Array.isArray(point) || point.length < 2) continue;
    const x = Number(point[0]);
    const y = Number(point[1]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      result.push([x, y]);
    }
  }
  return result;
}

export function parseUiCarJson(input: {
  id: string;
  rawJson: string | null;
  hasOpenData: boolean;
  hasDataAcd: boolean;
}): CarSummary {
  const data = input.rawJson ? parseLenientJson(input.rawJson) : null;
  const specsRaw =
    data?.specs && typeof data.specs === 'object' ? (data.specs as Record<string, unknown>) : {};

  const specs: CarSpecs = {
    bhp: typeof specsRaw.bhp === 'string' ? specsRaw.bhp : undefined,
    torque: typeof specsRaw.torque === 'string' ? specsRaw.torque : undefined,
    weight: typeof specsRaw.weight === 'string' ? specsRaw.weight : undefined,
    topspeed: typeof specsRaw.topspeed === 'string' ? specsRaw.topspeed : undefined,
    acceleration: typeof specsRaw.acceleration === 'string' ? specsRaw.acceleration : undefined,
    pwratio: typeof specsRaw.pwratio === 'string' ? specsRaw.pwratio : undefined,
  };

  const tags = Array.isArray(data?.tags)
    ? data.tags.filter((t): t is string => typeof t === 'string')
    : [];

  const yearVal = typeof data?.year === 'number' ? data.year : Number(data?.year);

  return {
    id: input.id,
    name: typeof data?.name === 'string' && data.name.trim() ? data.name.trim() : input.id,
    brand: typeof data?.brand === 'string' && data.brand.trim() ? data.brand.trim() : 'Mod',
    carClass: typeof data?.class === 'string' && data.class.trim() ? data.class.trim() : 'street',
    tags,
    specs,
    powerCurve: parseCurve(data?.powerCurve),
    torqueCurve: parseCurve(data?.torqueCurve),
    hasOpenData: input.hasOpenData,
    hasDataAcd: input.hasDataAcd,
    year: Number.isFinite(yearVal) && yearVal > 1900 ? yearVal : undefined,
  };
}

export function parseUiTrackJson(input: {
  id: string;
  rawJson: string | null;
  layouts?: Array<{ id: string; rawJson: string | null }>;
}): TrackSummary {
  const data = input.rawJson ? parseLenientJson(input.rawJson) : null;

  const parsedLayouts: TrackLayout[] = (input.layouts ?? []).map((layout) => {
    const layoutData = layout.rawJson ? parseLenientJson(layout.rawJson) : null;
    return {
      id: layout.id,
      name:
        typeof layoutData?.name === 'string' && layoutData.name.trim()
          ? layoutData.name.trim()
          : layout.id,
      length: typeof layoutData?.length === 'string' ? layoutData.length : undefined,
      pitboxes:
        layoutData?.pitboxes !== undefined && layoutData?.pitboxes !== null
          ? String(layoutData.pitboxes)
          : undefined,
    };
  });

  const fallbackName =
    parsedLayouts.length > 0 ? parsedLayouts[0].name : input.id;

  return {
    id: input.id,
    name:
      typeof data?.name === 'string' && data.name.trim()
        ? data.name.trim()
        : fallbackName,
    country: typeof data?.country === 'string' ? data.country : undefined,
    city: typeof data?.city === 'string' ? data.city : undefined,
    length: typeof data?.length === 'string' ? data.length : parsedLayouts[0]?.length,
    layouts: parsedLayouts,
  };
}
