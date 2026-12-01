import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { extractMask, workingPixels, type Pixels } from './image';
import { enlargeBilinear, enlargeSize } from './rgba';
const image = fc.record({ w: fc.integer({ min: 8, max: 40 }), h: fc.integer({ min: 8, max: 40 }) }).chain(({ w, h }) =>
  fc.uint8Array({ minLength: w * h * 4, maxLength: w * h * 4 }).map((d): Pixels => ({ width: w, height: h, data: new Uint8ClampedArray(d) })));
const settings = { mode: 'background' as const, threshold: 100, invert: false, mirror: false };
describe('Upscale toggle (R12.6)', () => {
  it('off: same pixels and same mask as before enlargement existed', () => fc.assert(fc.property(image, (p) => {
    const w = workingPixels(p, false);
    expect(w).toBe(p);
    expect(extractMask(w, settings)).toEqual(extractMask(p, settings));
    expect(extractMask(w, settings).width).toBe(p.width);
  }), { numRuns: 5 }));
  it('on: the R12.1 enlarged mask', () => fc.assert(fc.property(image, (p) => {
    const w = workingPixels(p, true), [ew, eh] = enlargeSize(p.width, p.height);
    expect([w.width, w.height]).toEqual([ew, eh]);
    const expected = enlargeBilinear(p, ew, eh);
    expect(Buffer.compare(Buffer.from(w.data), Buffer.from(expected))).toBe(0);
    const a = extractMask(w, settings), b = extractMask({ width: ew, height: eh, data: expected }, settings);
    expect(a.width).toBe(b.width);
    expect(Buffer.compare(Buffer.from(a.data), Buffer.from(b.data))).toBe(0);
  }), { numRuns: 5 }), 30_000);
});
