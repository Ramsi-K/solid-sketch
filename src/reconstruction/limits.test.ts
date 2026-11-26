import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import {
  LIMITS,
  LimitError,
  assertTriangleBudget,
  assertVoxelBudget,
  countExposedFaces,
  triangleCountFor,
  voxelCount,
} from './limits';
import { reconstructHull } from './hull';
import { reconstructSection } from './section';
import { validateMask, type Mask } from './mask';
import { validateViews } from './views';
import type { Dims } from './convention';

const full = (w: number, h: number): Mask => validateMask({ width: w, height: h, data: new Uint8Array(w * h).fill(1) });
const fullViews = () => validateViews({ front: full(4, 4), side: { camera: 'left', mask: full(4, 4) } }, { twoViewMode: true });
const idx = (i: number, j: number, k: number, d: Dims) => (j * d.nz + k) * d.nx + i;

describe('voxel cap (R7.3)', () => {
  it('the default cap is 256^3 = 16,777,216 voxels', () => {
    expect(LIMITS.maxVoxels).toBe(256 * 256 * 256);
    expect(voxelCount({ nx: 256, ny: 256, nz: 256 })).toBe(LIMITS.maxVoxels);
  });

  it('at the cap is allowed; one more voxel layer is not, and the message states limit and request', () => {
    expect(() => assertVoxelBudget({ nx: 256, ny: 256, nz: 256 })).not.toThrow();
    try {
      assertVoxelBudget({ nx: 257, ny: 256, nz: 256 });
      throw new Error('expected an error');
    } catch (e) {
      expect(e).toBeInstanceOf(LimitError);
      const err = e as LimitError;
      expect(err.code).toBe('voxel-cap');
      expect(err.limit).toBe(16_777_216);
      expect(err.requested).toBe(257 * 256 * 256);
      expect(err.message).toContain('257 x 256 x 256');
      expect(err.message).toContain('16,777,216');
      expect(err.message).toContain('16,842,752');
    }
  });

  it('an absurd resolution is rejected, including one whose product is not a finite number', () => {
    expect(() => assertVoxelBudget({ nx: 1e9, ny: 1e9, nz: 1e9 })).toThrow(LimitError);
    expect(() => assertVoxelBudget({ nx: 1e200, ny: 1e200, nz: 1e200 })).toThrow(LimitError);
  });

  it('property: with a small cap, resolutions above it error and resolutions at or below it pass', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 1500 }),
        (nx, ny, nz, cap) => {
          const limits = { maxVoxels: cap, maxTriangles: 1e9 };
          const run = () => assertVoxelBudget({ nx, ny, nz }, limits);
          if (nx * ny * nz > cap) expect(run).toThrow(LimitError);
          else expect(run).not.toThrow();
        }),
    );
  });
});

describe('hull and section refuse an oversized request before allocating the volume', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hull: errors with a LimitError and constructs no typed array as large as the volume, of any kind', () => {
    // Build the inputs first: the spy must see only what the hull itself allocates.
    const views = fullViews();
    // Spy on every typed array class the hull could use, so moving the check after any table fails this.
    const made: number[] = [];
    const spyOn = (name: 'Uint8Array' | 'Int32Array' | 'Float32Array' | 'Uint32Array') => {
      const Real = globalThis[name] as unknown as new (...a: unknown[]) => { length: number };
      class Spy extends (Real as new (...a: unknown[]) => object) {
        constructor(...args: unknown[]) {
          super(...args);
          made.push((this as unknown as { length: number }).length);
        }
      }
      vi.stubGlobal(name, Spy);
    };
    for (const n of ['Uint8Array', 'Int32Array', 'Float32Array', 'Uint32Array'] as const) spyOn(n);
    const limits = { maxVoxels: 1000, maxTriangles: 1e9 };
    expect(() => reconstructHull(views, { dims: { nx: 11, ny: 11, nz: 11 }, limits })).toThrow(LimitError);
    expect(Math.max(0, ...made)).toBeLessThan(11);
  });

  it('hull: a huge single axis is rejected before its lookup table is built', () => {
    // 1e9 on one axis would need a 4 GB table if the check ran after it.
    expect(() => reconstructHull(fullViews(), { dims: { nx: 1e9, ny: 1, nz: 1 } })).toThrow(LimitError);
  });

  it('section: the same cap applies through the hull', () => {
    const views = fullViews();
    const limits = { maxVoxels: 1000, maxTriangles: 1e9 };
    expect(() => reconstructSection(views, { dims: { nx: 11, ny: 11, nz: 11 }, exponent: 2, limits })).toThrow(LimitError);
  });

  it('at the real cap a full box still reconstructs (256^3 full box, one solid block)', () => {
    const dims = { nx: 256, ny: 256, nz: 256 };
    const r = reconstructHull(fullViews(), { dims });
    expect(r.count).toBe(256 ** 3);
    expect(r.occupancy.length).toBe(256 ** 3);
  });

  it('one over the cap is rejected by the real default limits', () => {
    expect(() => reconstructHull(fullViews(), { dims: { nx: 257, ny: 256, nz: 256 } })).toThrow(/16,842,752 voxels/);
  });
});

/** Independent reference: for every voxel and each of six directions, check the neighbour. */
function referenceFaces(occ: Uint8Array, d: Dims): number {
  let n = 0;
  const at = (i: number, j: number, k: number) =>
    i >= 0 && j >= 0 && k >= 0 && i < d.nx && j < d.ny && k < d.nz && occ[idx(i, j, k, d)] === 1;
  for (let k = 0; k < d.nz; k++) for (let j = 0; j < d.ny; j++) for (let i = 0; i < d.nx; i++) {
    if (!at(i, j, k)) continue;
    for (const [a, b, c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const) if (!at(i + a, j + b, k + c)) n++;
  }
  return n;
}

describe('exposed faces and the triangle cap (R7.2, R7.4)', () => {
  it('hand counts: one voxel has 6, two neighbours 10, a 2x2x2 block 24, nothing 0', () => {
    const one = new Uint8Array(27); one[idx(1, 1, 1, { nx: 3, ny: 3, nz: 3 })] = 1;
    expect(countExposedFaces(one, { nx: 3, ny: 3, nz: 3 })).toBe(6);
    const two = new Uint8Array(27); two[idx(0, 0, 0, { nx: 3, ny: 3, nz: 3 })] = 1; two[idx(1, 0, 0, { nx: 3, ny: 3, nz: 3 })] = 1;
    expect(countExposedFaces(two, { nx: 3, ny: 3, nz: 3 })).toBe(10);
    expect(countExposedFaces(new Uint8Array(8).fill(1), { nx: 2, ny: 2, nz: 2 })).toBe(24);
    expect(countExposedFaces(new Uint8Array(27), { nx: 3, ny: 3, nz: 3 })).toBe(0);
  });

  it('a full n x n x n box exposes 6 n^2 faces, so 12 n^2 triangles (one quad per voxel face, not merged)', () => {
    for (const n of [1, 2, 5, 16]) {
      expect(countExposedFaces(new Uint8Array(n ** 3).fill(1), { nx: n, ny: n, nz: n })).toBe(6 * n * n);
      expect(triangleCountFor(new Uint8Array(n ** 3).fill(1), { nx: n, ny: n, nz: n })).toBe(12 * n * n);
    }
  });

  it('property: equals the independent reference on random occupancy, including non-cubic grids', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 6 }),
        fc.array(fc.boolean(), { minLength: 216, maxLength: 216 }),
        (nx, ny, nz, bits) => {
          const d = { nx, ny, nz };
          const occ = Uint8Array.from(bits.slice(0, nx * ny * nz), (b) => (b ? 1 : 0));
          expect(countExposedFaces(occ, d)).toBe(referenceFaces(occ, d));
        }),
      { numRuns: 150 },
    );
  });

  it('a checkerboard of side n (n even) exposes 3 n^3 faces: every face of every filled voxel', () => {
    const n = 8;
    const d = { nx: n, ny: n, nz: n };
    const occ = new Uint8Array(n ** 3);
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) occ[idx(i, j, k, d)] = (i + j + k) % 2 === 0 ? 1 : 0;
    expect(countExposedFaces(occ, d)).toBe(3 * n ** 3);
    expect(triangleCountFor(occ, d)).toBe(6 * n ** 3);
  });

  it('a checkerboard under the voxel cap is rejected by the triangle cap, with limit and count in the message', () => {
    const n = 256; // exactly at the voxel cap
    const d = { nx: n, ny: n, nz: n };
    const occ = new Uint8Array(n ** 3);
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) occ[idx(i, j, k, d)] = (i + j + k) % 2 === 0 ? 1 : 0;
    try {
      assertTriangleBudget(occ, d);
      throw new Error('expected an error');
    } catch (e) {
      expect(e).toBeInstanceOf(LimitError);
      const err = e as LimitError;
      expect(err.code).toBe('triangle-cap');
      expect(err.limit).toBe(1_200_000);
      expect(err.requested).toBe(6 * n ** 3);
      expect(err.message).toContain('1,200,000');
      expect(err.message).toContain('100,663,296');
    }
  });

  it('a shape at or under the triangle cap passes and returns its triangle count', () => {
    const d = { nx: 4, ny: 4, nz: 4 };
    const occ = new Uint8Array(64).fill(1);
    expect(assertTriangleBudget(occ, d)).toBe(2 * 6 * 16);
    expect(() => assertTriangleBudget(occ, d, { maxVoxels: 1e9, maxTriangles: 192 })).not.toThrow();
    expect(() => assertTriangleBudget(occ, d, { maxVoxels: 1e9, maxTriangles: 191 })).toThrow(LimitError);
  });
});
