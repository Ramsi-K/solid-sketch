// Spec 6, Q1: reference surfaces. Synthetic checks of the ray casting and alignment, then each shape's prepared reference
// against its model files and the 256-column truth intervals.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { existsSync } from 'node:fs';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, BLENDER_TRUTH, blenderMasks } from '../../src/reconstruction/blenderFixtures';
import type { BlenderTruthData } from '../../src/reconstruction/blenderData';
import { tightFrame } from '../../src/reconstruction/mask';
import { signedVolume, meshBounds } from '../../src/reconstruction/meshCheck';
import { sizeFromFrames } from '../../src/reconstruction/sizing';
import { alignment, castColumns, closednessOfPositions, exactOccupancy, parseObj, readObj, referenceFile, referenceToModel, truthAgreement } from './reference';
import { box, merge } from './testMeshes';
import { reconstructHull } from '../../src/reconstruction/hull';
import { validateViews } from '../../src/reconstruction/views';

const COLUMNS = 16;
function emptyTruth(): BlenderTruthData {
  return { version: 3, shape: 'synthetic', window: { cx: 0, cy: 0, zCenter: 0, half: 1 }, groundTruth: { columns: COLUMNS, rows: [] } };
}
const lengthOf = (rows: ReadonlyArray<ReadonlyArray<ReadonlyArray<readonly [number, number]>>>) => rows.flat().flat().reduce((s, [a, b]) => s + b - a, 0);

describe('ray casting along y', () => {
  it('a box gives its y interval in the columns it covers and nothing elsewhere', () => {
    fc.assert(fc.property(
      fc.double({ min: -0.8, max: 0, noNaN: true }), fc.double({ min: 0.1, max: 0.8, noNaN: true }),
      fc.double({ min: -0.8, max: 0, noNaN: true }), fc.double({ min: 0.1, max: 0.8, noNaN: true }),
      fc.double({ min: -0.9, max: -0.1, noNaN: true }), fc.double({ min: 0.1, max: 0.9, noNaN: true }),
      (x0, x1, z0, z1, y0, y1) => {
        const rows = castColumns(box([x0, y0, z0], [x1, y1, z1]), emptyTruth());
        const px = 2 / COLUMNS;
        for (let r = 0; r < COLUMNS; r++) for (let c = 0; c < COLUMNS; c++) {
          const x = -1 + (c + 0.5) * px, z = 1 - (r + 0.5) * px;
          const inside = x > x0 && x < x1 && z > z0 && z < z1;
          if (Math.abs(x - x0) < 1e-6 || Math.abs(x - x1) < 1e-6 || Math.abs(z - z0) < 1e-6 || Math.abs(z - z1) < 1e-6) continue;
          if (inside) { expect(rows[r]![c]).toHaveLength(1); expect(rows[r]![c]![0]![0]).toBeCloseTo(y0, 5); expect(rows[r]![c]![0]![1]).toBeCloseTo(y1, 5); } else expect(rows[r]![c]).toHaveLength(0);
        }
      }), { numRuns: 30 });
  });
  it('overlapping boxes give the union interval, touching boxes one merged interval, separated boxes two', () => {
    const a = box([-0.5, 0, -0.5], [0.5, 0.4, 0.5]);
    const overlap = castColumns(merge(a, box([-0.5, 0.2, -0.5], [0.5, 0.8, 0.5])), emptyTruth());
    expect(overlap[8]![8]).toHaveLength(1);
    expect(overlap[8]![8]![0]![1]).toBeCloseTo(0.8, 5);
    const touch = castColumns(merge(a, box([-0.5, 0.4, -0.5], [0.5, 0.8, 0.5])), emptyTruth());
    expect(touch[8]![8]).toHaveLength(1);
    const apart = castColumns(merge(a, box([-0.5, 0.6, -0.5], [0.5, 0.8, 0.5])), emptyTruth());
    expect(apart[8]![8]).toHaveLength(2);
  });
  it('agreement of a cast with itself is IoU 1 with no differing columns', () => {
    const cast = castColumns(box([-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]), emptyTruth());
    const truth = { ...emptyTruth(), groundTruth: { columns: COLUMNS, rows: cast } } as unknown as BlenderTruthData;
    const a = truthAgreement(cast, truth);
    expect(a.iou).toBe(1);
    expect(a.columnsWithDifferentIntervalCount).toBe(0);
    expect(a.maxEndpointDifference).toBe(0);
    expect(lengthOf(cast)).toBeGreaterThan(0);
  });
});

describe('OBJ reading', () => {
  it('reads parts and fan-triangulates polygons', () => {
    const parts = parseObj('o A\nv 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1 2 3 4\no B\nv 0 0 1\nf 1 2 3\n');
    expect(parts.map((p) => p.name)).toEqual(['A', 'B']);
    expect(parts[0]!.mesh.triangleCount).toBe(2);
    expect(parts[1]!.mesh.vertexCount).toBe(3);
  });
});

describe('the six references', () => {
  for (const name of BLENDER_SHAPE_NAMES) {
    it(`${name}: the reference is closed, outward, and agrees with the truth intervals`, () => {
      const file = referenceFile(name, existsSync);
      const parts = readObj(file);
      expect(parts).toHaveLength(1);
      const mesh = parts[0]!.mesh;
      const c = closednessOfPositions(mesh);
      expect(c.openEdges).toBe(0);
      expect(c.nonManifoldEdges).toBe(0);
      expect(c.signedVolume).toBeGreaterThan(0);
      const a = truthAgreement(castColumns(mesh, BLENDER_TRUTH[name]), BLENDER_TRUTH[name]);
      expect(a.iou).toBeGreaterThan(0.999);
      expect(a.columnsWithDifferentIntervalCount).toBeLessThanOrEqual(Math.ceil(0.0005 * a.columns));
    }, 120_000);
    it(`${name}: every original part is a closed outward solid`, () => {
      for (const p of readObj(`docs/fixtures/blender-${name}-model.obj`)) {
        const c = closednessOfPositions(p.mesh);
        expect([p.name, c.openEdges, c.nonManifoldEdges]).toEqual([p.name, 0, 0]);
        expect(c.signedVolume).toBeGreaterThan(0);
      }
    }, 60_000);
  }
  it('the crate reference, moved into the model frame, fills the reconstruction box', () => {
    const masks = blenderMasks('crate');
    const front = tightFrame(masks.front), side = tightFrame(masks.side);
    const { size } = sizeFromFrames(1, front, side);
    const model = referenceToModel(readObj('docs/fixtures/blender-crate-model.obj')[0]!.mesh, alignment(BLENDER_SHAPES.crate.window, BLENDER_SHAPES.crate.imageSize, front, side, size));
    const b = meshBounds(model);
    const px = (2 * BLENDER_SHAPES.crate.window.half) / BLENDER_SHAPES.crate.imageSize;
    const tol = 2 * px * (size.H / (front.h * px)); // a couple of pixels
    expect(b.min[0]).toBeCloseTo(-size.W / 2, 2); expect(b.max[0]).toBeCloseTo(size.W / 2, 2);
    expect(b.min[1]).toBeCloseTo(-size.H / 2, 2); expect(b.max[1]).toBeCloseTo(size.H / 2, 2);
    expect(Math.abs(b.min[2] + size.D / 2)).toBeLessThan(tol); expect(Math.abs(b.max[2] - size.D / 2)).toBeLessThan(tol);
    expect(signedVolume(model)).toBeGreaterThan(0);
  });
  it('occupancy cast from the exact reference equals the strict hull of a box (the crate) at the voxel centers', () => {
    const masks = blenderMasks('crate');
    const front = tightFrame(masks.front), side = tightFrame(masks.side);
    const { size } = sizeFromFrames(1, front, side);
    const a = alignment(BLENDER_SHAPES.crate.window, BLENDER_SHAPES.crate.imageSize, front, side, size);
    const hull = reconstructHull(validateViews({ front: masks.front, side: { camera: 'left', mask: masks.side }, top: masks.top }), { dims: { nx: 32, ny: 32, nz: 32 } });
    const exact = exactOccupancy(readObj('docs/fixtures/blender-crate-model.obj')[0]!.mesh, a, 32);
    expect(exact.length).toBe(hull.occupancy.length);
    let differ = 0;
    for (let i = 0; i < exact.length; i++) if (exact[i] !== hull.occupancy[i]) differ++;
    expect(differ).toBe(0);
  });
});
