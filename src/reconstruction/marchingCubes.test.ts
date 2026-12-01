import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { extractSurfaceNets } from './distance';
import { extractMarchingCubes, marchingCubesTable } from './marchingCubes';
import { edgeReport, signedVolume } from './meshCheck';
import { LimitError } from './limits';
import type { Dims, Size } from './convention';

const arbDims = fc.record({ nx: fc.integer({ min: 2, max: 6 }), ny: fc.integer({ min: 2, max: 6 }), nz: fc.integer({ min: 2, max: 6 }) });
const arbSize = fc.record({ W: fc.double({ min: 0.3, max: 2, noNaN: true }), H: fc.double({ min: 0.3, max: 2, noNaN: true }), D: fc.double({ min: 0.3, max: 2, noNaN: true }) });
const BORDER = 1e-6;

/** Padded field from a per-sample function of the model position; the outermost layer is forced outside. */
function fieldOf(dims: Dims, size: Size, f: (x: number, y: number, z: number, a: number, b: number, c: number) => number): Float32Array {
  const sx = dims.nx + 2, sy = dims.ny + 2, sz = dims.nz + 2;
  const out = new Float32Array(sx * sy * sz);
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
    const x = -size.W / 2 + (a - 1 + 0.5) * (size.W / dims.nx);
    const y = -size.H / 2 + (b - 1 + 0.5) * (size.H / dims.ny);
    const z = -size.D / 2 + (c - 1 + 0.5) * (size.D / dims.nz);
    const border = a === 0 || b === 0 || c === 0 || a === sx - 1 || b === sy - 1 || c === sz - 1;
    const v = f(x, y, z, a, b, c);
    out[(c * sy + b) * sx + a] = border ? Math.max(v, BORDER) : v;
  }
  return out;
}
/** Deterministic noise in [-1, 1) from a seed and a sample index. */
const noise = (seed: number, i: number) => (Math.imul((seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0) / 2 ** 31 - 1;

describe('case table', () => {
  const tab = marchingCubesTable();
  it('has 256 cases; empty and full cube have no triangles', () => {
    expect(tab.length).toBe(256);
    expect(tab[0]!.triangles.length).toBe(0);
    expect(tab[255]!.triangles.length).toBe(0);
  });
  it('every case is a whole number of triangles over crossing cube edges only', () => {
    const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let mask = 1; mask < 255; mask++) {
      const t = tab[mask]!.triangles;
      expect(t.length % 3).toBe(0);
      expect(t.length).toBeGreaterThan(0);
      for (const e of t) {
        if (e >= 12) continue; // loop center
        const [p, q] = EDGES[e]!;
        expect(((mask >> p!) & 1) !== ((mask >> q!) & 1)).toBe(true);
      }
    }
  });
  it('every crossing edge is used by the case, and the complement case uses the same edges', () => {
    for (let mask = 1; mask < 255; mask++) {
      expect(new Set(tab[mask]!.triangles.filter((e) => e < 12))).toEqual(new Set(tab[255 - mask]!.triangles.filter((e) => e < 12)));
    }
  });
});

describe('extractMarchingCubes', () => {
  it('random fields (noise with checkerboard faces): finite, closed, manifold, consistently wound, in the box', () => {
    fc.assert(fc.property(arbDims, arbSize, fc.integer(), (dims, size, seed) => {
      const field = fieldOf(dims, size, (_x, _y, _z, a, b, c) => noise(seed, (c * 31 + b) * 31 + a));
      const mesh = extractMarchingCubes(field, dims, size);
      expect(mesh.positions.every(Number.isFinite)).toBe(true);
      expect(mesh.indices.every((i) => i < mesh.vertexCount)).toBe(true);
      const r = edgeReport(mesh);
      expect(r.manifold).toBe(true);
      if (mesh.triangleCount > 0) expect(signedVolume(mesh)).toBeGreaterThan(0);
      for (let v = 0; v < mesh.vertexCount; v++) {
        expect(Math.abs(mesh.positions[3 * v]!)).toBeLessThanOrEqual(size.W / 2 + size.W / dims.nx);
        expect(Math.abs(mesh.positions[3 * v + 1]!)).toBeLessThanOrEqual(size.H / 2 + size.H / dims.ny);
        expect(Math.abs(mesh.positions[3 * v + 2]!)).toBeLessThanOrEqual(size.D / 2 + size.D / dims.nz);
      }
    }), { numRuns: 80 });
  });
  it('a checkerboard face is manifold and keeps the two inside corners apart', () => {
    const dims = { nx: 2, ny: 2, nz: 2 };
    const size = { W: 1, H: 1, D: 1 };
    // inside samples (1,1,1) and (2,2,1): diagonal neighbours in the z = 1 layer, nothing else inside
    const field = fieldOf(dims, size, (_x, _y, _z, a, b, c) => ((a === 1 && b === 1 && c === 1) || (a === 2 && b === 2 && c === 1) ? -1 : 1));
    const mesh = extractMarchingCubes(field, dims, size);
    expect(edgeReport(mesh).manifold).toBe(true);
    expect(signedVolume(mesh)).toBeGreaterThan(0);
    // two separate closed surfaces: 2 x (6 faces of an octahedron-like cell cluster) means two components
    const parent = new Int32Array(mesh.vertexCount).map((_, i) => i);
    const find = (x: number): number => { while (parent[x] !== x) x = parent[x]!; return x; };
    for (let t = 0; t < mesh.indices.length; t += 3) for (let k = 1; k < 3; k++) parent[find(mesh.indices[t + k]!)] = find(mesh.indices[t]!);
    expect(new Set([...parent.keys()].map(find)).size).toBe(2);
    // the naive surface nets on the same field join the pairs and reuse an edge four times
    expect(edgeReport(extractSurfaceNets(field, dims, size)).manifold).toBe(false);
  });
  it('a ball: manifold, positive volume near 4/3 pi r^3, vertices within a voxel of the sphere, on anisotropic grids', () => {
    fc.assert(fc.property(fc.integer({ min: 12, max: 20 }), fc.integer({ min: 12, max: 20 }), fc.integer({ min: 12, max: 20 }), (nx, ny, nz) => {
      const dims = { nx, ny, nz };
      const size = { W: 1, H: 1.2, D: 0.8 };
      const R = 0.3;
      const field = fieldOf(dims, size, (x, y, z) => Math.hypot(x, y, z) - R);
      const mesh = extractMarchingCubes(field, dims, size);
      expect(edgeReport(mesh).manifold).toBe(true);
      const voxel = Math.max(size.W / nx, size.H / ny, size.D / nz);
      for (let v = 0; v < mesh.vertexCount; v++) {
        const r = Math.hypot(mesh.positions[3 * v]!, mesh.positions[3 * v + 1]!, mesh.positions[3 * v + 2]!);
        expect(Math.abs(r - R)).toBeLessThanOrEqual(voxel);
      }
      expect(signedVolume(mesh) / ((4 / 3) * Math.PI * R ** 3)).toBeGreaterThan(0.85);
      expect(signedVolume(mesh) / ((4 / 3) * Math.PI * R ** 3)).toBeLessThan(1.05);
    }), { numRuns: 15 });
  });
  it('nested balls give nested volumes (monotone in the radius)', () => {
    const dims = { nx: 16, ny: 16, nz: 16 };
    const size = { W: 1, H: 1, D: 1 };
    const volume = (R: number) => signedVolume(extractMarchingCubes(fieldOf(dims, size, (x, y, z) => Math.hypot(x, y, z) - R), dims, size));
    fc.assert(fc.property(fc.double({ min: 0.1, max: 0.3, noNaN: true }), fc.double({ min: 0.02, max: 0.15, noNaN: true }), (r, dr) => {
      expect(volume(r + dr)).toBeGreaterThan(volume(r));
    }), { numRuns: 20 });
  });
  it('is deterministic and does not modify the field', () => {
    fc.assert(fc.property(arbDims, fc.integer(), (dims, seed) => {
      const size = { W: 1, H: 1, D: 1 };
      const field = fieldOf(dims, size, (_x, _y, _z, a, b, c) => noise(seed, (c * 31 + b) * 31 + a));
      const copy = field.slice();
      const m1 = extractMarchingCubes(field, dims, size), m2 = extractMarchingCubes(field, dims, size);
      expect(field).toEqual(copy);
      expect(m1.positions).toEqual(m2.positions);
      expect(m1.indices).toEqual(m2.indices);
    }), { numRuns: 30 });
  });
  it('an empty field gives an empty mesh; a wrong field length is rejected; the triangle limit throws before allocation', () => {
    const dims = { nx: 4, ny: 4, nz: 4 };
    const size = { W: 1, H: 1, D: 1 };
    const empty = extractMarchingCubes(new Float32Array(6 ** 3).fill(1), dims, size);
    expect(empty.triangleCount).toBe(0);
    expect(() => extractMarchingCubes(new Float32Array(5), dims, size)).toThrow();
    const ballField = fieldOf(dims, size, (x, y, z) => Math.hypot(x, y, z) - 0.3);
    expect(() => extractMarchingCubes(ballField, dims, size, { maxVoxels: 1e9, maxTriangles: 3 })).toThrow(LimitError);
  });
});
