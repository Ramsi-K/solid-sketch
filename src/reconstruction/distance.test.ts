import { describe, expect, it } from 'vitest';
import { reconstructSmooth, signedDistance } from './distance';
import { reconstructHull } from './hull';
import { buildMesh } from './mesh';
import { allFiniteAndInRange, edgeReport, meshBounds, signedVolume } from './meshCheck';
import { LimitError } from './limits';
import { renderShapes, rect, validateMask, type Mask } from './mask';
import { validateViews } from './views';
import { cubeMasks, steppedMasks } from './fixtures';
import { BLENDER_SHAPE_NAMES, blenderMasks } from './blenderFixtures';

const views3 = (m: { front: Mask; side: Mask; top: Mask }) =>
  validateViews({ front: m.front, side: { camera: 'left', mask: m.side }, top: m.top });
const maskFn = (n: number, f: (c: number, r: number) => boolean): Mask => {
  const data = new Uint8Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) data[r * n + c] = f(c + 0.5, r + 0.5) ? 1 : 0;
  return validateMask({ width: n, height: n, data });
};
function expectClosed(mesh: Parameters<typeof edgeReport>[0] & Parameters<typeof signedVolume>[0] & Parameters<typeof allFiniteAndInRange>[0]) {
  expect(allFiniteAndInRange(mesh)).toBe(true);
  const report = edgeReport(mesh);
  expect(report.unbalanced).toBe(0);
  expect(report.duplicateDirected).toBe(0);
  expect(report.manifold).toBe(true);
  expect(signedVolume(mesh)).toBeGreaterThan(0);
}

describe('signedDistance', () => {
  it('is half a pixel at the edge, negative inside and positive outside', () => {
    const f = signedDistance(renderShapes(8, 8, [rect(2, 2, 6, 6)]));
    const at = (c: number, r: number) => f.data[(r + 1) * f.width + c + 1]!;
    expect(at(2, 3)).toBeCloseTo(-0.5);
    expect(at(1, 3)).toBeCloseTo(0.5);
    expect(at(3, 3)).toBeCloseTo(-1.5);
    expect(at(0, 3)).toBeCloseTo(1.5);
  });
});

describe('reconstructSmooth', () => {
  it('a box keeps its corners within one voxel and is closed', () => {
    const n = 64;
    const box = renderShapes(n, n, [rect(8, 8, 56, 56)]);
    const r = reconstructSmooth(views3({ front: box, side: box, top: box }), { dims: { nx: 16, ny: 16, nz: 16 } });
    expectClosed(r.mesh);
    const { min, max } = meshBounds(r.mesh);
    const voxel = 1 / 16;
    for (let c = 0; c < 3; c++) {
      expect(Math.abs(min[c]! + r.size.W / 2)).toBeLessThanOrEqual(voxel);
      expect(Math.abs(max[c]! - r.size.W / 2)).toBeLessThanOrEqual(voxel);
    }
    // Corner vertex: some vertex lies within one voxel of each of the eight box corners.
    const h = r.size.W / 2;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      let best = Infinity;
      for (let v = 0; v < r.mesh.vertexCount; v++) {
        best = Math.min(best, Math.hypot(r.mesh.positions[3 * v]! - sx * h, r.mesh.positions[3 * v + 1]! - sy * h, r.mesh.positions[3 * v + 2]! - sz * h));
      }
      expect(best).toBeLessThanOrEqual(voxel);
    }
  });

  it('a 45 degree wedge gives a planar sloped face (the voxel faces give steps)', () => {
    const n = 256, grid = 32, voxel = 1 / grid;
    const front = maskFn(n, (c, r) => c <= r); // slope from top-left to bottom-right: x + y = 0 in model units
    const full = maskFn(n, () => true);
    const views = views3({ front, side: full, top: full });
    const dims = { nx: grid, ny: grid, nz: grid };
    const r = reconstructSmooth(views, { dims });
    expectClosed(r.mesh);
    const residual = (positions: Float32Array, count: number) => {
      let worst = 0, used = 0;
      for (let v = 0; v < count; v++) {
        const x = positions[3 * v]!, y = positions[3 * v + 1]!, z = positions[3 * v + 2]!;
        if (y > -0.4 && Math.abs(x) < 0.35 && Math.abs(z) < 0.35) { worst = Math.max(worst, Math.abs(x + y) / Math.SQRT2); used++; }
      }
      return { worst, used };
    };
    const smooth = residual(r.mesh.positions, r.mesh.vertexCount);
    expect(smooth.used).toBeGreaterThan(100);
    expect(smooth.worst).toBeLessThan(0.1 * voxel);
    const hull = reconstructHull(views, { dims });
    const stepped = buildMesh(hull.occupancy, dims, hull.size);
    expect(residual(stepped.positions, stepped.vertexCount).worst).toBeGreaterThan(0.25 * voxel);
  });

  it('is deterministic and closed on the small fixtures, two-view and three-view', () => {
    for (const m of [cubeMasks(), steppedMasks()]) {
      const dims = { nx: 8, ny: 8, nz: 8 };
      const a = reconstructSmooth(views3(m), { dims });
      const b = reconstructSmooth(views3(m), { dims });
      expectClosed(a.mesh);
      expect(Buffer.from(a.mesh.positions.buffer)).toEqual(Buffer.from(b.mesh.positions.buffer));
      expect(Buffer.from(a.mesh.indices.buffer)).toEqual(Buffer.from(b.mesh.indices.buffer));
      const two = reconstructSmooth(validateViews({ front: m.front, side: { camera: 'left', mask: m.side } }, { twoViewMode: true }), { dims });
      expectClosed(two.mesh);
      expect(two.warnings.length).toBeGreaterThan(0);
    }
  });

  it('is closed and finite on the six Blender shapes', () => {
    for (const name of BLENDER_SHAPE_NAMES) {
      const r = reconstructSmooth(views3(blenderMasks(name, 128)), { dims: { nx: 48, ny: 48, nz: 48 } });
      expect(r.status).toBe('ok');
      expectClosed(r.mesh);
    }
  });

  it('reports an empty intersection with an empty mesh', () => {
    const a = renderShapes(16, 16, [rect(0, 0, 4, 16)]);
    const b = renderShapes(16, 16, [rect(12, 0, 16, 16)]);
    const frame = { x: 0, y: 0, w: 16, h: 16 };
    const r = reconstructSmooth(views3({ front: a, side: b, top: b }), { dims: { nx: 8, ny: 8, nz: 8 }, frames: { front: frame, side: frame, top: frame } });
    expect(r.status).toBe('empty intersection');
    expect(r.mesh.triangleCount).toBe(0);
  });

  it('refuses over-cap requests with a named error before allocating mesh buffers', () => {
    const m = cubeMasks();
    expect(() => reconstructSmooth(views3(m), { dims: { nx: 8, ny: 8, nz: 8 }, limits: { maxVoxels: 100_000, maxTriangles: 10 } })).toThrow(LimitError);
    expect(() => reconstructSmooth(views3(m), { dims: { nx: 8, ny: 8, nz: 8 }, limits: { maxVoxels: 100, maxTriangles: 10 } })).toThrow(LimitError);
  });
});
