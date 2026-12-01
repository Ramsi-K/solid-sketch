import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { extractMask } from './image';
import { enlargeBilinear, enlargeSize } from './rgba';
import { ENLARGE_TO_PX } from './limits';
/** Anti-aliased dark region below the 45 degree line y = x (coverage by 8x8 supersampling). */
function edgeImage(n: number) {
  const data = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let hit = 0;
    for (let sy = 0; sy < 8; sy++) for (let sx = 0; sx < 8; sx++) if (y + (sy + 0.5) / 8 > x + (sx + 0.5) / 8) hit++;
    data.set([255 - (255 * hit) / 64, 255 - (255 * hit) / 64, 255 - (255 * hit) / 64, 255], (y * n + x) * 4);
  }
  return { width: n, height: n, data };
}
const settings = { mode: 'background' as const, threshold: 127, invert: false, mirror: false, background: [255, 255, 255] as [number, number, number] };
describe('enlargeSize', () => {
  it('reaches 1024 on the long side, keeps aspect, never enlarges at or above 1024, never passes 2048', () => fc.assert(fc.property(
    fc.integer({ min: 16, max: 2048 }), fc.integer({ min: 16, max: 2048 }), (w, h) => {
      const [a, b] = enlargeSize(w, h);
      if (Math.max(w, h) >= ENLARGE_TO_PX) expect([a, b]).toEqual([w, h]);
      else {
        expect(Math.max(a, b)).toBe(ENLARGE_TO_PX);
        const r = ENLARGE_TO_PX / Math.max(w, h);
        expect(Math.abs(a - w * r)).toBeLessThanOrEqual(1); expect(Math.abs(b - h * r)).toBeLessThanOrEqual(1);
      }
      expect(Math.max(a, b)).toBeLessThanOrEqual(2048);
    })));
});
describe('enlargeBilinear', () => {
  const src = edgeImage(24), [w, h] = enlargeSize(24, 24);
  const big = { width: w, height: h, data: enlargeBilinear(src, w, h) };
  it('puts the mask edge of an anti-aliased 45 degree line as a clean slope, close to the true line', () => {
    const m = extractMask(big, settings), s = w / 24;
    let worst = 0, jump = 0, prev = -1;
    for (let y = Math.ceil(2 * s); y < h - 2 * s; y++) {
      // ink is where y > x, so it spans x < y; its right edge is the last true pixel in the row.
      let last = w - 1; while (last >= 0 && !m.data[y * w + last]) last--;
      worst = Math.max(worst, Math.abs(last + 1 - (y + 0.5)));
      if (prev >= 0) jump = Math.max(jump, Math.abs(last - prev));
      prev = last;
    }
    // The edge sits within 0.15 source pixel (about 6 working pixels) of the true line, and moves by at most 2 working pixels
    // per row: a clean slope. Nearest-neighbour enlargement would jump by a whole source pixel (about 43) at each step.
    expect(worst).toBeLessThanOrEqual(0.15 * s);
    expect(jump).toBeLessThanOrEqual(2);
  });
  it('is deterministic and keeps flat images flat', () => {
    expect(enlargeBilinear(src, w, h)).toEqual(big.data);
    const flat = { width: 3, height: 2, data: new Uint8ClampedArray(24).fill(77) };
    expect(new Set(enlargeBilinear(flat, 30, 20))).toEqual(new Set([77]));
  });
});
