import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseLenientJson, parseUiCarJson, parseUiTrackJson } from '../src/domain/uiMetadataParser';

const FIXTURES_DIR = path.resolve(__dirname, 'fixtures');

function readFixture(...parts: string[]): string {
  return fs.readFileSync(path.join(FIXTURES_DIR, ...parts), 'utf-8');
}

describe('uiMetadataParser', () => {
  it('lê ui_car.json real do VDC Onevia com specs e curva de potência', () => {
    const car = parseUiCarJson({
      id: 'vdc6_nissan_onevia_public',
      rawJson: readFixture('onevia', 'ui', 'ui_car.json'),
      hasOpenData: true,
      hasDataAcd: true,
    });

    expect(car.name).toBe('VDC Nissan S13 Onevia Public 6.0');
    expect(car.brand).toBe('Nissan');
    expect(car.specs.bhp).toBe('969 bhp');
    expect(car.specs.torque).toBe('1097 Nm');
    expect(car.specs.weight).toBe('1265 kg');
    expect(car.powerCurve.length).toBeGreaterThan(20);
  });

  it('lê ui_car.json real do PS13 Meihan Spec', () => {
    const car = parseUiCarJson({
      id: 'bw_silvia_ps13_meihan_spec',
      rawJson: readFixture('ps13', 'ui', 'ui_car.json'),
      hasOpenData: true,
      hasDataAcd: false,
    });

    expect(car.name).toContain('SILVIA');
    expect(car.brand).toBe('NStyle');
    expect(car.hasOpenData).toBe(true);
  });

  it('lê ui_track.json real de Meihan 2020', () => {
    const track = parseUiTrackJson({
      id: 'meihan_2020',
      rawJson: readFixture('tracks', 'meihan_2020', 'ui', 'ui_track.json'),
    });

    expect(track.name).toBe('Meihan 2020');
    expect(track.country).toBe('Japan');
    expect(track.length).toBe('600m');
  });

  it('tolera JSON malformado comum em mods (BOM, quebra de linha literal e vírgula sobrando)', () => {
    const dirtyJson = '\uFEFF{"name": "Mod Drift\nTeste", "brand": "Custom", "tags": ["drift",],}';
    const parsed = parseLenientJson(dirtyJson);
    expect(parsed).not.toBeNull();
    expect(parsed?.brand).toBe('Custom');
    expect(Array.isArray(parsed?.tags)).toBe(true);
  });
});
