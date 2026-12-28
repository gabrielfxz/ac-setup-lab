import type { ParsedSetupFile } from './types';

const METADATA_SECTIONS = new Set(['CAR', 'ABOUT', '__EXT_PATCH', 'METADATA']);

/**
 * Faz o parse de um arquivo de setup salvo do Assetto Corsa (.ini).
 * Preserva seções de metadados ([CAR], [ABOUT], [__EXT_PATCH]) e todos os parâmetros numéricos [PARAM] VALUE=...
 */
export function parseSetupIni(content: string): ParsedSetupFile {
  const cleaned = content.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/);

  const rawSections: ParsedSetupFile['rawSections'] = [];
  const parameters: Record<string, number> = {};

  let carModel: string | null = null;
  let author: string | null = null;
  let description: string | null = null;
  let extPatchVersion: string | null = null;

  let currentSection: { name: string; entries: Array<{ key: string; value: string }> } | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith(';') || trimmed.startsWith('//') || trimmed.startsWith('#')) {
      continue;
    }

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      currentSection = { name: sectionMatch[1].trim(), entries: [] };
      rawSections.push(currentSection);
      continue;
    }

    if (!currentSection) {
      continue;
    }

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    currentSection.entries.push({ key, value });

    const sectionUpper = currentSection.name.toUpperCase();
    const keyUpper = key.toUpperCase();

    if (sectionUpper === 'CAR' && keyUpper === 'MODEL') {
      carModel = value;
    } else if (sectionUpper === 'ABOUT' && keyUpper === 'AUTHOR') {
      author = value;
    } else if (sectionUpper === 'ABOUT' && keyUpper === 'DESCRIPTION') {
      description = value;
    } else if (sectionUpper === '__EXT_PATCH' && keyUpper === 'VERSION') {
      extPatchVersion = value;
    } else if (!METADATA_SECTIONS.has(sectionUpper) && keyUpper === 'VALUE') {
      const parsedNum = Number(value);
      if (Number.isFinite(parsedNum)) {
        parameters[currentSection.name] = parsedNum;
      }
    }
  }

  return {
    carModel,
    author,
    description,
    extPatchVersion,
    parameters,
    rawSections,
  };
}

/**
 * Serializa um setup editado de volta para o formato .ini compatível com o Assetto Corsa.
 * Mantém seções originais ([ABOUT], [CAR], [__EXT_PATCH] e desconhecidas) e atualiza os VALUEs editados.
 */
export function serializeSetupIni(
  base: ParsedSetupFile,
  updatedParameters: Record<string, number>,
  options?: {
    carModel?: string;
    description?: string;
    author?: string;
  },
): string {
  const handledParams = new Set<string>();
  const outputSections: Array<{ name: string; entries: Array<{ key: string; value: string }> }> = [];

  for (const section of base.rawSections) {
    const sectionUpper = section.name.toUpperCase();

    if (sectionUpper === 'ABOUT') {
      const entries = section.entries.map((entry) => {
        const keyUpper = entry.key.toUpperCase();
        if (keyUpper === 'DESCRIPTION' && options?.description !== undefined) {
          return { key: entry.key, value: options.description };
        }
        if (keyUpper === 'AUTHOR' && options?.author !== undefined) {
          return { key: entry.key, value: options.author };
        }
        return { ...entry };
      });
      if (
        options?.description !== undefined &&
        !entries.some((e) => e.key.toUpperCase() === 'DESCRIPTION')
      ) {
        entries.push({ key: 'DESCRIPTION', value: options.description });
      }
      outputSections.push({ name: section.name, entries });
      continue;
    }

    if (sectionUpper === 'CAR') {
      const entries = section.entries.map((entry) => {
        if (entry.key.toUpperCase() === 'MODEL' && options?.carModel) {
          return { key: entry.key, value: options.carModel };
        }
        return { ...entry };
      });
      outputSections.push({ name: section.name, entries });
      continue;
    }

    if (Object.prototype.hasOwnProperty.call(updatedParameters, section.name)) {
      handledParams.add(section.name);
      const nextVal = formatIniNumber(updatedParameters[section.name]);
      const entries = section.entries.map((entry) =>
        entry.key.toUpperCase() === 'VALUE' ? { key: entry.key, value: nextVal } : { ...entry },
      );
      if (!entries.some((e) => e.key.toUpperCase() === 'VALUE')) {
        entries.push({ key: 'VALUE', value: nextVal });
      }
      outputSections.push({ name: section.name, entries });
      continue;
    }

    outputSections.push({
      name: section.name,
      entries: section.entries.map((e) => ({ ...e })),
    });
  }

  // Adiciona parâmetros novos que não existiam no arquivo base
  const extraKeys = Object.keys(updatedParameters)
    .filter((k) => !handledParams.has(k))
    .sort();
  for (const key of extraKeys) {
    outputSections.push({
      name: key,
      entries: [{ key: 'VALUE', value: formatIniNumber(updatedParameters[key]) }],
    });
  }

  // Garante seção [CAR] se não existia
  if (!outputSections.some((s) => s.name.toUpperCase() === 'CAR') && (options?.carModel || base.carModel)) {
    outputSections.push({
      name: 'CAR',
      entries: [{ key: 'MODEL', value: options?.carModel ?? base.carModel ?? '' }],
    });
  }

  // Garante seção [ABOUT] se descrição foi informada e não existia
  if (
    options?.description !== undefined &&
    !outputSections.some((s) => s.name.toUpperCase() === 'ABOUT')
  ) {
    outputSections.unshift({
      name: 'ABOUT',
      entries: [
        { key: 'AUTHOR', value: options.author ?? base.author ?? 'AC Setup Lab' },
        { key: 'DESCRIPTION', value: options.description },
      ],
    });
  }

  return (
    outputSections
      .map((sec) => {
        const body = sec.entries.map((e) => `${e.key}=${e.value}`).join('\n');
        return `[${sec.name}]\n${body}`;
      })
      .join('\n\n') + '\n'
  );
}

function formatIniNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return Number(value.toFixed(4)).toString();
}
