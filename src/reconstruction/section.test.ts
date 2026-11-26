import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { reconstructSection, ASSUMED_ROUND_LABEL, SECTION_NOTE } from './section';
import { reconstructHull, voxelIndex } from './hull';
import { validateMask, type Mask } from './mask';
import { validateViews } from './views';
import { headMasks, steppedMasks } from './fixtures';
import { ReconstructionError } from './errors';
import type { Dims } from './convention';

const full = (w: number, h: number): Mask => validateMask({ width: w, height: h, data: new Uint8Array(w * h).fill(1) });
const row = (bits: number[]): Mask => validateMask({ width: bits.length, height: 1, data: bits });
const views = (front: Mask, side: Mask, top?: Mask) =>
  validateViews({ front, side: { camera: 'left', mask: side }, ...(top ? { top } : {}) }, { twoViewMode: true });
const at = (occ: Uint8Array, dims: Dims, i: number, j: number, k: number) => occ[voxelIndex(i, j, k, dims)] === 1;

describe('hand-computed rounding', () => {
  it('a 4 x 4 slice at exponent 2 loses exactly its four corners (12 of 16)', () => {
    const dims = { nx: 4, ny: 1, nz: 4 };
    const r = reconstructSection(views(full(4, 1), full(4, 1)), { dims, exponent: 2 });
    expect(r.count).toBe(12);
    for (const [i, k] of [[0, 0], [0, 3], [3, 0], [3, 3]] as const) expect(at(r.occupancy, dims, i, 0, k)).toBe(false);
    for (const [i, k] of [[1, 0], [0, 1], [1, 1], [2, 2], [3, 1]] as const) expect(at(r.occupancy, dims, i, 0, k)).toBe(true);
  });

  it('two separate front runs each get their own rounding (24 of 32)', () => {
    const dims = { nx: 9, ny: 1, nz: 4 };
    const front = row([1, 1, 1, 1, 0, 1, 1, 1, 1]);
    const r = reconstructSection(views(front, full(4, 1)), { dims, exponent: 2 });
    const hull = reconstructHull(views(front, full(4, 1)), { dims });
    expect(hull.count).toBe(32);
    expect(r.count).toBe(24);
    // Corners of both runs are cut: i = 0, 3, 5, 8 at k = 0 and k = 3.
    for (const i of [0, 3, 5, 8]) for (const k of [0, 3]) expect(at(r.occupancy, dims, i, 0, k)).toBe(false);
  });

  it('voxels exactly on the boundary are kept: exponent 1 on a 4 x 4 slice keeps 12 of 16', () => {
    // u and w are each 0.25 or 0.75. Sums: 0.5, 1.0, 1.0, 1.5. The two sums of exactly 1 sit on the boundary.
    const dims = { nx: 4, ny: 1, nz: 4 };
    const r = reconstructSection(views(full(4, 1), full(4, 1)), { dims, exponent: 1 });
    expect(r.count).toBe(12);
    // The four voxels with u = w = 0.75 (sum 1.5) are the ones cut.
    for (const [i, k] of [[0, 0], [0, 3], [3, 0], [3, 3]] as const) expect(at(r.occupancy, dims, i, 0, k)).toBe(false);
    // (i = 0, k = 1) has u = 0.75 and w = 0.25: exactly on the boundary, so it stays.
    expect(at(r.occupancy, dims, 0, 0, 1)).toBe(true);
  });

  it('a one-cell run is always kept', () => {
    const dims = { nx: 1, ny: 1, nz: 1 };
    expect(reconstructSection(views(full(1, 1), full(1, 1)), { dims, exponent: 2 }).count).toBe(1);
  });
});

describe('ellipse inequality at exponent 2 on single-run slices (R10.2)', () => {
  it('property: occupancy equals an independently written ellipse test', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 4 }), fc.integer({ min: 1, max: 9 }),
        (nx, ny, nz) => {
          const dims = { nx, ny, nz };
          const r = reconstructSection(views(full(nx, ny), full(nz, ny)), { dims, exponent: 2 });
          for (let j = 0; j < ny; j++)
            for (let k = 0; k < nz; k++)
              for (let i = 0; i < nx; i++) {
                const u = (2 * i - (nx - 1)) / nx;
                const w = (2 * k - (nz - 1)) / nz;
                expect(at(r.occupancy, dims, i, j, k)).toBe(u * u + w * w <= 1 + 1e-9);
              }
        },
      ),
      { numRuns: 80 },
    );
  });
});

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
  nx: fc.integer({ min: 1, max: 7 }), ny: fc.integer({ min: 1, max: 7 }), nz: fc.integer({ min: 1, max: 7 }),
});

describe('relation to the strict hull (R10.1, R10.4)', () => {
  it('property: the assumed section is always a subset of the strict hull', () => {
    fc.assert(
      fc.property(maskArb, maskArb, fc.option(maskArb, { nil: undefined }), dimsArb, fc.double({ min: 1, max: 12, noNaN: true }),
        (front, side, top, dims, exponent) => {
          const v = views(front, side, top);
          const hull = reconstructHull(v, { dims });
          const sec = reconstructSection(v, { dims, exponent });
          for (let n = 0; n < hull.occupancy.length; n++) expect(sec.occupancy[n]! <= hull.occupancy[n]!).toBe(true);
          expect(sec.count).toBeLessThanOrEqual(hull.count);
        }),
      { numRuns: 150 },
    );
  });

  it('property: a larger exponent never removes voxels', () => {
    fc.assert(
      fc.property(maskArb, maskArb, dimsArb, fc.double({ min: 1, max: 6, noNaN: true }), fc.double({ min: 0, max: 6, noNaN: true }),
        (front, side, dims, n1, extra) => {
          const v = views(front, side);
          const a = reconstructSection(v, { dims, exponent: n1 });
          const b = reconstructSection(v, { dims, exponent: n1 + extra });
          for (let n = 0; n < a.occupancy.length; n++) expect(a.occupancy[n]! <= b.occupancy[n]!).toBe(true);
        }),
      { numRuns: 100 },
    );
  });

  it('property: at a very large exponent it equals the strict hull on small inputs', () => {
    fc.assert(
      fc.property(maskArb, maskArb, fc.option(maskArb, { nil: undefined }), dimsArb, (front, side, top, dims) => {
        const v = views(front, side, top);
        const hull = reconstructHull(v, { dims });
        const sec = reconstructSection(v, { dims, exponent: 1000 });
        expect(Array.from(sec.occupancy)).toEqual(Array.from(hull.occupancy));
      }),
      { numRuns: 100 },
    );
  });

  it('on the head at 64^3, exponent 1000 equals the strict hull and exponent 2 is smaller', () => {
    const m = headMasks();
    const v = views(m.front, m.side);
    const dims = { nx: 64, ny: 64, nz: 64 };
    const hull = reconstructHull(v, { dims });
    expect(reconstructSection(v, { dims, exponent: 1000 }).count).toBe(hull.count);
    expect(reconstructSection(v, { dims, exponent: 2 }).count).toBeLessThan(hull.count);
  });

  it('the stepped fixture rounds too, and a top view still applies afterwards', () => {
    const m = steppedMasks();
    const dims = { nx: 8, ny: 8, nz: 8 };
    const two = reconstructSection(views(m.front, m.side), { dims, exponent: 2 });
    const three = reconstructSection(views(m.front, m.side, m.top), { dims, exponent: 2 });
    expect(two.count).toBeLessThan(248);
    expect(three.count).toBeLessThanOrEqual(two.count);
  });
});

describe('labeling and input checks (R10.3)', () => {
  it('results are labeled as an assumed round section and carry the note', () => {
    const r = reconstructSection(views(full(4, 4), full(4, 4)), { dims: { nx: 4, ny: 4, nz: 4 }, exponent: 2 });
    expect(r.assumption).toBe(ASSUMED_ROUND_LABEL);
    expect(r.assumption).toBe('assumed round section');
    expect(r.notes).toContain(SECTION_NOTE);
    expect(r.exponent).toBe(2);
  });

  it('the strict hull is never labeled or changed by this module', () => {
    const v = views(full(4, 4), full(4, 4));
    const h = reconstructHull(v, { dims: { nx: 4, ny: 4, nz: 4 } });
    expect('assumption' in h).toBe(false);
    expect(h.notes).not.toContain(SECTION_NOTE);
  });

  it('rejects an invalid exponent and names it', () => {
    const v = views(full(2, 2), full(2, 2));
    for (const bad of [0, -1, NaN, Infinity, 0.5, '2', null]) {
      try {
        reconstructSection(v, { dims: { nx: 2, ny: 2, nz: 2 }, exponent: bad as number });
        throw new Error('expected an error');
      } catch (e) {
        expect(e).toBeInstanceOf(ReconstructionError);
        expect((e as ReconstructionError).field).toBe('exponent');
      }
    }
  });

  it('is deterministic', () => {
    const m = headMasks();
    const v = views(m.front, m.side);
    const dims = { nx: 24, ny: 24, nz: 24 };
    const a = reconstructSection(v, { dims, exponent: 3 });
    const b = reconstructSection(v, { dims, exponent: 3 });
    expect(Array.from(b.occupancy)).toEqual(Array.from(a.occupancy));
  });
});
