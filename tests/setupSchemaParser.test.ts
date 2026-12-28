import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { clampToLimit, resolveParameter } from '../src/domain/effectCatalog';
import { parseCarSetupSchema } from '../src/domain/setupSchemaParser';

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');

function readFixture(...parts: string[]): string {
  return fs.readFileSync(path.join(FIXTURES_DIR, ...parts), 'utf-8');
}

describe('parseCarSetupSchema', () => {
  it('extrai ranges reais, cliques de amortecedor, décimos de grau no camber, final.rto e compostos do VDC Onevia', () => {
    const schema = parseCarSetupSchema({
      setupIniContent: readFixture('onevia', 'data', 'setup.ini'),
      finalRtoContent: readFixture('onevia', 'data', 'final.rto'),
      tyresIniContent: readFixture('onevia', 'data', 'tyres.ini'),
    });

    expect(schema.hasOpenData).toBe(true);

    // Pressões
    expect(schema.parameters.PRESSURE_LR).toMatchObject({
      minRaw: 15,
      maxRaw: 40,
      stepRaw: 1,
      scaleMode: 'direct',
    });

    // Camber convertido para décimos de grau (MIN=-10, MAX=0 -> -100..0)
    expect(schema.parameters.CAMBER_LF).toMatchObject({
      minRaw: -100,
      maxRaw: 0,
      stepRaw: 1,
      scaleMode: 'tenths_degree',
    });
    expect(schema.parameters.CAMBER_LR).toMatchObject({
      minRaw: -10,
      maxRaw: 40,
      stepRaw: 1,
      scaleMode: 'tenths_degree',
    });

    // Amortecedores com SHOW_CLICKS=2 convertidos para cliques (600..19800 passo 600 -> 0..32)
    expect(schema.parameters.DAMP_BUMP_LF).toMatchObject({
      minRaw: 0,
      maxRaw: 32,
      stepRaw: 1,
      scaleMode: 'clicks',
      physicalMin: 600,
      physicalMax: 19800,
      physicalStep: 600,
    });

    // Relação final mapeada de FINAL_GEAR_RATIO para FINAL_RATIO usando final.rto
    expect(schema.parameters.FINAL_RATIO).toBeDefined();
    expect(schema.parameters.FINAL_RATIO.minRaw).toBe(0);
    expect(schema.parameters.FINAL_RATIO.maxRaw).toBe(schema.finalRatios.length - 1);
    expect(schema.finalRatios[12].label).toBe('3.30');
    expect(schema.finalRatios[23].label).toBe('3.84');

    // Compostos de pneus vindos do tyres.ini
    expect(schema.tyreCompounds.length).toBeGreaterThanOrEqual(4);
    expect(schema.tyreCompounds[0].name).toBe('VDC Semi Slick 235/265');
    expect(schema.tyreCompounds[1].name).toBe('VDC Semi Slick 245/265');
  });

  it('extrai limites reais do PS13 Meihan Spec incluindo ARB binária e pressão traseira 10..34 psi', () => {
    const schema = parseCarSetupSchema({
      setupIniContent: readFixture('ps13', 'data', 'setup.ini'),
      tyresIniContent: readFixture('ps13', 'data', 'tyres.ini'),
    });

    expect(schema.hasOpenData).toBe(true);
    expect(schema.parameters.PRESSURE_LR).toMatchObject({ minRaw: 10, maxRaw: 34, stepRaw: 1 });
    expect(schema.parameters.ARB_FRONT).toMatchObject({ minRaw: 0, maxRaw: 25000, stepRaw: 25000 });
    expect(schema.parameters.ARB_REAR).toMatchObject({ minRaw: 0, maxRaw: 12500, stepRaw: 12500 });
    expect(schema.parameters.CAMBER_LF).toMatchObject({ minRaw: -120, maxRaw: -40, stepRaw: 1 });
    expect(schema.parameters.DAMP_REBOUND_LR).toMatchObject({
      minRaw: 0,
      maxRaw: 16,
      stepRaw: 1,
      scaleMode: 'clicks',
    });

    // Nenhum valor pode ultrapassar o limite do setup.ini ao aplicar clamp
    expect(clampToLimit(50, schema.parameters.PRESSURE_LR)).toBe(34);
    expect(clampToLimit(5, schema.parameters.PRESSURE_LR)).toBe(10);
    expect(clampToLimit(22, schema.parameters.PRESSURE_LR)).toBe(22);
  });

  it('extrai limites reais do Chevette com amortecedores SHOW_CLICKS=1', () => {
    const schema = parseCarSetupSchema({
      setupIniContent: readFixture('chevette', 'data', 'setup.ini'),
      finalRtoContent: readFixture('chevette', 'data', 'final.rto'),
    });

    expect(schema.hasOpenData).toBe(true);
    expect(schema.parameters.DAMP_BUMP_LF).toMatchObject({
      minRaw: 0,
      maxRaw: 22,
      stepRaw: 1,
      scaleMode: 'clicks',
    });
    expect(schema.parameters.ENGINE_LIMITER).toMatchObject({
      minRaw: 90,
      maxRaw: 100,
      stepRaw: 1,
    });
  });

  it('mantém funcionamento para carro sem pasta data (somente data.acd), marcando limites como não informados', () => {
    const schema = parseCarSetupSchema({ setupIniContent: null });
    expect(schema.hasOpenData).toBe(false);

    const pressure = resolveParameter('PRESSURE_LR', 24, schema);
    expect(pressure.hasKnownLimits).toBe(false);
    expect(pressure.minRaw).toBeUndefined();
    expect(pressure.maxRaw).toBeUndefined();
    expect(pressure.formattedValue).toBe('24 psi');
    expect(pressure.isKnownParameter).toBe(true);
  });

  it('exibe parâmetro desconhecido com o nome bruto e sem explicação inventada', () => {
    const schema = parseCarSetupSchema({ setupIniContent: null });
    const unknown = resolveParameter('CUSTOM_MYSTERY_PARAM', 7, schema);

    expect(unknown.isKnownParameter).toBe(false);
    expect(unknown.label).toBe('CUSTOM_MYSTERY_PARAM');
    expect(unknown.group).toBe('outros');
    expect(unknown.increaseEffect).toBeUndefined();
    expect(unknown.decreaseEffect).toBeUndefined();
  });
});
