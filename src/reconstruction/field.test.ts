import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { extractSurfaceNets } from './distance';
import { BORDER_OUTSIDE, MAX_SIGMA_VOXELS, gaussianSmooth, sigmasFor, signedDistance3D, smoothedField, spacingOf } from './field';
import { allFiniteAndInRange, edgeReport, signedVolume } from './meshCheck';
import { ReconstructionError } from './errors';
import { LimitError } from './limits';
import type { Dims, Size } from './convention';

const padded = (d: Dims) => ({ sx: d.nx + 2, sy: d.ny + 2, sz: d.nz + 2 });
const occIndex = (i: number, j: number, k: number, d: Dims) => (j * d.nz + k) * d.nx + i;
const padIndex = (i: number, j: number, k: number, d: Dims) => ((k + 1) * (d.ny + 2) + (j + 1)) * (d.nx + 2) + i + 1;

/** Occupancy of a ball: voxel centers within `radius` (in model units) of the box center. */
function ball(dims: Dims, size: Size, radius: number): Uint8Array {
  const sp = spacingOf(dims, size);
  const occ = new Uint8Array(dims.nx * dims.ny * dims.nz);
  for (let k = 0; k < dims.nz; k++) for (let j = 0; j < dims.ny; j++) for (let i = 0; i < dims.nx; i++) {
    const x = (i + 0.5 - dims.nx / 2) * sp.x, y = (j + 0.5 - dims.ny / 2) * sp.y, z = (k + 0.5 - dims.nz / 2) * sp.z;
    occ[occIndex(i, j, k, dims)] = Math.hypot(x, y, z) <= radius ? 1 : 0;
  }
  return occ;
}

const arbDims = fc.record({ nx: fc.integer({ min: 2, max: 6 }), ny: fc.integer({ min: 2, max: 6 }), nz: fc.integer({ min: 2, max: 6 }) });
const arbSize = fc.record({ W: fc.double({ min: 0.3, max: 2, noNaN: true }), H: fc.double({ min: 0.3, max: 2, noNaN: true }), D: fc.double({ min: 0.3, max: 2, noNaN: true }) });
const arbOcc = (d: Dims) => fc.array(fc.boolean(), { minLength: d.nx * d.ny * d.nz, maxLength: d.nx * d.ny * d.nz }).map((a) => Uint8Array.from(a, (b) => (b ? 1 : 0)));

describe('signedDistance3D', () => {
  it('equals the brute-force nearest-center distance on random grids and anisotropic sizes (exact)', () => {
    fc.assert(fc.property(arbDims, arbSize, fc.integer(), (dims, size, seed) => {
      // deterministic occupancy from the seed, at least one voxel inside
      let s = seed >>> 0;
      const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
      const occ = new Uint8Array(dims.nx * dims.ny * dims.nz).map(() => (rnd() < 0.4 ? 1 : 0));
      occ[Math.floor(rnd() * occ.length)] = 1;
      const field = signedDistance3D(occ, dims, size);
      const { sx, sy, sz } = padded(dims);
      const sp = spacingOf(dims, size);
      const isIn = (a: number, b: number, c: number) => {
        const i = a - 1, j = b - 1, k = c - 1;
        return i >= 0 && j >= 0 && k >= 0 && i < dims.nx && j < dims.ny && k < dims.nz && occ[occIndex(i, j, k, dims)] === 1;
      };
      for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
        const here = isIn(a, b, c);
        let best = Infinity;
        for (let c2 = 0; c2 < sz; c2++) for (let b2 = 0; b2 < sy; b2++) for (let a2 = 0; a2 < sx; a2++) {
          if (isIn(a2, b2, c2) === here) continue;
          best = Math.min(best, Math.hypot((a - a2) * sp.x, (b - b2) * sp.y, (c - c2) * sp.z));
        }
        const got = field[(c * sy + b) * sx + a]!;
        expect(Math.abs(got - (here ? -best : best))).toBeLessThanOrEqual(1e-5 * (1 + best));
      }
    }), { numRuns: 60 });
  });

  it('gives a ball the distance to the sphere of its nearest outside or inside center (concentric shells)', () => {
    // On an isotropic grid, voxel centers on concentric shells around the center: the distance of an outside center
    // to the ball is its radius minus the radius of the outermost inside center on the same ray (grid rays only).
    const dims = { nx: 31, ny: 31, nz: 31 };
    const size = { W: 1, H: 1, D: 1 };
    const sp = spacingOf(dims, size);
    const R = 0.3;
    const occ = ball(dims, size, R);
    const field = signedDistance3D(occ, dims, size);
    // along the +x axis through the center voxel (i = 15), the nearest other-class center is at distance
    // (i-th step) from the last inside center, along that axis or off it; it is never farther than the axis step
    for (let i = 16; i < 31; i++) {
      const r = (i - 15) * sp.x;
      const got = field[padIndex(i, 15, 15, dims)]!;
      if (r > R) {
        expect(got).toBeGreaterThan(0);
        expect(got).toBeLessThanOrEqual(r - (Math.floor(R / sp.x) * sp.x) + 1e-6); // not farther than the axis neighbor
        expect(got).toBeGreaterThanOrEqual(r - R - 1e-6); // not nearer than the continuous sphere
      } else {
        expect(got).toBeLessThan(0);
      }
    }
  });

  it('is positive exactly outside, negative exactly inside, and a single voxel gives its spacing', () => {
    const dims = { nx: 5, ny: 5, nz: 5 };
    const size = { W: 5, H: 10, D: 15 }; // spacing 1, 2, 3
    const occ = new Uint8Array(125);
    occ[occIndex(2, 2, 2, dims)] = 1;
    const f = signedDistance3D(occ, dims, size);
    expect(f[padIndex(2, 2, 2, dims)]).toBeCloseTo(-1, 6); // nearest other-class center is the x neighbor
    expect(f[padIndex(3, 2, 2, dims)]).toBeCloseTo(1, 6);
    expect(f[padIndex(2, 3, 2, dims)]).toBeCloseTo(2, 6);
    expect(f[padIndex(2, 2, 3, dims)]).toBeCloseTo(3, 6);
    expect(f[padIndex(3, 3, 2, dims)]).toBeCloseTo(Math.hypot(1, 2), 6);
  });

  it('returns the constant diagonal when nothing is inside, and refuses bad input before allocating', () => {
    const dims = { nx: 3, ny: 3, nz: 3 };
    const f = signedDistance3D(new Uint8Array(27), dims, { W: 1, H: 1, D: 1 });
    expect(new Set(f).size).toBe(1);
    expect(f[0]).toBeGreaterThan(0);
    expect(() => signedDistance3D(new Uint8Array(26), dims, { W: 1, H: 1, D: 1 })).toThrow(ReconstructionError);
    expect(() => signedDistance3D(new Uint8Array(27), dims, { W: 0, H: 1, D: 1 })).toThrow(ReconstructionError);
    expect(() => signedDistance3D(new Uint8Array(27), dims, { W: 1, H: 1, D: 1 }, { maxVoxels: 10, maxTriangles: 10 })).toThrow(LimitError);
  });
});

describe('sigmasFor', () => {
  it('physical: sigma per axis is radius over spacing, proportional to 1 / spacing', () => {
    fc.assert(fc.property(arbDims, arbSize, fc.double({ min: 0.001, max: 0.05, noNaN: true }), (dims, size, radius) => {
      const sp = spacingOf(dims, size);
      const s = sigmasFor({ kind: 'physical', radius }, sp);
      expect(s.x).toBeCloseTo(radius / sp.x, 9);
      expect(s.y).toBeCloseTo(radius / sp.y, 9);
      expect(s.z).toBeCloseTo(radius / sp.z, 9);
      // doubling the resolution on every axis halves the spacing and doubles the sigma
      const s2 = sigmasFor({ kind: 'physical', radius }, spacingOf({ nx: 2 * dims.nx, ny: 2 * dims.ny, nz: 2 * dims.nz }, size));
      expect(s2.x / s.x).toBeCloseTo(2, 9);
      expect(s2.y / s.y).toBeCloseTo(2, 9);
      expect(s2.z / s.z).toBeCloseTo(2, 9);
    }));
  });
  it('voxel-relative: the same sigma on every axis at every resolution', () => {
    fc.assert(fc.property(arbDims, arbSize, fc.double({ min: 0, max: 3, noNaN: true }), (dims, size, radius) => {
      expect(sigmasFor({ kind: 'voxels', radius }, spacingOf(dims, size))).toEqual({ x: radius, y: radius, z: radius });
    }));
  });
  it('rejects a negative or non-finite radius', () => {
    const sp = { x: 1, y: 1, z: 1 };
    for (const radius of [-1, NaN, Infinity]) {
      expect(() => sigmasFor({ kind: 'physical', radius }, sp)).toThrow(ReconstructionError);
      expect(() => sigmasFor({ kind: 'voxels', radius }, sp)).toThrow(ReconstructionError);
    }
  });
});

describe('gaussianSmooth', () => {
  it('leaves a constant field constant', () => {
    fc.assert(fc.property(arbDims, fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: 0, max: 3, noNaN: true }), (dims, value, sigma) => {
      const { sx, sy, sz } = padded(dims);
      const f = new Float32Array(sx * sy * sz).fill(value);
      const expected = f[0]!;
      gaussianSmooth(f, sx, sy, sz, { x: sigma, y: sigma / 2, z: sigma * 1.5 });
      for (const v of f) expect(Math.abs(v - expected)).toBeLessThanOrEqual(1e-5 * (1 + Math.abs(expected)));
    }));
  });
  it('keeps the mean of an impulse (kernel sums to one) away from the edges, and is symmetric', () => {
    const n = 21;
    const f = new Float32Array(n * n * n);
    f[(10 * n + 10) * n + 10] = 1;
    gaussianSmooth(f, n, n, n, { x: 1, y: 1.5, z: 0.5 });
    let sum = 0;
    for (const v of f) sum += v;
    expect(sum).toBeCloseTo(1, 5);
    expect(f[(10 * n + 10) * n + 9]).toBeCloseTo(f[(10 * n + 10) * n + 11]!, 7);
    expect(f[(10 * n + 8) * n + 10]).toBeCloseTo(f[(10 * n + 12) * n + 10]!, 7);
  });
  it('rejects a sigma that is negative, not finite or above the cap', () => {
    const f = new Float32Array(27);
    for (const s of [-0.1, NaN, MAX_SIGMA_VOXELS + 1]) expect(() => gaussianSmooth(f, 3, 3, 3, { x: s, y: 0, z: 0 })).toThrow(ReconstructionError);
  });
});

describe('smoothedField', () => {
  it('with radius 0 the inside set equals the occupancy, and the outermost layer is outside', () => {
    fc.assert(fc.property(arbDims, arbSize, fc.integer(), (dims, size, seed) => {
      let s = seed >>> 0;
      const occ = new Uint8Array(dims.nx * dims.ny * dims.nz).map(() => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32 < 0.5 ? 1 : 0));
      for (const kind of ['physical', 'voxels'] as const) {
        const { field } = smoothedField(occ, dims, size, { kind, radius: 0 });
        const { sx, sy, sz } = padded(dims);
        for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
          const v = field[(c * sy + b) * sx + a]!;
          const i = a - 1, j = b - 1, k = c - 1;
          const inside = i >= 0 && j >= 0 && k >= 0 && i < dims.nx && j < dims.ny && k < dims.nz && occ[occIndex(i, j, k, dims)] === 1;
          expect(v < 0).toBe(inside);
          if (a === 0 || b === 0 || c === 0 || a === sx - 1 || b === sy - 1 || c === sz - 1) expect(v).toBeGreaterThanOrEqual(BORDER_OUTSIDE);
        }
      }
    }));
  });
  it('forces the outermost layer outside after smoothing even when the shape fills the box', () => {
    const dims = { nx: 6, ny: 6, nz: 6 };
    const { field } = smoothedField(new Uint8Array(216).fill(1), dims, { W: 1, H: 1, D: 1 }, { kind: 'voxels', radius: 2 });
    const mesh = extractSurfaceNets(field, dims, { W: 1, H: 1, D: 1 });
    expect(mesh.triangleCount).toBeGreaterThan(0);
    expect(edgeReport(mesh).watertight).toBe(true);
  });
  it('is deterministic', () => {
    const dims = { nx: 12, ny: 10, nz: 8 }, size = { W: 1.2, H: 1, D: 0.7 };
    const occ = ball(dims, size, 0.3);
    const a = smoothedField(occ, dims, size, { kind: 'physical', radius: 0.02 }).field;
    const b = smoothedField(occ, dims, size, { kind: 'physical', radius: 0.02 }).field;
    expect(Buffer.from(a.buffer)).toEqual(Buffer.from(b.buffer));
  });
});

describe('extraction from a generated field (S2)', () => {
  it('every mesh is finite, watertight with valid indices and consistently wound, for random occupancy and either setting', () => {
    fc.assert(fc.property(arbDims, arbSize, fc.integer(), fc.constantFrom('physical', 'voxels'), fc.double({ min: 0, max: 1.5, noNaN: true }), (dims, size, seed, kind, radius) => {
      let s = seed >>> 0;
      const occ = new Uint8Array(dims.nx * dims.ny * dims.nz).map(() => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32 < 0.5 ? 1 : 0));
      const r = kind === 'physical' ? radius * Math.min(size.W / dims.nx, size.H / dims.ny, size.D / dims.nz) : radius;
      const { field } = smoothedField(occ, dims, size, { kind, radius: r });
      const mesh = extractSurfaceNets(field, dims, size);
      expect(allFiniteAndInRange(mesh)).toBe(true);
      const report = edgeReport(mesh);
      expect(report.unbalanced).toBe(0);
      // Random noise can pinch the surface (an edge shared by four triangles), which this extractor does not prevent;
      // it is then watertight but not manifold. The shape tests below check manifold.
      for (const i of mesh.indices) expect(i).toBeLessThan(mesh.vertexCount);
      if (mesh.triangleCount > 0) expect(signedVolume(mesh)).toBeGreaterThan(0);
    }), { numRuns: 80 });
  });

  it('a ball of radius R stays a sphere of radius R within one voxel, smoothed or not, on an anisotropic grid', () => {
    fc.assert(fc.property(fc.double({ min: 0.18, max: 0.32, noNaN: true }), fc.constantFrom(0, 0.5, 1, 1.5), fc.constantFrom('physical', 'voxels'), (R, voxelRadius, kind) => {
      const dims = { nx: 28, ny: 28, nz: 28 }, size = { W: 0.9, H: 1, D: 1.2 };
      const sp = spacingOf(dims, size);
      const radius = kind === 'voxels' ? voxelRadius : voxelRadius * sp.y;
      const { field } = smoothedField(ball(dims, size, R), dims, size, { kind, radius });
      const mesh = extractSurfaceNets(field, dims, size);
      const worstVoxel = Math.max(sp.x, sp.y, sp.z);
      for (let v = 0; v < mesh.vertexCount; v++) {
        const r = Math.hypot(mesh.positions[3 * v]!, mesh.positions[3 * v + 1]!, mesh.positions[3 * v + 2]!);
        // the ball is cut at voxel centers; the surface lies within one voxel of the continuous sphere
        expect(Math.abs(r - R)).toBeLessThanOrEqual(worstVoxel);
      }
      expect(edgeReport(mesh).manifold).toBe(true);
    }), { numRuns: 30 });
  });

  it('concentric balls give nested surfaces: a larger ball encloses a smaller one at every vertex', () => {
    const dims = { nx: 32, ny: 32, nz: 32 }, size = { W: 1, H: 1, D: 1 };
    const radial = (R: number) => {
      const { field } = smoothedField(ball(dims, size, R), dims, size, { kind: 'physical', radius: 0.016 });
      const m = extractSurfaceNets(field, dims, size);
      let lo = Infinity, hi = 0;
      for (let v = 0; v < m.vertexCount; v++) { const r = Math.hypot(m.positions[3 * v]!, m.positions[3 * v + 1]!, m.positions[3 * v + 2]!); lo = Math.min(lo, r); hi = Math.max(hi, r); }
      return { lo, hi, volume: signedVolume(m) };
    };
    const a = radial(0.2), b = radial(0.3), c = radial(0.4);
    expect(a.hi).toBeLessThan(b.lo);
    expect(b.hi).toBeLessThan(c.lo);
    expect(a.volume).toBeLessThan(b.volume);
    expect(b.volume).toBeLessThan(c.volume);
  });

  it('physical smoothing treats a fixed physical feature alike at 32 and 64; voxel-relative does not', () => {
    // A sphere of radius 0.25: Gaussian smoothing of its distance field shifts the surface inward by about sigma^2 / R
    // (model units). Physical sigma gives the same shift at both resolutions; sigma = 1.5 voxels shifts less at 64.
    const size = { W: 1, H: 1, D: 1 };
    const meanRadius = (n: number, kind: 'physical' | 'voxels', radius: number) => {
      const dims = { nx: n, ny: n, nz: n };
      const { field } = smoothedField(ball(dims, size, 0.25), dims, size, { kind, radius });
      const m = extractSurfaceNets(field, dims, size);
      let sum = 0;
      for (let v = 0; v < m.vertexCount; v++) sum += Math.hypot(m.positions[3 * v]!, m.positions[3 * v + 1]!, m.positions[3 * v + 2]!);
      return sum / m.vertexCount;
    };
    const base32 = meanRadius(32, 'voxels', 0), base64 = meanRadius(64, 'voxels', 0);
    const shift = (n: number, kind: 'physical' | 'voxels', radius: number) => (n === 32 ? base32 : base64) - meanRadius(n, kind, radius);
    const p32 = shift(32, 'physical', 0.045), p64 = shift(64, 'physical', 0.045);
    const v32 = shift(32, 'voxels', 1.5), v64 = shift(64, 'voxels', 1.5);
    expect(Math.abs(p32 - p64)).toBeLessThan(0.15 * Math.max(p32, p64));
    expect(v32).toBeGreaterThan(1.5 * v64); // the same voxel count is half the physical width at twice the resolution
  });
});
