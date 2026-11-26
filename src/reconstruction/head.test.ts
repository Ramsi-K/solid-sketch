import { describe, expect, it } from 'vitest';
import {
  HEAD_FIXTURE_MASK_HASH,
  HEAD_FIXTURE_VERSION,
  hashMasks,
  headMasks,
} from './fixtures';
import { tightFrame, countPixels } from './mask';
import { reconstructHull, voxelIndex } from './hull';
import { validateViews } from './views';

describe('head fixture v1 is fixed (R11.6)', () => {
  it('the generated masks match the recorded hash for this version', () => {
    const { front, side } = headMasks();
    expect(HEAD_FIXTURE_VERSION).toBe(1);
    expect(hashMasks([front, side])).toBe(HEAD_FIXTURE_MASK_HASH);
  });

  it('the hash changes if even one pixel changes', () => {
    const { front, side } = headMasks();
    const changed = { ...front, data: Uint8Array.from(front.data) };
    changed.data[0] = changed.data[0] === 1 ? 0 : 1;
    expect(hashMasks([changed, side])).not.toBe(HEAD_FIXTURE_MASK_HASH);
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
  const views = validateViews({ front, side: { camera: 'left', mask: side } });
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
