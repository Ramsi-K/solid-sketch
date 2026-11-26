import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { buildMesh, EMPTY_MESH, fanCountForPattern } from './mesh';
import {
  allFiniteAndInRange, edgeReport, meshBounds, minTriangleArea, pinchedEdgeCount, signedVolume,
} from './meshCheck';
import { countExposedFaces, LimitError } from './limits';
import { reconstructHull } from './hull';
import { validateViews } from './views';
import { cubeMasks, headMasks, steppedMasks } from './fixtures';
import type { Dims } from './convention';

const grid = (n: number, cells: Array<[number, number, number]>): Uint8Array => {
  const occ = new Uint8Array(n * n * n);
  for (const [i, j, k] of cells) occ[(j * n + k) * n + i] = 1;
  return occ;
};
const unit = (n: number) => ({ W: n, H: n, D: n });
const mesh = (n: number, cells: Array<[number, number, number]>) =>
  buildMesh(grid(n, cells), { nx: n, ny: n, nz: n }, unit(n));

describe('hand-built shapes (R8.1, R8.3, R8.4)', () => {
  it('one voxel: 8 vertices, 12 triangles, manifold, volume 1', () => {
    const m = mesh(3, [[1, 1, 1]]);
    expect([m.vertexCount, m.triangleCount]).toEqual([8, 12]);
    expect(edgeReport(m).manifold).toBe(true);
    expect(signedVolume(m)).toBeCloseTo(1, 6);
  });

  it('two face-adjacent voxels share their face: 12 vertices, 20 triangles', () => {
    const m = mesh(3, [[0, 0, 0], [1, 0, 0]]);
    expect([m.vertexCount, m.triangleCount]).toEqual([12, 20]);
    expect(edgeReport(m).manifold).toBe(true);
    expect(signedVolume(m)).toBeCloseTo(2, 6);
  });

  it('EDGE-TOUCH rule: two voxels sharing only an edge are two solids: 16 vertices, 24 triangles, manifold', () => {
    const m = mesh(3, [[0, 0, 0], [1, 1, 0]]);
    expect([m.vertexCount, m.triangleCount]).toEqual([16, 24]);
    expect(edgeReport(m).manifold).toBe(true);
    expect(signedVolume(m)).toBeCloseTo(2, 6);
  });

  it('CORNER-TOUCH rule: two voxels sharing only a corner are two solids: 16 vertices, 24 triangles, manifold', () => {
    const m = mesh(3, [[0, 0, 0], [1, 1, 1]]);
    expect([m.vertexCount, m.triangleCount]).toEqual([16, 24]);
    expect(edgeReport(m).manifold).toBe(true);
  });

  it('THIN-FEATURE rule: a one-voxel plate is kept, both sides are separate faces, and it is manifold', () => {
    const cells: Array<[number, number, number]> = [];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) cells.push([i, 0, k]);
    const m = mesh(3, cells);
    expect(m.triangleCount).toBe(2 * (9 + 9 + 12)); // top, bottom, four rims of 3
    expect(edgeReport(m).manifold).toBe(true);
    expect(signedVolume(m)).toBeCloseTo(9, 6);
  });

  it('a 2 x 2 x 2 block has 26 vertices (the middle point is interior) and 48 triangles', () => {
    const cells: Array<[number, number, number]> = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) cells.push([i, j, k]);
    const m = mesh(2, cells);
    expect([m.vertexCount, m.triangleCount]).toEqual([26, 48]);
    expect(edgeReport(m).manifold).toBe(true);
  });

  it('a hollow 3 x 3 x 3 shell has an inner and an outer surface: manifold, volume 26', () => {
    const cells: Array<[number, number, number]> = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) if (!(i === 1 && j === 1 && k === 1)) cells.push([i, j, k]);
    const m = mesh(3, cells);
    expect(edgeReport(m).manifold).toBe(true);
    expect(signedVolume(m)).toBeCloseTo(26, 6);
    expect(m.triangleCount).toBe(2 * (54 + 6));
  });

  it('a 3D checkerboard (every filled voxel touches others only at edges and corners): each is its own cube, manifold', () => {
    const n = 4;
    const cells: Array<[number, number, number]> = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) if ((i + j + k) % 2 === 0) cells.push([i, j, k]);
    const m = mesh(n, cells);
    expect([m.vertexCount, m.triangleCount]).toEqual([8 * 32, 12 * 32]);
    expect(edgeReport(m).manifold).toBe(true);
    expect(signedVolume(m)).toBeCloseTo(32, 5);
  });

  it('SELF-TOUCH rule (documented limit): a ring whose two sides meet along one edge is watertight with the exact volume, and that one edge has four triangles', () => {
    // Found by shrinking a failing random grid. Two diagonal cells touch along a lattice edge, and the
    // rest of the ring connects them around both ends of that edge, so one vertex per corner cannot
    // separate the two sheets.
    const ring: Array<[number, number, number]> = [
      [0, 1, 1], [0, 2, 1], [1, 2, 1], [2, 2, 1], [0, 1, 2], [1, 1, 2], [2, 1, 2], [2, 2, 2],
    ];
    const occ = grid(3, ring);
    const m = buildMesh(occ, { nx: 3, ny: 3, nz: 3 }, unit(3));
    const r = edgeReport(m);
    expect(pinchedEdgeCount(occ, { nx: 3, ny: 3, nz: 3 })).toBeGreaterThan(0);
    expect(r.watertight).toBe(true);
    expect(r.manifold).toBe(false);
    expect(r.duplicateDirected).toBe(2); // one lattice edge, one duplicate in each direction
    expect(signedVolume(m)).toBeCloseTo(8, 6);
  });
});

describe('edgeReport catches broken meshes (negative controls)', () => {
  it('a cube with one triangle removed is not watertight', () => {
    const m = mesh(3, [[1, 1, 1]]);
    const broken = { indices: m.indices.slice(0, m.indices.length - 3), vertexCount: m.vertexCount };
    const r = edgeReport(broken);
    expect(r.watertight).toBe(false);
    expect(r.manifold).toBe(false);
  });

  it('a cube with one triangle flipped is not watertight', () => {
    const m = mesh(3, [[1, 1, 1]]);
    const flipped = Uint32Array.from(m.indices);
    [flipped[1], flipped[2]] = [flipped[2]!, flipped[1]!];
    const r = edgeReport({ indices: flipped, vertexCount: m.vertexCount });
    expect(r.watertight).toBe(false);
  });

  it('a duplicated triangle pair (an edge in four triangles) is watertight but not manifold', () => {
    const m = mesh(3, [[1, 1, 1]]);
    const doubled = new Uint32Array(m.indices.length + 6);
    doubled.set(m.indices);
    doubled.set(m.indices.slice(0, 3), m.indices.length);
    // The same triangle reversed balances the directed edges again.
    doubled.set([m.indices[0]!, m.indices[2]!, m.indices[1]!], m.indices.length + 3);
    const r = edgeReport({ indices: doubled, vertexCount: m.vertexCount });
    expect(r.watertight).toBe(true);
    expect(r.manifold).toBe(false);
  });
});

describe('size validation', () => {
  it('rejects a zero, negative or non-finite size by name', () => {
    const occ = grid(2, [[0, 0, 0]]);
    const dims = { nx: 2, ny: 2, nz: 2 };
    expect(() => buildMesh(occ, dims, { W: 0, H: 1, D: 1 })).toThrow(/width/);
    expect(() => buildMesh(occ, dims, { W: 1, H: -1, D: 1 })).toThrow(/height/);
    expect(() => buildMesh(occ, dims, { W: 1, H: 1, D: NaN })).toThrow(/depth/);
  });
});

describe('fan table (corner patterns)', () => {
  it('empty and full corners need no vertex; one cell needs one; face neighbours need one', () => {
    expect(fanCountForPattern(0b00000000)).toBe(0);
    expect(fanCountForPattern(0b11111111)).toBe(0);
    expect(fanCountForPattern(0b00000001)).toBe(1);
    expect(fanCountForPattern(0b00000011)).toBe(1); // cells 0 and 1 are face neighbours
  });

  it('cells that touch only diagonally across an edge, or only at the corner, need two', () => {
    expect(fanCountForPattern(0b00001001)).toBe(2); // cells 0 and 3: diagonal across an edge
    expect(fanCountForPattern(0b10000001)).toBe(2); // cells 0 and 7: opposite corners
  });
});

describe('properties over random occupancy (R8.1, R8.2, R8.6)', () => {
  const occArb = fc
    .record({ nx: fc.integer({ min: 1, max: 5 }), ny: fc.integer({ min: 1, max: 5 }), nz: fc.integer({ min: 1, max: 5 }) })
    .chain((d) =>
      fc.array(fc.boolean(), { minLength: d.nx * d.ny * d.nz, maxLength: d.nx * d.ny * d.nz }).map((bits) => ({
        dims: d as Dims,
        occ: Uint8Array.from(bits, (b) => (b ? 1 : 0)),
      })),
    );

  it('always watertight, exact volume, finite, valid indices, no zero-area triangles, T = 2 x exposed faces', () => {
    fc.assert(
      fc.property(occArb, ({ dims, occ }) => {
        const m = buildMesh(occ, dims, { W: dims.nx, H: dims.ny, D: dims.nz });
        const count = occ.reduce((a, b) => a + b, 0);
        expect(allFiniteAndInRange(m)).toBe(true);
        expect(m.triangleCount).toBe(2 * countExposedFaces(occ, dims));
        expect(edgeReport(m).watertight).toBe(true);
        expect(signedVolume(m)).toBeCloseTo(count, 4);
        if (m.triangleCount > 0) expect(minTriangleArea(m)).toBeGreaterThan(0);
      }),
      { numRuns: 400 },
    );
  });

  it('manifold whenever no edge is pinched; non-manifold edges never outnumber pinched edges', () => {
    fc.assert(
      fc.property(occArb, ({ dims, occ }) => {
        const m = buildMesh(occ, dims, { W: dims.nx, H: dims.ny, D: dims.nz });
        const r = edgeReport(m);
        const pinches = pinchedEdgeCount(occ, dims);
        if (pinches === 0) expect(r.manifold).toBe(true);
        expect(r.duplicateDirected / 2).toBeLessThanOrEqual(pinches);
      }),
      { numRuns: 400 },
    );
  });

  it('outward winding: just inside every triangle is filled, just outside is empty', () => {
    fc.assert(
      fc.property(occArb, ({ dims, occ }) => {
        const m = buildMesh(occ, dims, { W: dims.nx, H: dims.ny, D: dims.nz });
        const p = m.positions;
        const cellAt = (x: number, y: number, z: number) => {
          const i = Math.floor(x + dims.nx / 2), j = Math.floor(y + dims.ny / 2), k = Math.floor(z + dims.nz / 2);
          return i >= 0 && j >= 0 && k >= 0 && i < dims.nx && j < dims.ny && k < dims.nz && occ[(j * dims.nz + k) * dims.nx + i] === 1;
        };
        for (let t = 0; t < m.triangleCount; t++) {
          const a = 3 * m.indices[3 * t]!, b = 3 * m.indices[3 * t + 1]!, c = 3 * m.indices[3 * t + 2]!;
          const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!;
          const vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const len = Math.hypot(nx, ny, nz);
          nx /= len; ny /= len; nz /= len;
          const cx = (p[a]! + p[b]! + p[c]!) / 3, cy = (p[a + 1]! + p[b + 1]! + p[c + 1]!) / 3, cz = (p[a + 2]! + p[b + 2]! + p[c + 2]!) / 3;
          expect(cellAt(cx - 0.25 * nx, cy - 0.25 * ny, cz - 0.25 * nz)).toBe(true);
          expect(cellAt(cx + 0.25 * nx, cy + 0.25 * ny, cz + 0.25 * nz)).toBe(false);
        }
      }),
      { numRuns: 150 },
    );
  });

  it('same occupancy gives byte-identical buffers (R8.6)', () => {
    fc.assert(
      fc.property(occArb, ({ dims, occ }) => {
        const size = { W: dims.nx, H: dims.ny, D: dims.nz };
        const a = buildMesh(occ, dims, size);
        const b = buildMesh(Uint8Array.from(occ), dims, size);
        expect(Buffer.from(b.positions.buffer, b.positions.byteOffset, b.positions.byteLength).equals(Buffer.from(a.positions.buffer, a.positions.byteOffset, a.positions.byteLength))).toBe(true);
        expect(Buffer.from(b.indices.buffer, b.indices.byteOffset, b.indices.byteLength).equals(Buffer.from(a.indices.buffer, a.indices.byteOffset, a.indices.byteLength))).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});

describe('empty, size and input checks', () => {
  it('empty occupancy gives an empty mesh and does not crash (R8.5)', () => {
    const m = buildMesh(new Uint8Array(27), { nx: 3, ny: 3, nz: 3 }, unit(3));
    expect(m).toBe(EMPTY_MESH);
    expect([m.vertexCount, m.triangleCount, m.positions.length, m.indices.length]).toEqual([0, 0, 0, 0]);
  });

  it('a full box with a non-unit size has bounds exactly +-W/2, +-H/2, +-D/2', () => {
    const dims = { nx: 3, ny: 2, nz: 4 };
    const m = buildMesh(new Uint8Array(24).fill(1), dims, { W: 2, H: 3, D: 4 });
    expect(meshBounds(m)).toEqual({ min: [-1, -1.5, -2], max: [1, 1.5, 2] });
    expect(signedVolume(m)).toBeCloseTo(24, 4);
  });

  it('rejects an occupancy whose length does not match the grid', () => {
    expect(() => buildMesh(new Uint8Array(5), { nx: 2, ny: 2, nz: 2 }, unit(2))).toThrow(RangeError);
  });

  it('rejects invalid resolution by name', () => {
    expect(() => buildMesh(new Uint8Array(8), { nx: 2, ny: 0, nz: 2 }, unit(2))).toThrow(/ny/);
  });
});

describe('fixtures are closed, manifold and exact (R8.3)', () => {
  const full = (w: number, h: number) => ({ width: w, height: h, data: new Uint8Array(w * h).fill(1) });
  const v = (front: unknown, side: unknown, top?: unknown) =>
    validateViews({ front, side: { camera: 'left', mask: side }, ...(top ? { top } : {}) } as Parameters<typeof validateViews>[0], { twoViewMode: true });

  function check(views: ReturnType<typeof validateViews>, dims: Dims) {
    const r = reconstructHull(views, { dims });
    const m = buildMesh(r.occupancy, r.dims, r.size);
    const voxelVolume = (r.size.W / dims.nx) * (r.size.H / dims.ny) * (r.size.D / dims.nz);
    expect(edgeReport(m).manifold).toBe(true);
    expect(allFiniteAndInRange(m)).toBe(true);
    expect(signedVolume(m)).toBeCloseTo(r.count * voxelVolume, 3);
    expect(m.triangleCount).toBe(2 * countExposedFaces(r.occupancy, r.dims));
    return { r, m };
  }

  it('cube, touching every side of the volume: an 8 x 8 x 8 block has 9^3 - 7^3 = 386 vertices and 768 triangles', () => {
    const c = cubeMasks();
    const { m } = check(v(c.front, c.side, c.top), { nx: 8, ny: 8, nz: 8 });
    expect(m.vertexCount).toBe(9 ** 3 - 7 ** 3);
    expect(m.triangleCount).toBe(12 * 64);
    expect(meshBounds(m)).toEqual({ min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] });
  });

  it('stepped fixture, two views and three views (shape touches the volume boundary)', () => {
    const s = steppedMasks();
    check(v(s.front, s.side), { nx: 8, ny: 8, nz: 8 });
    check(v(s.front, s.side, s.top), { nx: 8, ny: 8, nz: 8 });
  });

  it('head v2 at 48^3 and 64^3: one closed manifold surface', () => {
    const h = headMasks(2);
    check(v(h.front, h.side), { nx: 48, ny: 48, nz: 48 });
    const { m } = check(v(h.front, h.side), { nx: 64, ny: 64, nz: 64 });
    expect(m.triangleCount).toBeGreaterThan(30000);
  });

  it('head v1 (detached nose) is also closed: two separate manifold pieces', () => {
    const h = headMasks(1);
    check(v(h.front, h.side), { nx: 48, ny: 48, nz: 48 });
  });

  it('a plain 4 x 4 x 4 block built from full masks: 5^3 - 3^3 = 98 vertices', () => {
    const { m } = check(v(full(8, 8), full(8, 8)), { nx: 4, ny: 4, nz: 4 });
    expect(m.vertexCount).toBe(5 ** 3 - 3 ** 3);
  });
});

describe('triangle cap before any mesh buffer (R7.4)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('a checkerboard over the cap is rejected with a LimitError and allocates no mesh buffer', () => {
    const n = 8;
    const occ = new Uint8Array(n ** 3);
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) occ[(j * n + k) * n + i] = (i + j + k) % 2 === 0 ? 1 : 0;
    const made: Array<[string, number]> = [];
    for (const name of ['Float32Array', 'Uint32Array', 'Int32Array'] as const) {
      const Real = globalThis[name] as unknown as new (...a: unknown[]) => object;
      class Spy extends Real {
        constructor(...args: unknown[]) {
          super(...args);
          made.push([name, (this as unknown as { length: number }).length]);
        }
      }
      vi.stubGlobal(name, Spy);
    }
    const limits = { maxVoxels: 1e9, maxTriangles: 1000 };
    try {
      buildMesh(occ, { nx: n, ny: n, nz: n }, unit(n), { limits });
      throw new Error('expected an error');
    } catch (e) {
      expect(e).toBeInstanceOf(LimitError);
      expect((e as LimitError).code).toBe('triangle-cap');
      expect((e as LimitError).requested).toBe(6 * n ** 3);
    }
    expect(made).toEqual([]);
  });

  it('a shape exactly at the cap builds, one triangle fewer than the need is rejected', () => {
    const occ = grid(3, [[1, 1, 1]]);
    expect(() => buildMesh(occ, { nx: 3, ny: 3, nz: 3 }, unit(3), { limits: { maxVoxels: 1e9, maxTriangles: 12 } })).not.toThrow();
    expect(() => buildMesh(occ, { nx: 3, ny: 3, nz: 3 }, unit(3), { limits: { maxVoxels: 1e9, maxTriangles: 11 } })).toThrow(LimitError);
  });
});
