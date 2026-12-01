import { describe, expect, it } from 'vitest';
import { PRESETS } from './presets';

describe('presets', () => {
  it('Angular (key blocky): strict hull, no smoothing, 64', () => {
    expect(PRESETS.blocky).toEqual({ surface: 'voxel', rounded: false, smoothing: 0, resolution: 64, localDepth: false });
  });
  it('Rounded: smooth surface, rounded shapes, no local depth, 128', () => {
    expect(PRESETS.rounded).toMatchObject({ surface: 'smooth', rounded: true, localDepth: false, resolution: 128 });
  });
  it('only sets existing controls, never twoView or depth', () => {
    const allowed = ['surface', 'rounded', 'smoothing', 'resolution', 'localDepth'].sort();
    for (const p of Object.values(PRESETS)) expect(Object.keys(p).sort()).toEqual(allowed);
  });
});
