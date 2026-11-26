import { describe, expect, it } from 'vitest';
import {
  HEAD_FIXTURE_MASK_HASH,
  HEAD_FIXTURE_MASK_HASHES,
  HEAD_FIXTURE_VERSION,
  hashMasks,
  headMasks,
} from './fixtures';
import { componentSizes } from './connectivity';
import { tightFrame, countPixels } from './mask';
import { reconstructHull, voxelIndex } from './hull';
import { validateViews } from './views';

describe('head fixture versions are fixed (R11.6)', () => {
  it('the current version is 2 and its masks match the recorded hash', () => {
    const { front, side } = headMasks();
    expect(HEAD_FIXTURE_VERSION).toBe(2);
    expect(hashMasks([front, side])).toBe(HEAD_FIXTURE_MASK_HASH);
    expect(HEAD_FIXTURE_MASK_HASH).toBe(HEAD_FIXTURE_MASK_HASHES[2]);
  });

  it('v1 is kept and still reproduces its recorded hash, which is different from v2', () => {
    const v1 = headMasks(1);
    expect(hashMasks([v1.front, v1.side])).toBe('4bf5bfb0');
    expect(HEAD_FIXTURE_MASK_HASHES[1]).not.toBe(HEAD_FIXTURE_MASK_HASHES[2]);
  });

  it('the front mask is the same in both versions', () => {
    expect(Array.from(headMasks(1).front.data)).toEqual(Array.from(headMasks(2).front.data));
  });

  it('the hash changes if even one pixel changes', () => {
    const { front, side } = headMasks();
    const changed = { ...front, data: Uint8Array.from(front.data) };
    changed.data[0] = changed.data[0] === 1 ? 0 : 1;
    expect(hashMasks([changed, side])).not.toBe(HEAD_FIXTURE_MASK_HASH);
  });
});

describe('the v1 nose defect and the v2 correction (fixture only, not the algorithm)', () => {
  it('v1 side mask has a detached nose: two pieces, the small one is the nose', () => {
    const s = headMasks(1).side;
    const sizes = componentSizes(s.data, s.width, s.height, 1);
    expect(sizes).toHaveLength(2);
    expect(Math.min(...sizes)).toBeLessThan(1000);
  });

  it('v2 side mask is a single connected piece, so the nose is attached to the face', () => {
    const s = headMasks(2).side;
    expect(componentSizes(s.data, s.width, s.height, 1)).toHaveLength(1);
  });

  it('the reconstruction is not changed to fix this: v1 still gives two pieces, v2 gives one', () => {
    const dims = { nx: 48, ny: 48, nz: 48 };
    const pieces = (version: 1 | 2) => {
      const m = headMasks(version);
      const views = validateViews({ front: m.front, side: { camera: 'left', mask: m.side } }, { twoViewMode: true });
      const r = reconstructHull(views, { dims });
      return componentSizes(r.occupancy, dims.nx, dims.ny, dims.nz).length;
    };
    expect(pieces(1)).toBe(2);
    expect(pieces(2)).toBe(1);
  });
});

describe('head fixture matches its written description', () => {
  const { front, side } = headMasks();
  const px = (f: number) => f * 256;

  it('front silhouette spans ears to ears and head top to neck bottom', () => {
    const f = tightFrame(front);
    expect(Math.abs(f.x - px(0.15))).toBeLessThanOrEqual(2);
    expect(Math.abs(f.x + f.w - px(0.85))).toBeLessThanOrEqual(2);
    expect(Math.abs(f.y - px(0.04))).toBeLessThanOrEqual(2);
    expect(Math.abs(f.y + f.h - px(0.95))).toBeLessThanOrEqual(2);
  });

  it('side silhouette spans nose tip to back of the cranium and the same top and bottom', () => {
    const f = tightFrame(side);
    expect(Math.abs(f.x - px(0.04))).toBeLessThanOrEqual(2);
    expect(Math.abs(f.x + f.w - px(0.86))).toBeLessThanOrEqual(2);
    expect(Math.abs(f.y - px(0.04))).toBeLessThanOrEqual(2);
    expect(Math.abs(f.y + f.h - px(0.95))).toBeLessThanOrEqual(2);
  });

  it('front and side tops and bottoms agree, because both frames map to the same height', () => {
    const a = tightFrame(front);
    const b = tightFrame(side);
    expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.y + a.h - (b.y + b.h))).toBeLessThanOrEqual(1);
  });

  it('has a plausible amount of ink', () => {
    expect(countPixels(front)).toBeGreaterThan(20000);
    expect(countPixels(side)).toBeGreaterThan(20000);
  });
});

describe('head hull from front and side only', () => {
  const { front, side } = headMasks();
  const dims = { nx: 48, ny: 48, nz: 48 };
  const views = validateViews({ front, side: { camera: 'left', mask: side } }, { twoViewMode: true });
  const r = reconstructHull(views, { dims });

  it('reconstructs, is two-view, and is deterministic', () => {
    expect(r.status).toBe('ok');
    expect(r.constraint).toBe('two-view');
    expect(r.count).toBeGreaterThan(5000);
    const again = reconstructHull(views, { dims });
    expect(Array.from(again.occupancy)).toEqual(Array.from(r.occupancy));
  });

  function maxK(jRow: number): number {
    let m = -1;
    for (let k = 0; k < dims.nz; k++)
      for (let i = 0; i < dims.nx; i++) if (r.occupancy[voxelIndex(i, jRow, k, dims)] === 1) m = Math.max(m, k);
    return m;
  }
  // Row (from the bottom) for a given v measured from the top of the 256 image (tight frames: 0.04 to 0.95).
  const rowAt = (v: number) => Math.floor((1 - (v - 0.04) / 0.91) * dims.ny);

  it('the nose reaches further toward +Z (the face) than the cranium at its widest', () => {
    expect(maxK(rowAt(0.54))).toBeGreaterThan(maxK(rowAt(0.38)));
  });

  it('the head is wider at ear height than at the neck (front silhouette)', () => {
    function widthAt(j: number) {
      let lo = Infinity, hi = -1;
      for (let k = 0; k < dims.nz; k++)
        for (let i = 0; i < dims.nx; i++)
          if (r.occupancy[voxelIndex(i, j, k, dims)] === 1) { lo = Math.min(lo, i); hi = Math.max(hi, i); }
      return hi - lo + 1;
    }
    expect(widthAt(rowAt(0.42))).toBeGreaterThan(widthAt(rowAt(0.9)));
  });
});
