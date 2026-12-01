import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { reconstructRound, roundField, rowRunExtents, ASSUMED_ROUND_LABEL } from './roundField';
import { reconstructSmooth, signedDistance } from './distance';
import { allFiniteAndInRange, edgeReport, signedVolume } from './meshCheck';
import { ellipse, mirrorHorizontal, polygon, rect, renderShapes, tightFrame, validateMask, type Mask, type Shape } from './mask';
import { validateViews } from './views';
import { ReconstructionError } from './errors';
import { LimitError } from './limits';
import { spacingOf } from './field';
import type { Dims } from './convention';

const views = (front: Mask, side: Mask, top?: Mask) =>
  validateViews({ front, side: { camera: 'left', mask: side }, ...(top ? { top } : {}) }, { twoViewMode: true });
const full = (w: number, h: number): Mask => validateMask({ width: w, height: h, data: new Uint8Array(w * h).fill(1) });
const padIndex = (a: number, b: number, c: number, d: Dims) => (c * (d.ny + 2) + b) * (d.nx + 2) + a;
const insideVoxels = (field: Float32Array, d: Dims): number[] => {
  const out: number[] = [];
  for (let c = 1; c <= d.nz; c++) for (let b = 1; b <= d.ny; b++) for (let a = 1; a <= d.nx; a++) out.push(field[padIndex(a, b, c, d)]! < 0 ? 1 : 0);
  return out;
};

/** Front, side and top silhouettes of the axis-aligned ellipsoid with semi-axes (A, B, C) in length units, `px` pixels per unit. */
function ellipsoidMasks(A: number, B: number, C: number, px: number) {
  const w = (v: number) => Math.round(2 * v * px), pad = 2;
  const mask = (rx: number, ry: number) => renderShapes(w(rx) + 2 * pad, w(ry) + 2 * pad, [ellipse(w(rx) / 2 + pad, w(ry) / 2 + pad, (rx * px), (ry * px))]);
  return { front: mask(A, B), side: mask(C, B), top: mask(A, C) };
}

describe('sub-pixel run extents (rowRunExtents)', () => {
  it('a rectangle gives the whole-pixel edges at every row center and between (not in the outer half pixel next to a horizontal edge), so S3 equals the whole-pixel runs there', () => {
    const m = renderShapes(20, 12, [rect(4, 3, 15, 9)]);
    const d = signedDistance(m);
    for (const v of [3.5, 4.2, 6, 8.5]) expect(rowRunExtents(d, v)).toEqual([{ start: 4, end: 15 }]);
  });
  it('two separate runs are two extents; a hole row has no extent where the hole is', () => {
    const m = renderShapes(30, 8, [rect(2, 1, 10, 7), rect(14, 1, 26, 7)]);
    const runs = rowRunExtents(signedDistance(m), 4);
    expect(runs).toEqual([{ start: 2, end: 10 }, { start: 14, end: 26 }]);
  });
  it('a slanted edge: extents follow the edge within one pixel, never move backwards, and take half-pixel values', () => {
    // parallelogram: the left edge is x = 10 + (v - 4) * 10 / 32. Extents come from the distance of a binary mask,
    // so they follow the edge in steps of about half a pixel, not exactly.
    const d = signedDistance(renderShapes(60, 40, [polygon([[10, 4], [40, 4], [50, 36], [20, 36]])]));
    const starts: number[] = [];
    for (let v = 12; v <= 28; v += 0.5) starts.push(rowRunExtents(d, v)[0]!.start);
    starts.forEach((s, n) => {
      expect(Math.abs(s - (10 + ((12 + 0.5 * n) - 4) * 10 / 32))).toBeLessThanOrEqual(1);
      if (n > 0) expect(s).toBeGreaterThanOrEqual(starts[n - 1]!);
    });
    expect(starts.some((s) => s % 1 !== 0)).toBe(true);
  });
  it('a row outside the silhouette has no extent', () => {
    const m = renderShapes(20, 12, [rect(4, 3, 15, 9)]);
    expect(rowRunExtents(signedDistance(m), 1.5)).toEqual([]);
  });
});

describe('axis-aligned ellipsoid (a case that satisfies the exponent-2 assumption)', () => {
  // Each horizontal slice of an axis-aligned ellipsoid is an ellipse whose half axes equal the front and side
  // half widths at that height. This test uses that special case; it is not a claim about other shapes.
  const check = (A: number, B: number, C: number, n: number) => {
    const m = ellipsoidMasks(A, B, C, 300);
    const dims = { nx: n, ny: n, nz: n };
    const r = reconstructRound(views(m.front, m.side, m.top), { dims });
    const a = r.size.W / 2, b = r.size.H / 2, c = r.size.D / 2; // semi axes the reconstruction uses (frame sizes)
    const sp = spacingOf(dims, r.size);
    const tol = 0.5 * Math.max(sp.x, sp.y, sp.z);
    const implicit = (x: number, y: number, z: number) => {
      const f = (x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2 - 1;
      const g = 2 * Math.hypot(x / (a * a), y / (b * b), z / (c * c));
      return g > 1e-12 ? f / g : -Math.min(a, b, c);
    };
    let wrongSign = 0, farVertices = 0;
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * sp.x, y = (j + 0.5 - n / 2) * sp.y, z = (k + 0.5 - n / 2) * sp.z;
      const d = implicit(x, y, z);
      const inside = r.field[padIndex(i + 1, j + 1, k + 1, dims)]! < 0;
      if (Math.abs(d) > tol && inside !== d < 0) wrongSign++;
    }
    for (let v = 0; v < r.mesh.vertexCount; v++) {
      const d = implicit(r.mesh.positions[3 * v]!, r.mesh.positions[3 * v + 1]!, r.mesh.positions[3 * v + 2]!);
      if (Math.abs(d) > tol) farVertices++;
    }
    return { r, wrongSign, farVertices, volumeRatio: signedVolume(r.mesh) / ((4 / 3) * Math.PI * a * b * c) };
  };
  it('agrees with the ellipsoid within half a voxel: inside signs away from the surface, and every surface vertex', () => {
    for (const [A, B, C] of [[0.35, 0.5, 0.25], [0.5, 0.5, 0.5], [0.2, 0.5, 0.45]] as const) {
      const { r, wrongSign, farVertices, volumeRatio } = check(A, B, C, 24);
      expect(r.status).toBe('ok');
      expect(wrongSign).toBe(0);
      expect(farVertices).toBe(0);
      expect(volumeRatio).toBeGreaterThan(0.93);
      expect(volumeRatio).toBeLessThan(1.07);
    }
  });
  it('holds for generated semi-axes and grid sizes (property)', () => {
    fc.assert(fc.property(
      fc.double({ min: 0.2, max: 0.5, noNaN: true }), fc.double({ min: 0.3, max: 0.5, noNaN: true }), fc.double({ min: 0.2, max: 0.5, noNaN: true }), fc.integer({ min: 16, max: 28 }),
      (A, B, C, n) => {
        const { wrongSign, farVertices } = check(A, B, C, n);
        return wrongSign === 0 && farVertices === 0;
      }), { numRuns: 8 });
  });
});

describe('strict hull and exponent', () => {
  const arbMask = (w: number, h: number) =>
    fc.array(fc.record({ x: fc.integer({ min: 1, max: w - 2 }), y: fc.integer({ min: 1, max: h - 2 }), rx: fc.integer({ min: 2, max: 6 }), ry: fc.integer({ min: 2, max: 6 }), box: fc.boolean() }), { minLength: 1, maxLength: 3 })
      .map((parts): Mask => renderShapes(w, h, parts.map((p): Shape => (p.box ? rect(p.x - p.rx, p.y - p.ry, p.x + p.rx, p.y + p.ry) : ellipse(p.x, p.y, p.rx, p.ry)))));
  const arbViews = fc.tuple(arbMask(24, 20), arbMask(18, 20), arbMask(24, 18));
  const dims: Dims = { nx: 14, ny: 12, nz: 10 };
  it('never exceeds the strict hull field: field >= the Smooth (distance) field at every sample', () => {
    fc.assert(fc.property(arbViews, ([f, s, t]) => {
      const v = views(f, s, t);
      const round = roundField(v, { dims });
      const hull = reconstructSmooth(v, { dims });
      for (let n = 0; n < hull.field.length; n++) if (round.field[n]! < hull.field[n]! - 1e-6) return false;
      return true;
    }), { numRuns: 25 });
  });
  it('raising the exponent never removes an inside sample, and the inside set stays within the hull', () => {
    fc.assert(fc.property(arbViews, fc.double({ min: 1, max: 3, noNaN: true }), fc.double({ min: 0, max: 4, noNaN: true }), ([f, s, t], e, extra) => {
      const v = views(f, s, t);
      const lo = insideVoxels(roundField(v, { dims, exponent: e }).field, dims);
      const hi = insideVoxels(roundField(v, { dims, exponent: e + extra }).field, dims);
      const hull = insideVoxels(reconstructSmooth(v, { dims }).field, dims);
      return lo.every((x, n) => x <= hi[n]! && hi[n]! <= hull[n]!);
    }), { numRuns: 25 });
  });
  it('rectangle silhouettes give a whole-pixel elliptic cylinder: the field is the exponent-2 ellipse of the run', () => {
    const v = views(full(8, 6), full(8, 6), full(8, 8));
    const r = roundField(v, { dims: { nx: 8, ny: 3, nz: 8 } });
    const d = { nx: 8, ny: 3, nz: 8 };
    for (let k = 0; k < 8; k++) for (let i = 0; i < 8; i++) {
      const xn = (i + 0.5 - 4) / 4, zn = (k + 0.5 - 4) / 4; // run half width = half the box on both axes
      const expectInside = xn * xn + zn * zn < 1 - 1e-9;
      expect(r.field[padIndex(i + 1, 2, k + 1, d)]! < 0).toBe(expectInside);
    }
  });
  it('mirroring the front and top views mirrors the field along X (tolerance 1e-4)', () => {
    fc.assert(fc.property(arbViews, ([f, s, t]) => {
      const a = roundField(views(f, s, t), { dims });
      const b = roundField(views(mirrorHorizontal(f), s, mirrorHorizontal(t)), { dims });
      const sx = dims.nx + 2;
      for (let c = 0; c < dims.nz + 2; c++) for (let bb = 0; bb < dims.ny + 2; bb++) for (let x = 0; x < sx; x++) {
        const p = a.field[(c * (dims.ny + 2) + bb) * sx + x]!, q = b.field[(c * (dims.ny + 2) + bb) * sx + (sx - 1 - x)]!;
        if (Math.abs(p - q) > 1e-4) return false;
      }
      return true;
    }), { numRuns: 15 });
  });
  it('is deterministic: the same inputs give identical field bytes', () => {
    const m = ellipsoidMasks(0.3, 0.5, 0.2, 100);
    const v = views(m.front, m.side, m.top);
    const a = roundField(v, { dims: { nx: 16, ny: 16, nz: 16 } }).field, b = roundField(v, { dims: { nx: 16, ny: 16, nz: 16 } }).field;
    expect(Buffer.from(a.buffer).equals(Buffer.from(b.buffer))).toBe(true);
  });
});

describe('light field smoothing', () => {
  const m = ellipsoidMasks(0.3, 0.5, 0.22, 120);
  const v = views(m.front, m.side, m.top);
  const dims: Dims = { nx: 20, ny: 20, nz: 20 };
  it('radius 0 leaves the field unchanged; the outermost layer stays outside', () => {
    const plain = roundField(v, { dims });
    const zero = roundField(v, { dims, smoothing: { kind: 'physical', radius: 0 } });
    expect(Buffer.from(zero.field.buffer).equals(Buffer.from(plain.field.buffer))).toBe(true);
    const sm = roundField(v, { dims, smoothing: { kind: 'physical', radius: 0.016 } });
    for (let c = 0; c < 22; c++) for (let b = 0; b < 22; b++) for (let a = 0; a < 22; a++) {
      if (a === 0 || b === 0 || c === 0 || a === 21 || b === 21 || c === 21) expect(sm.field[padIndex(a, b, c, dims)]!).toBeGreaterThan(0);
    }
    expect(sm.sigmas).not.toBeNull();
  });
  it('physical smoothing uses per-axis sigma radius / spacing', () => {
    const sm = roundField(v, { dims, smoothing: { kind: 'physical', radius: 0.016 } });
    const sp = spacingOf(dims, sm.size);
    expect(sm.sigmas!.x).toBeCloseTo(0.016 / sp.x, 9);
    expect(sm.sigmas!.z).toBeCloseTo(0.016 / sp.z, 9);
  });
  it('with and without smoothing the surface is finite, closed and consistently wound', () => {
    for (const smoothing of [undefined, { kind: 'physical', radius: 0.016 } as const, { kind: 'voxels', radius: 1 } as const]) {
      const r = reconstructRound(v, { dims, smoothing });
      expect(allFiniteAndInRange(r.mesh)).toBe(true);
      const e = edgeReport(r.mesh);
      expect(e.watertight).toBe(true);
      expect(e.duplicateDirected).toBe(0);
      expect(signedVolume(r.mesh)).toBeGreaterThan(0);
    }
  });
});

describe('labels, limits and errors', () => {
  const m = ellipsoidMasks(0.3, 0.5, 0.2, 60);
  const v = views(m.front, m.side, m.top);
  it('carries the assumption label and note, separate from the strict hull', () => {
    const r = roundField(v, { dims: { nx: 8, ny: 8, nz: 8 } });
    expect(r.assumption).toBe(ASSUMED_ROUND_LABEL);
    expect(r.notes.join(' ')).toMatch(/assumption/i);
  });
  it('rejects an exponent below 1 and a grid over the voxel limit before allocating', () => {
    expect(() => roundField(v, { dims: { nx: 8, ny: 8, nz: 8 }, exponent: 0.5 })).toThrow(ReconstructionError);
    expect(() => roundField(v, { dims: { nx: 8, ny: 8, nz: 8 }, smoothing: { kind: 'voxels', radius: -1 } })).toThrow(ReconstructionError);
    expect(() => roundField(v, { dims: { nx: 400, ny: 400, nz: 400 } })).toThrow(LimitError);
  });
  it('an empty intersection gives an empty mesh and the empty status', () => {
    // the top frame lies entirely outside its image, so no voxel center is inside the top silhouette
    const r = reconstructRound(views(full(10, 10), full(10, 10), full(10, 10)), { dims: { nx: 8, ny: 6, nz: 8 }, frames: { top: { x: 20, y: 0, w: 10, h: 10 } } });
    expect(r.status).toBe('empty intersection');
    expect(r.mesh.triangleCount).toBe(0);
  });
});
describe('local depth (assumption, off by default) and marching cubes extractor (task Q5)', () => {
  // Figure: body 40 wide and 80 deep (deeper than wide), shoulder bar joining two arms 30 wide, arms separated from
  // the body in the front view at heights 30..70. Front 120 x 100 px, side 80 x 100 px, top 120 x 80 px.
  const figure = () => {
    const front = renderShapes(120, 100, [rect(40, 0, 80, 100), rect(0, 20, 120, 30), rect(0, 30, 30, 70), rect(90, 30, 120, 70)]);
    return views(front, full(80, 100), full(120, 80));
  };
  const dims: Dims = { nx: 48, ny: 40, nz: 32 };
  const depthAt = (field: Float32Array, i: number, j: number) => {
    let n = 0;
    for (let k = 0; k < dims.nz; k++) if (field[padIndex(i + 1, j + 1, k + 1, dims)]! < 0) n++;
    return n;
  };
  it('off by default: the option absent and false give identical fields', () => {
    const a = roundField(figure(), { dims }), b = roundField(figure(), { dims, localDepth: false });
    expect(Buffer.from(a.field.buffer).equals(Buffer.from(b.field.buffer))).toBe(true);
    expect(a.notes.join(' ')).not.toMatch(/Local depth/);
  });
  it('caps the separated arms at their width and leaves the body, deeper than it is wide, at its depth', () => {
    const off = roundField(figure(), { dims }), on = roundField(figure(), { dims, localDepth: true });
    const sp = spacingOf(dims, on.size);
    const j = Math.floor(dims.ny * 0.5); // height 0.5 is inside the arm rows (heights 0.3 to 0.7 from the top)
    const armI = Math.floor(dims.nx * 0.125), bodyI = Math.floor(dims.nx * 0.5); // arm center x = 15 px, body center x = 60 px
    const armWidth = 0.3 * on.size.W / 1.2, bodyDepth = on.size.D;
    expect(depthAt(off.field, armI, j) * sp.z).toBeGreaterThan(0.6 * bodyDepth); // full depth without the option
    expect(depthAt(on.field, armI, j) * sp.z).toBeLessThanOrEqual(armWidth + 2 * sp.z);
    expect(depthAt(on.field, armI, j) * sp.z).toBeGreaterThan(armWidth - 2 * sp.z);
    // body columns: identical samples with and without the option, in every row
    for (let b = 1; b <= dims.ny; b++) for (let c = 1; c <= dims.nz; c++) for (let a = 1 + Math.ceil(dims.nx * 0.34); a <= Math.floor(dims.nx * 0.66); a++) {
      expect(on.field[padIndex(a, b, c, dims)]).toBe(off.field[padIndex(a, b, c, dims)]);
    }
    expect(on.notes.join(' ')).toMatch(/assumption|drawings do not show/i);
  });
  it('treats near-equal separated parts alike, with and without a wider body (main body fraction 0.8)', () => {
    const part = (x0: number, x1: number) => rect(x0, 30, x1, 70);
    const depths = (front: Mask, ax: number, bx: number, w: number) => {
      const v = (t: Mask) => views(front, full(80, 100), t);
      const off = roundField(v(full(w, 80)), { dims }), on = roundField(v(full(w, 80)), { dims, localDepth: true });
      const j = Math.floor(dims.ny * 0.5), sp = spacingOf(dims, on.size);
      const at = (f: typeof on, px: number) => depthAt(f.field, Math.floor((dims.nx * px) / w), j) * sp.z;
      return { sp, offA: at(off, ax), offB: at(off, bx), onA: at(on, ax), onB: at(on, bx) };
    };
    // no body: parts 30 and 31 px wide; both count as main body, so neither is capped
    const two = depths(renderShapes(71, 100, [part(0, 30), part(40, 71)]), 15, 55, 71);
    expect(two.onA).toBe(two.offA);
    expect(two.onB).toBe(two.offB);
    expect(Math.abs(two.onA - two.onB)).toBeLessThanOrEqual(two.sp.z);
    // wider body (50 px, full height): both parts are under 0.8 of it and both are capped alike
    const three = depths(renderShapes(131, 100, [part(0, 30), rect(40, 0, 90, 100), part(100, 131)]), 15, 115, 131);
    expect(three.onA).toBeLessThan(0.6 * three.offA);
    expect(three.onB).toBeLessThan(0.6 * three.offB);
    expect(Math.abs(three.onA - three.onB)).toBeLessThanOrEqual(three.sp.z);
  });
  it('a body that is the only run in every row is unchanged, byte for byte (single-run rows)', () => {
    const m = ellipsoidMasks(0.3, 0.5, 0.25, 60);
    const v = views(m.front, m.side, m.top);
    const a = roundField(v, { dims: { nx: 16, ny: 16, nz: 16 } }), b = roundField(v, { dims: { nx: 16, ny: 16, nz: 16 }, localDepth: true });
    expect(Buffer.from(a.field.buffer).equals(Buffer.from(b.field.buffer))).toBe(true);
  });
  it('never adds a voxel and changes only rows whose front view has two or more runs (property)', () => {
    const arbMask = (w: number, h: number) =>
      fc.array(fc.record({ x: fc.integer({ min: 1, max: w - 2 }), y: fc.integer({ min: 1, max: h - 2 }), rx: fc.integer({ min: 2, max: 6 }), ry: fc.integer({ min: 2, max: 6 }), box: fc.boolean() }), { minLength: 1, maxLength: 4 })
        .map((parts): Mask => renderShapes(w, h, parts.map((p): Shape => (p.box ? rect(p.x - p.rx, p.y - p.ry, p.x + p.rx, p.y + p.ry) : ellipse(p.x, p.y, p.rx, p.ry)))));
    const d: Dims = { nx: 14, ny: 12, nz: 10 };
    fc.assert(fc.property(fc.tuple(arbMask(30, 20), arbMask(18, 20), arbMask(30, 18)), ([f, s, t]) => {
      const v = views(f, s, t);
      const off = roundField(v, { dims: d }), on = roundField(v, { dims: d, localDepth: true });
      const frame = tightFrame(v.front);
      const fd = signedDistance(v.front);
      for (let b = 1; b <= d.ny; b++) {
        const runs = rowRunExtents(fd, frame.y + ((d.ny - 1 - (b - 1) + 0.5) / d.ny) * frame.h).length;
        for (let c = 1; c <= d.nz; c++) for (let a = 1; a <= d.nx; a++) {
          const x = off.field[padIndex(a, b, c, d)]!, y = on.field[padIndex(a, b, c, d)]!;
          if (y < 0 && !(x < 0)) return false; // adds a voxel
          if (runs <= 1 && x !== y) return false; // changes a single-run row
        }
      }
      return true;
    }), { numRuns: 25 });
  });
  it("extractor 'mc' uses the same field as surface nets and gives a closed, consistently wound mesh, with local depth too", () => {
    for (const localDepth of [false, true]) {
      const smoothing = { kind: 'physical', radius: 0.016 } as const;
      const nets = reconstructRound(figure(), { dims, localDepth, smoothing });
      const mc = reconstructRound(figure(), { dims, localDepth, smoothing, extractor: 'mc' });
      expect(Buffer.from(mc.field.buffer).equals(Buffer.from(nets.field.buffer))).toBe(true);
      expect(allFiniteAndInRange(mc.mesh)).toBe(true);
      const e = edgeReport(mc.mesh);
      expect(e.watertight).toBe(true);
      expect(e.duplicateDirected).toBe(0);
      expect(signedVolume(mc.mesh)).toBeGreaterThan(0);
    }
  });
  it('is deterministic: the same inputs give identical mesh bytes', () => {
    const o = { dims, localDepth: true, extractor: 'mc', smoothing: { kind: 'physical', radius: 0.016 } } as const;
    const a = reconstructRound(figure(), o).mesh, b = reconstructRound(figure(), o).mesh;
    expect(Buffer.from(a.positions.buffer).equals(Buffer.from(b.positions.buffer))).toBe(true);
    expect(Buffer.from(a.indices.buffer).equals(Buffer.from(b.indices.buffer))).toBe(true);
  });
});
