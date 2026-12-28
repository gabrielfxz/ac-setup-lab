import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSetupIni, serializeSetupIni } from '../src/domain/iniParser';

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');

function readFixture(...parts: string[]): string {
  return fs.readFileSync(path.join(FIXTURES_DIR, ...parts), 'utf-8');
}

describe('parseSetupIni & serializeSetupIni', () => {
  it('lê corretamente default.ini e s.ini reais do VDC Onevia', () => {
    const defaultSetup = parseSetupIni(readFixture('onevia', 'setups', 'default.ini'));
    const tunedSetup = parseSetupIni(readFixture('onevia', 'setups', 's.ini'));

    expect(defaultSetup.carModel).toBe('vdc6_nissan_onevia_public');
    expect(defaultSetup.extPatchVersion).toBe('0.3.1');
    expect(defaultSetup.parameters.ARB_FRONT).toBe(30000);
    expect(defaultSetup.parameters.ARB_REAR).toBe(10000);
    expect(defaultSetup.parameters.CAMBER_LF).toBe(-42);
    expect(defaultSetup.parameters.FINAL_RATIO).toBe(12);
    expect(defaultSetup.parameters.TYRES).toBe(0);

    expect(tunedSetup.carModel).toBe('vdc6_nissan_onevia_public');
    expect(tunedSetup.parameters.ARB_FRONT).toBe(16000);
    expect(tunedSetup.parameters.ARB_REAR).toBe(21000);
    expect(tunedSetup.parameters.CAMBER_LF).toBe(-51);
    expect(tunedSetup.parameters.FINAL_RATIO).toBe(23);
    expect(tunedSetup.parameters.TYRES).toBe(1);
    expect(tunedSetup.parameters.DIFF_COAST).toBe(60);
    expect(tunedSetup.parameters.DIFF_POWER).toBe(80);
    expect(tunedSetup.parameters.DIFF_PRELOAD).toBe(24);
  });

  it('lê corretamente o setup v3 real do PS13 Meihan Spec', () => {
    const ps13Setup = parseSetupIni(
      readFixture('ps13', 'setups', 'meihan_velocidade_medium_sem_arb_v3.ini'),
    );

    expect(ps13Setup.carModel).toBe('bw_silvia_ps13_meihan_spec');
    expect(ps13Setup.description).toContain('Meihan velocidade v3');
    expect(ps13Setup.parameters.ARB_FRONT).toBe(0);
    expect(ps13Setup.parameters.ARB_REAR).toBe(12500);
    expect(ps13Setup.parameters.PRESSURE_LF).toBe(28);
    expect(ps13Setup.parameters.PRESSURE_LR).toBe(18);
    expect(ps13Setup.parameters.CAMBER_LF).toBe(-75);
    expect(ps13Setup.parameters.DAMP_REBOUND_LR).toBe(12);
  });

  it('lê corretamente o setup real de treino do Chevette', () => {
    const chevetteSetup = parseSetupIni(
      readFixture('chevette', 'setups', 'treino_chevette_original.ini'),
    );

    expect(chevetteSetup.carModel).toBe('gabina_chevette_original_treino');
    expect(chevetteSetup.parameters.PRESSURE_LF).toBe(32);
    expect(chevetteSetup.parameters.PRESSURE_LR).toBe(55);
    expect(chevetteSetup.parameters.ENGINE_LIMITER).toBe(100);
    expect(chevetteSetup.parameters.FINAL_RATIO).toBe(8);
    expect(chevetteSetup.parameters.TYRES).toBe(2);
  });

  it('serializa preservando seções originais [CAR], [__EXT_PATCH] e aplicando somente os novos valores', () => {
    const originalRaw = readFixture(
      'ps13',
      'setups',
      'meihan_velocidade_medium_sem_arb_v3.ini',
    );
    const parsed = parseSetupIni(originalRaw);

    const updated = {
      ...parsed.parameters,
      PRESSURE_LR: 22,
      PRESSURE_RR: 22,
    };

    const serialized = serializeSetupIni(parsed, updated, {
      description: 'Teste pressao traseira 22 psi',
    });

    const reparsed = parseSetupIni(serialized);
    expect(reparsed.carModel).toBe('bw_silvia_ps13_meihan_spec');
    expect(reparsed.extPatchVersion).toBe('0.3.1');
    expect(reparsed.description).toBe('Teste pressao traseira 22 psi');
    expect(reparsed.parameters.PRESSURE_LR).toBe(22);
    expect(reparsed.parameters.PRESSURE_RR).toBe(22);
    expect(reparsed.parameters.PRESSURE_LF).toBe(28);
    expect(reparsed.parameters.CAMBER_LF).toBe(-75);
    expect(reparsed.parameters.ARB_FRONT).toBe(0);
  });
});
