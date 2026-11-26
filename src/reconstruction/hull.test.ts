import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { reconstructHull, voxelIndex, TWO_VIEW_WARNING, type HullResult } from './hull';
import { flipVertical, mirrorHorizontal, validateMask, type Mask } from './mask';
import { parseViewList, validateViews, type RawMask } from './views';
import type { Dims, Frame } from './convention';
import {
  cubeMasks,
  steppedExpectedThreeView,
  steppedExpectedTwoView,
  steppedMasks,
  STEPPED_COUNT_THREE_VIEW,
  STEPPED_COUNT_TWO_VIEW,
} from './fixtures';
import { ReconstructionError } from './errors';

const D8: Dims = { nx: 8, ny: 8, nz: 8 };
const at = (r: HullResult, i: number, j: number, k: number) => r.occupancy[voxelIndex(i, j, k, r.dims)] === 1;

function forEachVoxel(dims: Dims, fn: (i: number, j: number, k: number) => void) {
  for (let k = 0; k < dims.nz; k++) for (let j = 0; j < dims.ny; j++) for (let i = 0; i < dims.nx; i++) fn(i, j, k);
}

function hull(front: Mask, side: Mask, top?: Mask, dims: Dims = D8, extra: Record<string, unknown> = {}) {
  const views = validateViews({ front, side: { camera: 'left', mask: side }, ...(top ? { top } : {}) }, { twoViewMode: true });
  return reconstructHull(views, { dims, ...extra });
}

// ---------------------------------------------------------------- independent reference
// Written from the definition, with a different pixel-picking method (search for the pixel p
// whose span contains the cell center, using the inequality p*2n <= (2a+1)*extent < (p+1)*2n).

function refPixel(a: number, n: number, extent: number): number {
  for (let p = 0; p < extent; p++) {
    if (p * 2 * n <= (2 * a + 1) * extent && (2 * a + 1) * extent < (p + 1) * 2 * n) return p;
  }
  throw new Error('no pixel found');
}

function refBox(m: Mask): Frame {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  m.data.forEach((v, idx) => {
    if (v) {
      const c = idx % m.width;
      const r = Math.floor(idx / m.width);
      x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, r); y1 = Math.max(y1, r);
    }
  });
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function refInside(m: Mask, col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= m.width || row >= m.height) return false;
  return m.data[row * m.width + col] !== 0;
}

function referenceOccupancy(
  front: Mask, side: Mask, top: Mask | undefined, dims: Dims,
  frames: { front: Frame; side: Frame; top?: Frame },
): Uint8Array {
  const out = new Uint8Array(dims.nx * dims.ny * dims.nz);
  forEachVoxel(dims, (i, j, k) => {
    const f = frames.front, s = frames.side;
    const inFront = refInside(front, f.x + refPixel(i, dims.nx, f.w), f.y + refPixel(dims.ny - 1 - j, dims.ny, f.h));
    const inSide = refInside(side, s.x + refPixel(dims.nz - 1 - k, dims.nz, s.w), s.y + refPixel(dims.ny - 1 - j, dims.ny, s.h));
    let inTop = true;
    if (top && frames.top) {
      const t = frames.top;
      inTop = refInside(top, t.x + refPixel(i, dims.nx, t.w), t.y + refPixel(k, dims.nz, t.h));
    }
    out[voxelIndex(i, j, k, dims)] = inFront && inSide && inTop ? 1 : 0;
  });
  return out;
}

// ---------------------------------------------------------------- generators
const maskArb = fc
  .record({ w: fc.integer({ min: 1, max: 6 }), h: fc.integer({ min: 1, max: 6 }) })
  .chain(({ w, h }) =>
    fc.array(fc.boolean(), { minLength: w * h, maxLength: w * h }).map((bits): Mask => {
      const data = Uint8Array.from(bits, (b) => (b ? 1 : 0));
      data[0] = 1;
      return { width: w, height: h, data };
    }),
  );
const dimsArb = fc.record({
  nx: fc.integer({ min: 1, max: 6 }),
  ny: fc.integer({ min: 1, max: 6 }),
  nz: fc.integer({ min: 1, max: 6 }),
});
const frameArb = fc.record({
  x: fc.integer({ min: -2, max: 3 }),
  y: fc.integer({ min: -2, max: 3 }),
  w: fc.integer({ min: 1, max: 9 }),
  h: fc.integer({ min: 1, max: 9 }),
});
const optFrame = fc.option(frameArb, { nil: undefined });

describe('strict hull equals the independent reference (R5.1, R5.2)', () => {
  it('property: random masks, resolutions and frames, with and without a top view', () => {
    fc.assert(
      fc.property(maskArb, maskArb, fc.option(maskArb, { nil: undefined }), dimsArb, optFrame, optFrame, optFrame,
        (front, side, top, dims, ff, sf, tf) => {
          const frames = {
            front: ff ?? refBox(front),
            side: sf ?? refBox(side),
            ...(top ? { top: tf ?? refBox(top) } : {}),
          };
          const result = hull(front, side, top, dims, {
            frames: { ...(ff ? { front: ff } : {}), ...(sf ? { side: sf } : {}), ...(top && tf ? { top: tf } : {}) },
          });
          const expected = referenceOccupancy(front, side, top, dims, frames);
          expect(Array.from(result.occupancy)).toEqual(Array.from(expected));
          expect(result.count).toBe(expected.reduce((a, b) => a + b, 0));
        }),
      { numRuns: 300 },
    );
  });

  it('a frame that extends outside the image treats those voxels as outside the mask', () => {
    // 4x4 full masks. The front frame starts 2 pixels left of the image, so cells map to cols -2..5.
    const full4 = validateMask({ width: 4, height: 4, data: new Uint8Array(16).fill(1) });
    const r = hull(full4, full4, undefined, { nx: 8, ny: 4, nz: 4 }, { frames: { front: { x: -2, y: 0, w: 8, h: 4 } } });
    expect(r.count).toBe(4 * 4 * 4);
    forEachVoxel(r.dims, (i, j, k) => expect(at(r, i, j, k)).toBe(i >= 2 && i <= 5));
  });
});

describe('subset, order and determinism properties (R5.5)', () => {
  it('adding a top view never adds voxels', () => {
    fc.assert(
      fc.property(maskArb, maskArb, maskArb, dimsArb, (front, side, top, dims) => {
        const two = hull(front, side, undefined, dims);
        const three = hull(front, side, top, dims);
        for (let n = 0; n < two.occupancy.length; n++) expect(three.occupancy[n]! <= two.occupancy[n]!).toBe(true);
        expect(three.count).toBeLessThanOrEqual(two.count);
      }),
      { numRuns: 100 },
    );
  });

  it('the order views are supplied in does not change occupancy', () => {
    fc.assert(
      fc.property(maskArb, maskArb, maskArb, dimsArb, fc.integer({ min: 0, max: 5 }), (front, side, top, dims, perm) => {
        const entries: Array<{ view: string; mask: RawMask }> = [
          { view: 'front', mask: front }, { view: 'left', mask: side }, { view: 'top', mask: top },
        ];
        const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
        const shuffled = orders[perm]!.map((n) => entries[n]!);
        const a = reconstructHull(validateViews(parseViewList(entries)), { dims });
        const b = reconstructHull(validateViews(parseViewList(shuffled)), { dims });
        expect(Array.from(b.occupancy)).toEqual(Array.from(a.occupancy));
      }),
      { numRuns: 60 },
    );
  });

  it('a right-side view of the mirrored mask gives the same occupancy as the left-side view', () => {
    fc.assert(
      fc.property(maskArb, maskArb, dimsArb, (front, side, dims) => {
        const left = reconstructHull(validateViews({ front, side: { camera: 'left', mask: side } }, { twoViewMode: true }), { dims });
        const right = reconstructHull(validateViews({ front, side: { camera: 'right', mask: mirrorHorizontal(side) } }, { twoViewMode: true }), { dims });
        expect(Array.from(right.occupancy)).toEqual(Array.from(left.occupancy));
      }),
      { numRuns: 60 },
    );
  });

  it('identical inputs give identical results, twice', () => {
    const m = steppedMasks();
    const a = hull(m.front, m.side, m.top);
    const b = hull(m.front, m.side, m.top);
    expect(Array.from(b.occupancy)).toEqual(Array.from(a.occupancy));
    expect(b.size).toEqual(a.size);
  });

  it('occupancy is identical for any positive depth D; only the physical size changes (R4.4)', () => {
    const m = steppedMasks();
    const base = hull(m.front, m.side, m.top);
    fc.assert(
      fc.property(fc.double({ min: 0.05, max: 30, noNaN: true }), (D) => {
        const r = hull(m.front, m.side, m.top, D8, { depth: D });
        expect(Array.from(r.occupancy)).toEqual(Array.from(base.occupancy));
        expect(r.size.D).toBe(D);
        expect(r.size.W).toBe(base.size.W);
        expect(r.size.H).toBe(base.size.H);
      }),
      { numRuns: 40 },
    );
  });
});

describe('reported views, constraint level and ambiguity note (R5.3, R5.4)', () => {
  const m = steppedMasks();

  it('front + side (two-view mode) lists the views and carries the two-view warning, with no error', () => {
    const r = hull(m.front, m.side);
    expect(r.viewsUsed).toEqual(['front', 'side']);
    expect(r.constraint).toBe('two-view');
    expect(r.warnings[0]).toBe(TWO_VIEW_WARNING);
    expect(r.warnings[0]).toContain('too big');
    expect(r.warnings[0]).toContain('strips');
    expect(r.warnings[0]).toContain('top view');
    expect(r.status).toBe('ok');
  });

  it('front + side + top is three-view with no two-view warning', () => {
    const r = hull(m.front, m.side, m.top);
    expect(r.viewsUsed).toEqual(['front', 'side', 'top']);
    expect(r.constraint).toBe('three-view');
    expect(r.warnings).not.toContain(TWO_VIEW_WARNING);
  });

  it('property: any valid two-view input is flagged two-view with the warning and never throws', () => {
    fc.assert(
      fc.property(maskArb, maskArb, dimsArb, (front, side, dims) => {
        const r = hull(front, side, undefined, dims);
        expect(r.constraint).toBe('two-view');
        expect(r.warnings).toContain(TWO_VIEW_WARNING);
      }),
      { numRuns: 50 },
    );
  });

  it('opposite-side and top-aspect warnings are passed through to the result', () => {
    const wide = validateMask({ width: 30, height: 10, data: new Uint8Array(300).fill(1) });
    const square = validateMask({ width: 10, height: 10, data: new Uint8Array(100).fill(1) });
    const views = validateViews({
      front: square, side: { camera: 'left', mask: square }, top: wide,
      // A triangle (col + row < 10) is a different shape from the full square. A top-half rectangle would not be:
      // the comparison crops to the tight box, so it compares shape, not framing.
      oppositeSide: validateMask({ width: 10, height: 10, data: Uint8Array.from({ length: 100 }, (_, n) => ((n % 10) + Math.floor(n / 10) < 10 ? 1 : 0)) }),
    });
    const r = reconstructHull(views, { dims: { nx: 4, ny: 4, nz: 4 } });
    expect(r.warnings.some((w) => w.includes('opposite side'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('top view'))).toBe(true);
  });

  it('rejects an invalid resolution by name', () => {
    const c = cubeMasks();
    const views = validateViews({ front: c.front, side: { camera: 'left', mask: c.side } }, { twoViewMode: true });
    for (const bad of [0, -1, 2.5, NaN, Infinity]) {
      try {
        reconstructHull(views, { dims: { nx: 4, ny: bad, nz: 4 } });
        throw new Error('expected an error');
      } catch (e) {
        expect(e).toBeInstanceOf(ReconstructionError);
        expect((e as ReconstructionError).field).toBe('ny');
      }
    }
  });
});

describe('cube fixture (R6.1)', () => {
  it('is a full 8x8x8 block with physical size 1 x 1 x 1 and extremes on every face', () => {
    const c = cubeMasks();
    const r = hull(c.front, c.side, c.top);
    expect(r.count).toBe(512);
    expect(r.size).toEqual({ W: 1, H: 1, D: 1 });
    let lo = [Infinity, Infinity, Infinity], hi = [-1, -1, -1];
    forEachVoxel(r.dims, (i, j, k) => {
      if (at(r, i, j, k)) {
        lo = [Math.min(lo[0]!, i), Math.min(lo[1]!, j), Math.min(lo[2]!, k)];
        hi = [Math.max(hi[0]!, i), Math.max(hi[1]!, j), Math.max(hi[2]!, k)];
      }
    });
    expect(lo).toEqual([0, 0, 0]);
    expect(hi).toEqual([7, 7, 7]);
  });

  it('a 6x6 silhouette inside an 8x8 image with whole-image frames is the inner 6x6x6 block (R6.6)', () => {
    const inner = validateMask({
      width: 8, height: 8,
      data: Uint8Array.from({ length: 64 }, (_, n) => {
        const c = n % 8, r = Math.floor(n / 8);
        return c >= 1 && c <= 6 && r >= 1 && r <= 6 ? 1 : 0;
      }),
    });
    const whole: Frame = { x: 0, y: 0, w: 8, h: 8 };
    const r = hull(inner, inner, inner, D8, { frames: { front: whole, side: whole, top: whole } });
    expect(r.count).toBe(216);
    forEachVoxel(r.dims, (i, j, k) =>
      expect(at(r, i, j, k)).toBe([i, j, k].every((v) => v >= 1 && v <= 6)),
    );
  });
});

describe('stepped fixture against formulas written in voxel indices (R6.2)', () => {
  const m = steppedMasks();

  it('two views: matches the formula voxel by voxel; 248 voxels', () => {
    const r = hull(m.front, m.side);
    forEachVoxel(D8, (i, j, k) => expect(at(r, i, j, k)).toBe(steppedExpectedTwoView(i, j, k)));
    expect(r.count).toBe(STEPPED_COUNT_TWO_VIEW);
  });

  it('three views: matches the formula voxel by voxel; 218 voxels', () => {
    const r = hull(m.front, m.side, m.top);
    forEachVoxel(D8, (i, j, k) => expect(at(r, i, j, k)).toBe(steppedExpectedThreeView(i, j, k)));
    expect(r.count).toBe(STEPPED_COUNT_THREE_VIEW);
  });

  it('the counts are also what a plain loop over the formulas gives', () => {
    let two = 0, three = 0;
    forEachVoxel(D8, (i, j, k) => {
      if (steppedExpectedTwoView(i, j, k)) two++;
      if (steppedExpectedThreeView(i, j, k)) three++;
    });
    expect([two, three]).toEqual([248, 218]);
  });

  it('physical size follows the frames: front 8x8 and side 8x8 give 1 x 1 x 1', () => {
    expect(hull(m.front, m.side).size).toEqual({ W: 1, H: 1, D: 1 });
  });
});

describe('named transformations each change the result exactly as expected (R6.3)', () => {
  const m = steppedMasks();
  const base2 = hull(m.front, m.side);
  const base3 = hull(m.front, m.side, m.top);

  function expectEqualsFormula(r: HullResult, f: (i: number, j: number, k: number) => boolean) {
    forEachVoxel(D8, (i, j, k) => expect(at(r, i, j, k)).toBe(f(i, j, k)));
  }
  const differs = (a: HullResult, b: HullResult) => Array.from(a.occupancy).join('') !== Array.from(b.occupancy).join('');

  it('swap front and side', () => {
    const r = hull(m.side, m.front);
    // front' = old side: inside when j < 4 or i <= 3.  side' = old front: inside when j <= u = 7 - k.
    expectEqualsFormula(r, (i, j, k) => (j < 4 || i <= 3) && j <= 7 - k);
    expect(differs(r, base2)).toBe(true);
  });

  it('mirror the front horizontally', () => {
    const r = hull(mirrorHorizontal(m.front), m.side);
    expectEqualsFormula(r, (i, j, k) => j <= 7 - i && (j < 4 || 7 - k <= 3));
    expect(differs(r, base2)).toBe(true);
  });

  it('mirror the side horizontally', () => {
    const r = hull(m.front, mirrorHorizontal(m.side));
    expectEqualsFormula(r, (i, j, k) => j <= i && (j < 4 || k <= 3));
    expect(differs(r, base2)).toBe(true);
  });

  it('flip the top vertically (three views): the notch moves to the back', () => {
    const r = hull(m.front, m.side, flipVertical(m.top));
    expectEqualsFormula(r, (i, j, k) => steppedExpectedTwoView(i, j, k) && !(i >= 6 && k <= 1));
    expect(differs(r, base3)).toBe(true);
  });
});

describe('empty intersection (R6.5)', () => {
  it('front only in the top row and side only in the bottom row: empty result and status, no throw', () => {
    const top = validateMask({ width: 4, height: 4, data: Uint8Array.from({ length: 16 }, (_, n) => (n < 4 ? 1 : 0)) });
    const bottom = validateMask({ width: 4, height: 4, data: Uint8Array.from({ length: 16 }, (_, n) => (n >= 12 ? 1 : 0)) });
    // Tight frames shrink each silhouette to a single row, so use whole-image frames to keep them apart.
    const whole: Frame = { x: 0, y: 0, w: 4, h: 4 };
    const r = hull(top, bottom, undefined, { nx: 4, ny: 4, nz: 4 }, { frames: { front: whole, side: whole } });
    expect(r.status).toBe('empty intersection');
    expect(r.count).toBe(0);
    expect(r.occupancy.every((v) => v === 0)).toBe(true);
  });
});

describe('no network during reconstruction (R1.2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('property: reconstruction never touches fetch, XMLHttpRequest, WebSocket or EventSource', () => {
    const calls: string[] = [];
    const spy = (name: string) => () => {
      calls.push(name);
      throw new Error(`network call to ${name}`);
    };
    vi.stubGlobal('fetch', spy('fetch'));
    vi.stubGlobal('XMLHttpRequest', spy('XMLHttpRequest'));
    vi.stubGlobal('WebSocket', spy('WebSocket'));
    vi.stubGlobal('EventSource', spy('EventSource'));
    fc.assert(
      fc.property(maskArb, maskArb, fc.option(maskArb, { nil: undefined }), dimsArb, (front, side, top, dims) => {
        const r = hull(front, side, top, dims);
        expect(r.occupancy.length).toBe(dims.nx * dims.ny * dims.nz);
      }),
      { numRuns: 50 },
    );
    expect(calls).toEqual([]);
  });
});
