import { describe, it, expect } from 'vitest';
import { CURATED_NANO_ASSETS, resolveAssetByPresetKey } from '../services/nanoStudioService';

describe('InfraPulse Nano Studio assets & resolver', () => {
  it('provides all 5 curated Nano Banana infrastructure assets', () => {
    expect(CURATED_NANO_ASSETS.length).toBe(5);
    const keys = CURATED_NANO_ASSETS.map((a) => a.key);
    expect(keys).toContain('TRENCH_COMPLIANT');
    expect(keys).toContain('TRENCH_BEFORE');
    expect(keys).toContain('ROAD_COMPLIANT');
    expect(keys).toContain('CORRIDOR_BLUEPRINT');
    expect(keys).toContain('CIVIC_CORRIDOR');
  });

  it('resolves asset URLs deterministically for all preset keys', () => {
    expect(resolveAssetByPresetKey('TRENCH_BEFORE')).toBeTruthy();
    expect(resolveAssetByPresetKey('TRENCH_COMPLIANT')).toBeTruthy();
    expect(resolveAssetByPresetKey('ROAD_COMPLIANT')).toBeTruthy();
    expect(resolveAssetByPresetKey('CORRIDOR_BLUEPRINT')).toBeTruthy();
    expect(resolveAssetByPresetKey('UNKNOWN_FALLBACK')).toBe(resolveAssetByPresetKey('TRENCH_COMPLIANT'));
  });
});
