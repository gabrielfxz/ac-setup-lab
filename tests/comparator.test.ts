import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compareSetups } from '../src/domain/comparator';
import { parseSetupIni } from '../src/domain/iniParser';
import { parseCarSetupSchema } from '../src/domain/setupSchemaParser';

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');

function readFixture(...parts: string[]): string {
  return fs.readFileSync(path.join(FIXTURES_DIR, ...parts), 'utf-8');
}

describe('compareSetups (VDC Onevia default.ini vs s.ini)', () => {
  it('mostra apenas diferenças reais agrupadas com valores formatados e resumo combinado por regras', () => {
    const defaultSetup = parseSetupIni(readFixture('onevia', 'setups', 'default.ini'));
    const tunedSetup = parseSetupIni(readFixture('onevia', 'setups', 's.ini'));
    const schema = parseCarSetupSchema({
      setupIniContent: readFixture('onevia', 'data', 'setup.ini'),
      finalRtoContent: readFixture('onevia', 'data', 'final.rto'),
      tyresIniContent: readFixture('onevia', 'data', 'tyres.ini'),
    });

    const comparison = compareSetups(defaultSetup, tunedSetup, schema);

    // Parâmetros idênticos (ROD_LENGTH_*, SPRING_RATE_LR/RR, DAMP_REBOUND_LF/RF, DAMP_FAST_REBOUND_LF/RF, TURBO, MGUK_DELIVERY) NÃO devem aparecer
    const diffKeys = comparison.differences.flatMap((d) => d.keys);
    expect(diffKeys).not.toContain('ROD_LENGTH_LF');
    expect(diffKeys).not.toContain('SPRING_RATE_LR');
    expect(diffKeys).not.toContain('TURBO');
    expect(comparison.identicalCount).toBeGreaterThan(0);

    // Verifica diferenças reais chave do Onevia default vs s
    const tyresDiff = comparison.differences.find((d) => d.keys.includes('TYRES'));
    expect(tyresDiff?.formattedA).toBe('VDC Semi Slick 235/265');
    expect(tyresDiff?.formattedB).toBe('VDC Semi Slick 245/265');

    const frontCamberDiff = comparison.differences.find((d) => d.keys.includes('CAMBER_LF'));
    expect(frontCamberDiff?.keys).toEqual(['CAMBER_LF', 'CAMBER_RF']);
    expect(frontCamberDiff?.formattedA).toBe('-4,2°');
    expect(frontCamberDiff?.formattedB).toBe('-5,1°');
    expect(frontCamberDiff?.deltaFormatted).toBe('-0,9°');
    expect(frontCamberDiff?.effectExplanation).toContain('Mais negativo');

    const arbFrontDiff = comparison.differences.find((d) => d.keys.includes('ARB_FRONT'));
    expect(arbFrontDiff?.formattedA).toBe('30.000 N/m');
    expect(arbFrontDiff?.formattedB).toBe('16.000 N/m');

    const arbRearDiff = comparison.differences.find((d) => d.keys.includes('ARB_REAR'));
    expect(arbRearDiff?.formattedA).toBe('10.000 N/m');
    expect(arbRearDiff?.formattedB).toBe('21.000 N/m');

    const finalRatioDiff = comparison.differences.find((d) => d.keys.includes('FINAL_RATIO'));
    expect(finalRatioDiff?.formattedA).toBe('3,30');
    expect(finalRatioDiff?.formattedB).toBe('3,84');

    const frontBiasDiff = comparison.differences.find((d) => d.keys.includes('FRONT_BIAS'));
    expect(frontBiasDiff?.formattedA).toBe('64%');
    expect(frontBiasDiff?.formattedB).toBe('73%');

    // Grupos esperados presentes
    const groupIds = comparison.grouped.map((g) => g.group);
    expect(groupIds).toEqual(
      expect.arrayContaining([
        'pneus',
        'alinhamento',
        'suspensao',
        'amortecedores',
        'diferencial',
        'freios',
        'relacao',
      ]),
    );

    // Resumo combinado gerado por regras deve refletir frente com mais autoridade, traseira mais solta/assentada e relação mais curta
    expect(comparison.combinedSummary.headline.length).toBeGreaterThan(20);
    expect(comparison.combinedSummary.bullets.length).toBeGreaterThanOrEqual(3);
    expect(
      comparison.combinedSummary.bullets.some((b) => b.toLowerCase().includes('frente')),
    ).toBe(true);
    expect(
      comparison.combinedSummary.bullets.some((b) => b.toLowerCase().includes('relação final')),
    ).toBe(true);
  });

  it('retorna lista vazia e mensagem clara quando os dois setups são idênticos', () => {
    const setup = parseSetupIni(readFixture('onevia', 'setups', 'default.ini'));
    const schema = parseCarSetupSchema({
      setupIniContent: readFixture('onevia', 'data', 'setup.ini'),
    });

    const comparison = compareSetups(setup, setup, schema);
    expect(comparison.differences).toHaveLength(0);
    expect(comparison.grouped).toHaveLength(0);
    expect(comparison.combinedSummary.headline).toContain('idênticos');
  });

  it('separa lados assimétricos e exibe parâmetro desconhecido sem explicação inventada', () => {
    const base = parseSetupIni('[PRESSURE_LR]\nVALUE=18\n[PRESSURE_RR]\nVALUE=18\n[FOO_BAR_MOD]\nVALUE=1\n');
    const changed = parseSetupIni('[PRESSURE_LR]\nVALUE=22\n[PRESSURE_RR]\nVALUE=18\n[FOO_BAR_MOD]\nVALUE=3\n');
    const schema = parseCarSetupSchema({ setupIniContent: null });

    const comparison = compareSetups(base, changed, schema);
    expect(comparison.differences).toHaveLength(2);

    const lrOnly = comparison.differences.find((d) => d.keys.includes('PRESSURE_LR'));
    expect(lrOnly?.keys).toEqual(['PRESSURE_LR']);
    expect(lrOnly?.formattedA).toBe('18 psi');
    expect(lrOnly?.formattedB).toBe('22 psi');

    const unknown = comparison.differences.find((d) => d.keys.includes('FOO_BAR_MOD'));
    expect(unknown?.group).toBe('outros');
    expect(unknown?.label).toBe('FOO_BAR_MOD');
    expect(unknown?.isKnownParameter).toBe(false);
    expect(unknown?.effectExplanation).toBeUndefined();
  });
});
