// Spec 6, Q1: property tests for the metrics (R3 property ideas). Distances are checked on geometry whose
// nearest-surface distance is known by construction (concentric spheres, concentric discs), not by translation.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { signedVolume } from '../../src/reconstruction/meshCheck';
import type { Mask } from '../../src/reconstruction/mask';
import {
  TriIndex, axisAlignedShare, boundaryDisplacement, mulberry32, percentile, pointTriangleSq, projectedAreaChangePct, projector, rasterizeProjection, sampleSurface,
  sliceLoops, surfaceError, thinWidths, topology, validity, viewSilhouette, volumeScores,
} from './metrics';
import { box, flip, icosphere, merge, torus, translate } from './testMeshes';

const bits = (n: number) => fc.array(fc.integer({ min: 0, max: 1 }), { minLength: n, maxLength: n });
function disc(size: number, radius: number): Mask {
  const data = new Uint8Array(size * size);
  const c = size / 2;
  for (let r = 0; r < size; r++) for (let q = 0; q < size; q++) if (Math.hypot(q + 0.5 - c, r + 0.5 - c) <= radius) data[r * size + q] = 1;
  return { width: size, height: size, data };
}

describe('volume scores', () => {
  it('a grid against itself gives IoU 1 and no excess or missing volume', () => {
    fc.assert(fc.property(bits(200), (g) => {
      const s = volumeScores(g, g);
      expect(s.iou).toBe(1); expect(s.excessPct).toBe(0); expect(s.missingPct).toBe(0);
    }));
  });
  it('swapping the inputs swaps excess and missing (as voxel counts), and keeps the IoU', () => {
    fc.assert(fc.property(bits(200), bits(200), (a, b) => {
      const na = a.reduce((s, v) => s + v, 0), nb = b.reduce((s, v) => s + v, 0);
      fc.pre(na > 0 && nb > 0);
      const ab = volumeScores(a, b), ba = volumeScores(b, a);
      expect(ab.iou).toBeCloseTo(ba.iou, 12);
      expect((ab.excessPct * nb) / 100).toBeCloseTo((ba.missingPct * na) / 100, 9); // onlyA
      expect((ab.missingPct * nb) / 100).toBeCloseTo((ba.excessPct * na) / 100, 9); // onlyB
    }));
  });
  it('IoU is in [0, 1] and a disjoint pair scores 0', () => {
    fc.assert(fc.property(bits(100), bits(100), (a, b) => {
      const s = volumeScores(a, b);
      expect(s.iou).toBeGreaterThanOrEqual(0); expect(s.iou).toBeLessThanOrEqual(1);
    }));
    expect(volumeScores([1, 1, 0, 0], [0, 0, 1, 1]).iou).toBe(0);
  });
});

describe('nearest-surface queries', () => {
  it('the grid index returns the same distance as a brute-force search over all triangles', () => {
    const m = merge(icosphere(2, 0.4), translate(box([-0.2, -0.1, -0.3], [0.3, 0.2, 0.1]), [0.5, 0.1, 0]));
    const index = new TriIndex(m);
    const rnd = mulberry32(7);
    for (let n = 0; n < 300; n++) {
      const p = [rnd() * 3 - 1.5, rnd() * 3 - 1.5, rnd() * 3 - 1.5] as const;
      let best = Infinity;
      for (let t = 0; t < m.triangleCount; t++) {
        const v = (k: number) => { const i = 3 * m.indices[3 * t + k]!; return [m.positions[i]!, m.positions[i + 1]!, m.positions[i + 2]!] as const; };
        best = Math.min(best, pointTriangleSq(p[0], p[1], p[2], v(0), v(1), v(2)));
      }
      expect(index.nearest(p[0], p[1], p[2]).d2).toBeCloseTo(best, 10);
    }
  });
  it('area-uniform samples lie on the surface and are repeatable', () => {
    const m = icosphere(2, 2);
    const a = sampleSurface(m, 500, 3), b = sampleSurface(m, 500, 3);
    expect(Array.from(a.points)).toEqual(Array.from(b.points));
    const index = new TriIndex(m);
    for (let n = 0; n < 500; n++) expect(index.nearest(a.points[3 * n]!, a.points[3 * n + 1]!, a.points[3 * n + 2]!).d2).toBeLessThan(1e-9);
  });
});

describe('surface error', () => {
  it('a mesh against itself has zero distance and zero normal angle in both directions', () => {
    fc.assert(fc.property(fc.record({ level: fc.integer({ min: 0, max: 3 }), r: fc.double({ min: 0.2, max: 3, noNaN: true }) }), ({ level, r }) => {
      const m = icosphere(level, r);
      const e = surfaceError(m, m, 400);
      for (const d of [e.candidateToReference, e.referenceToCandidate]) {
        expect(d.distance.max).toBeLessThan(1e-5 * r);
        expect(d.normalAngleDeg.p95).toBeLessThan(0.1);
      }
    }), { numRuns: 20 });
  });
  it('a box against itself is zero as well', () => {
    const m = box([-0.3, -0.5, -0.2], [0.3, 0.5, 0.2]);
    const e = surfaceError(m, m, 400);
    expect(e.candidateToReference.distance.max).toBeLessThan(1e-6);
    expect(e.referenceToCandidate.normalAngleDeg.max).toBeLessThan(0.1);
  });
  it('concentric finely tessellated spheres of radius r and r + d are d apart in both directions, with matching normals', () => {
    fc.assert(fc.property(fc.double({ min: 0.5, max: 2, noNaN: true }), fc.double({ min: 0.02, max: 0.5, noNaN: true }), (r, d) => {
      const inner = icosphere(4, r), outer = icosphere(3, r + d); // different tessellations on purpose
      const e = surfaceError(outer, inner, 1500);
      const tolerance = 0.01 * (r + d); // chord sagitta of the coarser sphere is about 0.0024 of its radius
      for (const dir of [e.candidateToReference, e.referenceToCandidate]) {
        expect(Math.abs(dir.distance.mean - d)).toBeLessThan(tolerance);
        expect(Math.abs(dir.distance.p95 - d)).toBeLessThan(tolerance);
        expect(dir.normalAngleDeg.p95).toBeLessThan(10);
      }
    }), { numRuns: 15 });
  });
  it('a sphere shrunk by a known factor is off by exactly that radial amount', () => {
    const e = surfaceError(icosphere(4, 1), icosphere(4, 0.8), 800);
    expect(e.candidateToReference.distance.mean).toBeCloseTo(0.2, 2);
    expect(e.referenceToCandidate.distance.max).toBeLessThan(0.2 + 0.01);
  });
});

describe('topology and validity', () => {
  it('a cube has one component and genus 0; two separate cubes have two components', () => {
    const c = box([0, 0, 0], [1, 1, 1]);
    expect(topology(c)).toMatchObject({ components: 1, genus: 0 });
    fc.assert(fc.property(fc.double({ min: 1.5, max: 5, noNaN: true }), (gap) => {
      expect(topology(merge(c, translate(c, [gap, 0, 0]))).components).toBe(2);
    }));
  });
  it('generated tori have genus 1, and a torus plus a sphere has genus 1 in two components', () => {
    fc.assert(fc.property(fc.integer({ min: 6, max: 24 }), fc.integer({ min: 4, max: 12 }), (segs, rings) => {
      const t = torus(1, 0.3, segs, rings);
      expect(topology(t)).toMatchObject({ components: 1, genus: 1 });
      expect(topology(merge(t, translate(icosphere(1, 0.2), [5, 0, 0])))).toMatchObject({ components: 2, genus: 1 });
    }), { numRuns: 20 });
  });
  it('accepts closed outward meshes and reports a flipped mesh as a winding failure', () => {
    for (const m of [box([0, 0, 0], [1, 2, 3]), icosphere(2, 1), torus(1, 0.3, 16, 8)]) {
      expect(signedVolume(m)).toBeGreaterThan(0);
      expect(validity(m)).toMatchObject({ finite: true, validIndices: true, closed: true, manifold: true, consistentWinding: true, degenerateTriangles: 0, ok: true });
      const f = validity(flip(m));
      expect(f.consistentWinding).toBe(false);
      expect(f.ok).toBe(false);
    }
  });
  it('reports an open mesh, a non-finite coordinate, a bad index and a zero-area triangle', () => {
    const c = box([0, 0, 0], [1, 1, 1]);
    expect(validity({ ...c, indices: c.indices.slice(3), triangleCount: c.triangleCount - 1 }).closed).toBe(false);
    const nan = c.positions.slice(); nan[4] = NaN;
    expect(validity({ ...c, positions: nan }).finite).toBe(false);
    const bad = c.indices.slice(); bad[0] = 99;
    expect(validity({ ...c, indices: bad }).validIndices).toBe(false);
    const flat = c.positions.slice(); flat[3 * 1] = 0; flat[3 * 1 + 1] = 0; flat[3 * 1 + 2] = 0; // vertex 1 onto vertex 0
    expect(validity({ ...c, positions: flat }).degenerateTriangles).toBeGreaterThan(0);
  });
});

describe('axis-aligned share (diagnostic)', () => {
  it('is 1 for a box and small for a fine sphere', () => {
    expect(axisAlignedShare(box([0, 0, 0], [1, 2, 3]))).toBeCloseTo(1, 12);
    expect(axisAlignedShare(icosphere(4, 1))).toBeLessThan(0.1);
  });
  it('a share is between 0 and 1 for any box, whatever its size', () => {
    fc.assert(fc.property(fc.double({ min: 0.1, max: 5, noNaN: true }), fc.double({ min: 0.1, max: 5, noNaN: true }), (a, b) => {
      const s = axisAlignedShare(box([0, 0, 0], [a, b, 1]));
      expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(1);
    }));
  });
});

describe('boundary displacement and projected area change', () => {
  it('a mask against itself has displacement 0 and area change 0', () => {
    fc.assert(fc.property(fc.integer({ min: 8, max: 60 }), (R) => {
      const m = disc(128, R);
      expect(boundaryDisplacement(m, m)).toMatchObject({ p95: 0, max: 0 });
      expect(projectedAreaChangePct(m, m)).toBe(0);
    }), { numRuns: 15 });
  });
  it('rasterised concentric discs of radius R and R + k differ by k pixels within one pixel, at the 95th percentile and the maximum', () => {
    fc.assert(fc.property(fc.integer({ min: 10, max: 50 }), fc.integer({ min: 1, max: 10 }), (R, k) => {
      const d = boundaryDisplacement(disc(160, R), disc(160, R + k));
      expect(Math.abs(d.p95 - k)).toBeLessThanOrEqual(1);
      expect(Math.abs(d.max - k)).toBeLessThanOrEqual(1);
    }), { numRuns: 25 });
  });
  it('the two silhouette measures are separate: moving a disc changes the displacement and not the area, growing it changes both', () => {
    const a = disc(200, 40);
    const moved: Mask = { width: 200, height: 200, data: new Uint8Array(200 * 200) };
    for (let r = 0; r < 200; r++) for (let c = 8; c < 200; c++) moved.data[r * 200 + c] = a.data[r * 200 + c - 8]!;
    expect(projectedAreaChangePct(moved, a)).toBe(0);
    expect(boundaryDisplacement(moved, a).max).toBeGreaterThan(0);
    const grown = disc(200, 44);
    expect(projectedAreaChangePct(grown, a)).toBeGreaterThan(15);
  });
  it('the projection of a sphere mesh matches the disc of its radius, in pixels and in area', () => {
    // Model unit 1 = 100 pixels; a sphere of radius 0.3 is a disc of radius 30 pixels, centered in a 100 x 100 mask.
    const sphere = icosphere(4, 0.3);
    const size = { W: 1, H: 1, D: 1 };
    const frame = { x: 0, y: 0, w: 100, h: 100 };
    const mask = disc(100, 30);
    for (const view of ['front', 'side', 'top'] as const) {
      const raster = rasterizeProjection(sphere, projector(view, frame, size), 100, 100);
      expect(Math.abs(projectedAreaChangePct(raster, mask))).toBeLessThan(3);
      const s = viewSilhouette(sphere, mask, view, frame, size, 64);
      expect(s.displacementPx.max).toBeLessThanOrEqual(1.5);
      expect(s.displacementModel.max).toBeCloseTo(s.displacementPx.max * 0.01, 9);
    }
  });
  it('a view of a mesh that covers a smaller silhouette reports the shortfall as displacement and a negative area change', () => {
    const frame = { x: 0, y: 0, w: 100, h: 100 }, size = { W: 1, H: 1, D: 1 };
    const s = viewSilhouette(icosphere(4, 0.25), disc(100, 30), 'front', frame, size, 64);
    expect(s.areaChangePct).toBeLessThan(-20);
    expect(Math.abs(s.displacementPx.p95 - 5)).toBeLessThanOrEqual(1.5);
  });
});

describe('thin part widths', () => {
  it('finds the width of separate legs at a fixed height, and 0 where the part is missing', () => {
    const leg = (x: number, w: number) => box([x, 0, 0], [x + w, 1, w]);
    const m = merge(merge(leg(0, 0.2), leg(1, 0.1)), box([-1, 1, -1], [3, 1.2, 1])); // two legs under a slab
    const w = thinWidths(m, [0.3, 0.9]);
    expect(w[0]).toMatchObject({ loops: 2 });
    expect(w[0]!.minWidth).toBeCloseTo(0.1, 5);
    expect(thinWidths(m, [0.3], (l) => l.cx > 5)[0]).toMatchObject({ loops: 0, minWidth: 0 });
  });
  it('the loops of a slice of a sphere are one circle whose extents are the chord', () => {
    const r = 1, h = 0.6;
    const loops = sliceLoops(icosphere(4, r), h);
    expect(loops).toHaveLength(1);
    const chord = 2 * Math.sqrt(r * r - h * h);
    expect(loops[0]!.extentX).toBeGreaterThan(chord * 0.97);
    expect(loops[0]!.extentX).toBeLessThanOrEqual(chord * 1.01);
  });
});

describe('percentile', () => {
  it('is the nearest rank and stays inside the data', () => {
    fc.assert(fc.property(fc.array(fc.double({ min: -100, max: 100, noNaN: true }), { minLength: 1, maxLength: 80 }), (xs) => {
      const sorted = Float64Array.from(xs).sort();
      const p = percentile(sorted, 0.95);
      expect(p).toBeGreaterThanOrEqual(sorted[0]!); expect(p).toBeLessThanOrEqual(sorted[sorted.length - 1]!);
      expect(sorted.filter((v) => v <= p).length).toBeGreaterThanOrEqual(Math.ceil(0.95 * sorted.length));
    }));
  });
});
