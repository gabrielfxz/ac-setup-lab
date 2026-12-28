import {
  GROUP_ORDER,
  formatParameterDelta,
  formatParameterValue,
  getGroupMeta,
  getParameterEffect,
  inferGroupFromRawTab,
  isBinaryArb,
} from './effectCatalog';
import type {
  CarSetupSchema,
  CombinedEffectAxis,
  CombinedEffectSummary,
  ParsedSetupFile,
  SetupComparisonResult,
  SetupDiffItem,
  SetupGroupId,
} from './types';

interface SymmetricPairMeta {
  leftKey: string;
  rightKey: string;
  combinedLabel: string;
}

const SYMMETRIC_PAIRS: SymmetricPairMeta[] = [
  { leftKey: 'PRESSURE_LF', rightKey: 'PRESSURE_RF', combinedLabel: 'Pressão dianteira (LF/RF)' },
  { leftKey: 'PRESSURE_LR', rightKey: 'PRESSURE_RR', combinedLabel: 'Pressão traseira (LR/RR)' },
  { leftKey: 'CAMBER_LF', rightKey: 'CAMBER_RF', combinedLabel: 'Camber dianteiro (LF/RF)' },
  { leftKey: 'CAMBER_LR', rightKey: 'CAMBER_RR', combinedLabel: 'Camber traseiro (LR/RR)' },
  { leftKey: 'TOE_OUT_LF', rightKey: 'TOE_OUT_RF', combinedLabel: 'Toe dianteiro (LF/RF)' },
  { leftKey: 'TOE_OUT_LR', rightKey: 'TOE_OUT_RR', combinedLabel: 'Toe traseiro (LR/RR)' },
  { leftKey: 'SPRING_RATE_LF', rightKey: 'SPRING_RATE_RF', combinedLabel: 'Mola dianteira (LF/RF)' },
  { leftKey: 'SPRING_RATE_LR', rightKey: 'SPRING_RATE_RR', combinedLabel: 'Mola traseira (LR/RR)' },
  { leftKey: 'ROD_LENGTH_LF', rightKey: 'ROD_LENGTH_RF', combinedLabel: 'Altura dianteira (LF/RF)' },
  { leftKey: 'ROD_LENGTH_LR', rightKey: 'ROD_LENGTH_RR', combinedLabel: 'Altura traseira (LR/RR)' },
  { leftKey: 'DAMP_BUMP_LF', rightKey: 'DAMP_BUMP_RF', combinedLabel: 'Compressão dianteira — Bump (LF/RF)' },
  { leftKey: 'DAMP_BUMP_LR', rightKey: 'DAMP_BUMP_RR', combinedLabel: 'Compressão traseira — Bump (LR/RR)' },
  { leftKey: 'DAMP_FAST_BUMP_LF', rightKey: 'DAMP_FAST_BUMP_RF', combinedLabel: 'Compressão rápida dianteira (LF/RF)' },
  { leftKey: 'DAMP_FAST_BUMP_LR', rightKey: 'DAMP_FAST_BUMP_RR', combinedLabel: 'Compressão rápida traseira (LR/RR)' },
  { leftKey: 'DAMP_REBOUND_LF', rightKey: 'DAMP_REBOUND_RF', combinedLabel: 'Retorno dianteiro — Rebound (LF/RF)' },
  { leftKey: 'DAMP_REBOUND_LR', rightKey: 'DAMP_REBOUND_RR', combinedLabel: 'Retorno traseiro — Rebound (LR/RR)' },
  { leftKey: 'DAMP_FAST_REBOUND_LF', rightKey: 'DAMP_FAST_REBOUND_RF', combinedLabel: 'Retorno rápido dianteiro (LF/RF)' },
  { leftKey: 'DAMP_FAST_REBOUND_LR', rightKey: 'DAMP_FAST_REBOUND_RR', combinedLabel: 'Retorno rápido traseiro (LR/RR)' },
];

const LEFT_TO_PAIR = new Map(SYMMETRIC_PAIRS.map((p) => [p.leftKey, p]));

/**
 * Compara dois setups do mesmo carro e retorna apenas as diferenças reais,
 * agrupadas por sistema do carro, com explicação por parâmetro e resumo combinado por regras.
 */
export function compareSetups(
  setupA: ParsedSetupFile,
  setupB: ParsedSetupFile,
  schema: CarSetupSchema,
): SetupComparisonResult {
  const allKeys = Array.from(
    new Set([...Object.keys(setupA.parameters), ...Object.keys(setupB.parameters)]),
  ).sort();

  const rawDiffs = new Map<string, { a: number; b: number }>();
  let identicalCount = 0;

  for (const key of allKeys) {
    const valA = setupA.parameters[key];
    const valB = setupB.parameters[key];
    if (valA === undefined || valB === undefined) {
      if (valA !== valB) {
        rawDiffs.set(key, { a: valA ?? 0, b: valB ?? 0 });
      }
      continue;
    }
    if (valA === valB) {
      identicalCount += 1;
    } else {
      rawDiffs.set(key, { a: valA, b: valB });
    }
  }

  const consumed = new Set<string>();
  const differences: SetupDiffItem[] = [];

  for (const key of allKeys) {
    if (consumed.has(key)) continue;
    const diff = rawDiffs.get(key);
    if (!diff) continue;

    const upperKey = key.toUpperCase();
    const pair = LEFT_TO_PAIR.get(upperKey);
    const rightDiff = pair ? rawDiffs.get(pair.rightKey) : undefined;

    if (pair && rightDiff && rightDiff.a === diff.a && rightDiff.b === diff.b) {
      consumed.add(pair.leftKey);
      consumed.add(pair.rightKey);
      differences.push(
        buildDiffItem([pair.leftKey, pair.rightKey], pair.combinedLabel, diff.a, diff.b, schema),
      );
    } else {
      consumed.add(key);
      const effect = getParameterEffect(upperKey);
      const label = effect ? effect.label : upperKey;
      differences.push(buildDiffItem([upperKey], label, diff.a, diff.b, schema));
    }
  }

  const groupedMap = new Map<SetupGroupId, SetupDiffItem[]>();
  for (const item of differences) {
    const list = groupedMap.get(item.group) ?? [];
    list.push(item);
    groupedMap.set(item.group, list);
  }

  const grouped = GROUP_ORDER.filter((groupId) => (groupedMap.get(groupId)?.length ?? 0) > 0).map(
    (groupId) => ({
      group: groupId,
      groupLabel: getGroupMeta(groupId).label,
      items: groupedMap.get(groupId) ?? [],
    }),
  );

  const combinedSummary = buildCombinedEffectSummary(differences, schema);

  return {
    differences,
    grouped,
    identicalCount,
    totalComparedCount: allKeys.length,
    combinedSummary,
  };
}

function buildDiffItem(
  keys: string[],
  label: string,
  valA: number,
  valB: number,
  schema: CarSetupSchema,
): SetupDiffItem {
  const primaryKey = keys[0];
  const effect = getParameterEffect(primaryKey);
  const spec = schema.parameters[primaryKey];
  const isKnownParameter = Boolean(effect);

  const scaleMode = spec?.scaleMode ?? effect?.scaleMode ?? 'direct';
  const unit = effect?.unit ?? (scaleMode === 'clicks' ? 'cliques' : '');
  const decimals = effect?.decimals ?? 0;
  const group: SetupGroupId = effect?.group ?? inferGroupFromRawTab(spec?.rawTab);
  const isArbToggle = isBinaryArb(primaryKey, spec);

  const formattedA = formatParameterValue(valA, {
    scaleMode,
    unit,
    decimals,
    spec,
    schema,
    isArbToggle,
  });

  const formattedB = formatParameterValue(valB, {
    scaleMode,
    unit,
    decimals,
    spec,
    schema,
    isArbToggle,
  });

  const deltaFormatted = formatParameterDelta(valA, valB, {
    scaleMode,
    unit,
    decimals,
    spec,
    schema,
    isArbToggle,
  });

  const direction: 'increase' | 'decrease' = valB > valA ? 'increase' : 'decrease';

  let effectExplanation: string | undefined;
  if (isKnownParameter && effect) {
    effectExplanation = direction === 'increase' ? effect.increaseEffect : effect.decreaseEffect;
  }

  return {
    id: keys.join('+'),
    keys,
    label,
    group,
    valueARaw: valA,
    valueBRaw: valB,
    formattedA,
    formattedB,
    deltaFormatted,
    direction,
    isKnownParameter,
    effectExplanation,
    interactionNote: effect?.interactionNote,
  };
}

function buildCombinedEffectSummary(
  differences: SetupDiffItem[],
  schema: CarSetupSchema,
): CombinedEffectSummary {
  if (differences.length === 0) {
    return {
      headline: 'Os dois setups estão idênticos.',
      bullets: ['Nenhuma diferença de parâmetro encontrada entre o Setup A e o Setup B.'],
      notes: [],
      axes: [
        { label: 'Autoridade da frente', score: 50, deltaLabel: 'Sem alteração', tone: 'muted' },
        { label: 'Soltura da traseira', score: 50, deltaLabel: 'Sem alteração', tone: 'muted' },
        { label: 'Controle em transição', score: 50, deltaLabel: 'Sem alteração', tone: 'muted' },
      ],
    };
  }

  const tagCounts: Record<string, number> = {};
  const notes: string[] = [];

  for (const diff of differences) {
    const primaryKey = diff.keys[0];
    const effect = getParameterEffect(primaryKey);
    if (!effect) continue;

    const tags =
      diff.direction === 'increase'
        ? (effect.impact?.increaseTags ?? [])
        : (effect.impact?.decreaseTags ?? []);

    for (const tag of tags) {
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    }

    // Regra especial para composto de pneus com largura diferente (ex.: 235/265 -> 245/265)
    if (primaryKey === 'TYRES') {
      const compA = schema.tyreCompounds.find((c) => c.index === diff.valueARaw);
      const compB = schema.tyreCompounds.find((c) => c.index === diff.valueBRaw);
      if (compA && compB) {
        notes.push(`Troca de composto: ${compA.name} → ${compB.name}.`);
      }
    }
  }

  const frontScore =
    (tagCounts.front_grip_up ?? 0) * 14 +
    (tagCounts.front_authority_up ?? 0) * 16 +
    (tagCounts.front_sharper ?? 0) * 6 -
    (tagCounts.front_grip_down ?? 0) * 14;

  const rearLooseScore =
    (tagCounts.rear_loose ?? 0) * 16 +
    (tagCounts.entry_rotation_up ?? 0) * 14 +
    (tagCounts.transition_faster ?? 0) * 10 -
    (tagCounts.rear_grip_up ?? 0) * 12;

  const stabilityScore =
    (tagCounts.rear_stability_up ?? 0) * 15 +
    (tagCounts.forward_bite_up ?? 0) * 12 +
    (tagCounts.diff_progressive ?? 0) * 10 +
    (tagCounts.lfb_control_up ?? 0) * 10;

  const bullets: string[] = [];

  if (frontScore >= 16) {
    bullets.push('Frente com mais autoridade e aderência mecânica em ângulo alto.');
  } else if (frontScore <= -14) {
    bullets.push('Frente mais rígida e contida, com menor aderência mecânica na entrada.');
  }

  if (rearLooseScore >= 14 && stabilityScore >= 14) {
    bullets.push(
      'Traseira solta com mais facilidade na entrada, mas assenta controlada em ângulo graças ao retorno/estabilidade traseira.',
    );
  } else if (rearLooseScore >= 14) {
    bullets.push('Traseira mais solta e rápida para iniciar o drift e fazer transições.');
  } else if (rearLooseScore <= -12) {
    bullets.push('Traseira com mais aderência e tração (forward bite) sob aceleração.');
  }

  if ((tagCounts.forward_bite_up ?? 0) > 0 && rearLooseScore >= 10) {
    bullets.push('Mais forward bite na traseira para empurrar o carro para frente mesmo deslizando.');
  }

  if ((tagCounts.diff_progressive ?? 0) > 0) {
    bullets.push('Diferencial menos travado: entrega mais progressiva e entrada mais livre ao tirar o pé.');
  } else if ((tagCounts.diff_aggressive ?? 0) > 0) {
    bullets.push('Diferencial mais bloqueado: tração mais direta com as duas rodas girando juntas.');
  }

  if ((tagCounts.gearing_shorter ?? 0) > 0) {
    bullets.push('Relação final mais curta: mais torque na roda para manter o motor na faixa cheia.');
  } else if ((tagCounts.gearing_longer ?? 0) > 0) {
    bullets.push('Relação final mais longa: marchas esticadas para pistas mais rápidas.');
  }

  if ((tagCounts.lfb_control_up ?? 0) > 0) {
    bullets.push('Freio calibrado para melhor modulação de left-foot brake sem travar o eixo traseiro.');
  }

  if (bullets.length === 0) {
    bullets.push(
      `${differences.length} ${differences.length === 1 ? 'parâmetro alterado' : 'parâmetros alterados'} entre Setup A e Setup B.`,
    );
  }

  const headline = buildHeadline(frontScore, rearLooseScore, stabilityScore, differences.length);

  const axes: CombinedEffectAxis[] = [
    {
      label: 'Autoridade da frente',
      score: clampScore(50 + frontScore),
      deltaLabel: describeAxisDelta(frontScore, 'Mais apoio', 'Mais contida'),
      tone: frontScore >= 10 ? 'coral' : 'ink',
    },
    {
      label: 'Soltura e rotação traseira',
      score: clampScore(50 + rearLooseScore),
      deltaLabel: describeAxisDelta(rearLooseScore, 'Mais solta', 'Mais grip'),
      tone: rearLooseScore >= 10 ? 'coral' : 'ink',
    },
    {
      label: 'Estabilidade e controle',
      score: clampScore(50 + stabilityScore),
      deltaLabel: describeAxisDelta(stabilityScore, 'Mais assentada', 'Mais arisca'),
      tone: stabilityScore >= 10 ? 'coral' : 'ink',
    },
  ];

  return {
    headline,
    bullets,
    notes,
    axes,
  };
}

function buildHeadline(
  frontScore: number,
  rearLooseScore: number,
  stabilityScore: number,
  diffCount: number,
): string {
  if (frontScore >= 16 && rearLooseScore >= 14 && stabilityScore >= 14) {
    return 'Frente com mais autoridade, traseira gira mais fácil e assenta controlada em ângulo.';
  }
  if (frontScore >= 16 && rearLooseScore >= 14) {
    return 'Mais apoio na dianteira e traseira mais solta para transições rápidas.';
  }
  if (rearLooseScore >= 14 && stabilityScore >= 14) {
    return 'Iniciação mais fácil com traseira mais estável durante a transição.';
  }
  if (rearLooseScore >= 14) {
    return 'Traseira mais solta, menos aderência traseira e transições mais rápidas.';
  }
  if (frontScore >= 16) {
    return 'Dianteira mais firme no chão e com melhor resposta em ângulo alto.';
  }
  if (stabilityScore >= 16) {
    return 'Carro mais previsível, estável e fácil de modular no acelerador e freio.';
  }
  return `Setup B altera ${diffCount} ${diffCount === 1 ? 'ajuste' : 'ajustes'} em relação ao Setup A.`;
}

function clampScore(value: number): number {
  return Math.max(12, Math.min(96, Math.round(value)));
}

function describeAxisDelta(score: number, positiveText: string, negativeText: string): string {
  if (score >= 18) return `${positiveText} (forte)`;
  if (score >= 8) return positiveText;
  if (score <= -18) return `${negativeText} (forte)`;
  if (score <= -8) return negativeText;
  return 'Neutro';
}
