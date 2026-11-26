import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  countPixels,
  ellipse,
  flipVertical,
  masksEqual,
  mirrorHorizontal,
  pixelAt,
  polygon,
  rect,
  renderShapes,
  scaleShapes,
  tightFrame,
  validateMask,
  type Mask,
} from './mask';
import { ReconstructionError } from './errors';

const thrown = (fn: () => unknown): ReconstructionError => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ReconstructionError);
    return e as ReconstructionError;
  }
  throw new Error('expected an error but none was thrown');
};

const badSizes: unknown[] = [0, -1, 1.5, NaN, Infinity, -Infinity, '3', null, undefined];

describe('validateMask', () => {
  it('accepts a valid mask and normalizes values to 0/1', () => {
    const m = validateMask({ width: 2, height: 2, data: [true, false, 5, 0] });
    expect(Array.from(m.data)).toEqual([1, 0, 1, 0]);
    expect(m.width).toBe(2);
  });

  for (const field of ['width', 'height'] as const) {
    it(`rejects a bad ${field} and names it`, () => {
      for (const bad of badSizes) {
        const raw = { width: 2, height: 2, data: [1, 1, 1, 1], [field]: bad };
        const err = thrown(() => validateMask(raw));
        expect(err.field).toBe(`mask.${field}`);
        expect(err.message).toContain(`mask.${field}`);
      }
    });
  }

  it('rejects a wrong data length and states both numbers', () => {
    const err = thrown(() => validateMask({ width: 3, height: 2, data: [1, 1, 1] }));
    expect(err.code).toBe('mask-length-mismatch');
    expect(err.message).toContain('3 values');
    expect(err.message).toContain('= 6');
  });

  it('rejects data that is not an array or typed array (a string, an object with a length)', () => {
    for (const bad of ['0000', { length: 4 }, 4]) {
      expect(thrown(() => validateMask({ width: 2, height: 2, data: bad })).code).toBe('invalid-mask-data');
    }
    expect(validateMask({ width: 2, height: 2, data: new Uint8Array([1, 0, 0, 0]) }).data.length).toBe(4);
  });

  it('rejects missing data', () => {
    expect(thrown(() => validateMask({ width: 2, height: 2, data: undefined })).code).toBe('invalid-mask-data');
  });

  it('rejects a mask with no inside pixels and names it', () => {
    const err = thrown(() => validateMask({ width: 2, height: 2, data: [0, 0, 0, 0] }, 'front'));
    expect(err.code).toBe('empty-mask');
    expect(err.field).toBe('front');
  });

  it('property: accepts exactly the valid class; errors name the field', () => {
    const okSize = fc.integer({ min: 1, max: 8 });
    fc.assert(
      fc.property(
        fc.oneof(okSize, fc.constantFrom(...badSizes)),
        fc.oneof(okSize, fc.constantFrom(...badSizes)),
        fc.boolean(),
        (w, h, hasInside) => {
          const sizesValid = [w, h].every((v) => typeof v === 'number' && Number.isInteger(v) && v > 0);
          const n = sizesValid ? (w as number) * (h as number) : 4;
          const data = Array.from({ length: n }, (_, i) => (hasInside && i === 0 ? 1 : 0));
          const run = () => validateMask({ width: w, height: h, data });
          if (sizesValid && hasInside) {
            expect(run().data.length).toBe(n);
          } else {
            const err = thrown(run);
            expect(err.field).toBeDefined();
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});

const maskArb = fc
  .record({ w: fc.integer({ min: 1, max: 9 }), h: fc.integer({ min: 1, max: 9 }) })
  .chain(({ w, h }) =>
    fc.array(fc.boolean(), { minLength: w * h, maxLength: w * h }).map((bits): Mask => {
      const data = Uint8Array.from(bits, (b) => (b ? 1 : 0));
      data[0] = 1; // at least one inside pixel
      return { width: w, height: h, data };
    }),
  );

describe('mask transforms and bounds', () => {
  it('mirroring twice, or flipping twice, is the identity (property)', () => {
    fc.assert(
      fc.property(maskArb, (m) => {
        expect(masksEqual(mirrorHorizontal(mirrorHorizontal(m)), m)).toBe(true);
        expect(masksEqual(flipVertical(flipVertical(m)), m)).toBe(true);
      }),
    );
  });

  it('mirror and flip preserve the pixel count; mirror moves pixel (c, r) to (w-1-c, r)', () => {
    fc.assert(
      fc.property(maskArb, (m) => {
        const mir = mirrorHorizontal(m);
        expect(countPixels(mir)).toBe(countPixels(m));
        for (let r = 0; r < m.height; r++)
          for (let c = 0; c < m.width; c++)
            expect(pixelAt(mir, c, r)).toBe(pixelAt(m, m.width - 1 - c, r));
      }),
    );
  });

  it('tightFrame contains every inside pixel and touches all four sides (property)', () => {
    fc.assert(
      fc.property(maskArb, (m) => {
        const f = tightFrame(m);
        let minC = Infinity, maxC = -1, minR = Infinity, maxR = -1;
        for (let r = 0; r < m.height; r++)
          for (let c = 0; c < m.width; c++)
            if (pixelAt(m, c, r)) {
              minC = Math.min(minC, c); maxC = Math.max(maxC, c);
              minR = Math.min(minR, r); maxR = Math.max(maxR, r);
            }
        expect(f).toEqual({ x: minC, y: minR, w: maxC - minC + 1, h: maxR - minR + 1 });
      }),
    );
  });

  it('pixelAt is false outside the image', () => {
    const m = validateMask({ width: 2, height: 2, data: [1, 1, 1, 1] });
    expect([pixelAt(m, -1, 0), pixelAt(m, 0, -1), pixelAt(m, 2, 0), pixelAt(m, 0, 2)]).toEqual([false, false, false, false]);
  });
});

describe('procedural generators (analytic pixel counts)', () => {
  it('rectangle with integer bounds has (x1-x0)*(y1-y0) pixels (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 5 }),
        fc.integer({ min: 1, max: 10 }), fc.integer({ min: 1, max: 10 }),
        (x0, y0, w, h) => {
          const m = renderShapes(20, 20, [rect(x0, y0, x0 + w, y0 + h)]);
          expect(countPixels(m)).toBe(w * h);
        },
      ),
    );
  });

  it('a rectangle polygon with fractional bounds counts pixel centers: 5 x 5 = 25', () => {
    const m = renderShapes(10, 10, [polygon([[1.2, 2.2], [5.8, 2.2], [5.8, 6.8], [1.2, 6.8]])]);
    expect(countPixels(m)).toBe(25);
    expect(tightFrame(m)).toEqual({ x: 1, y: 2, w: 5, h: 5 });
  });

  it('an ellipse has about pi * rx * ry pixels, within 4%, and a centered one is mirror-symmetric', () => {
    fc.assert(
      fc.property(fc.integer({ min: 15, max: 40 }), fc.integer({ min: 15, max: 40 }), (rx, ry) => {
        const size = 2 * Math.max(rx, ry) + 4;
        const m = renderShapes(size, size, [ellipse(size / 2, size / 2, rx, ry)]);
        const expected = Math.PI * rx * ry;
        expect(Math.abs(countPixels(m) - expected) / expected).toBeLessThan(0.04);
        expect(masksEqual(m, mirrorHorizontal(m))).toBe(true);
        expect(masksEqual(m, flipVertical(m))).toBe(true);
      }),
      { numRuns: 25 },
    );
  });

  it('a union of two disjoint rectangles has the sum of their pixel counts', () => {
    const m = renderShapes(12, 12, [rect(0, 0, 3, 3), rect(6, 6, 10, 9)]);
    expect(countPixels(m)).toBe(9 + 12);
  });

  it('scaleShapes converts 0..1 fractions to pixels', () => {
    const m = renderShapes(20, 10, scaleShapes([rect(0.25, 0.5, 0.75, 1)], 20, 10));
    expect(tightFrame(m)).toEqual({ x: 5, y: 5, w: 10, h: 5 });
  });

  it('refuses to render an empty result', () => {
    expect(thrown(() => renderShapes(4, 4, [rect(10, 10, 11, 11)])).code).toBe('empty-mask');
  });
});
