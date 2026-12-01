import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { assertFrame } from '../reconstruction/convention';
import type { Mask } from '../reconstruction/mask';
import { matchHeight } from './frames';
const rowsMask = (width: number, height: number, top: number, bottom: number): Mask => {
  const data = new Uint8Array(width * height);
  for (let r = top; r < bottom; r++) for (let c = 0; c < width; c++) data[r * width + c] = 1;
  return { width, height, data };
};
const maskArb = fc.tuple(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 1, max: 20 })).chain(([width, height]) =>
  fc.uint8Array({ minLength: width * height, maxLength: width * height, min: 0, max: 1 }).map((data): Mask => ({ width, height, data })));
const frameArb = fc.record({ x: fc.integer({ min: -50, max: 50 }), y: fc.integer({ min: -50, max: 50 }), w: fc.integer({ min: 1, max: 100 }), h: fc.integer({ min: 1, max: 100 }) });
describe('matchHeight (R9.6)', () => {
  it('puts the side silhouette at the same height fractions as the front', () => {
    const r = matchHeight(rowsMask(40, 100, 10, 90), { x: 0, y: 0, w: 40, h: 100 }, rowsMask(30, 200, 40, 120), { x: 3, y: 5, w: 20, h: 50 });
    expect(r).toEqual({ x: 3, y: 30, w: 20, h: 100 });
    expect((40 - r.y) / r.h).toBeCloseTo(0.1, 6);
    expect((120 - r.y) / r.h).toBeCloseTo(0.9, 6);
  });
  it('leaves the side frame alone when a mask is empty', () => {
    const empty: Mask = { width: 4, height: 4, data: new Uint8Array(16) };
    const side = { x: 1, y: 1, w: 2, h: 2 };
    expect(matchHeight(empty, { x: 0, y: 0, w: 4, h: 4 }, rowsMask(4, 4, 0, 4), side)).toEqual(side);
    expect(matchHeight(rowsMask(4, 4, 0, 4), { x: 0, y: 0, w: 4, h: 4 }, empty, side)).toEqual(side);
  });
  it('always returns a valid frame', () => {
    fc.assert(fc.property(maskArb, maskArb, frameArb, frameArb, (a, b, fa, fb) => {
      const r = matchHeight(a, fa, b, fb);
      expect(() => assertFrame(r, 'frame')).not.toThrow();
    }));
  });
});
