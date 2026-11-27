import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { tightFrame, type Mask } from '../reconstruction/mask';
import { projectVoxel, type Dims, type Frame, type ViewName } from '../reconstruction/convention';
import { BLENDER_SHAPE_NAMES, masksFromData, type BlenderShapeData } from '../reconstruction/blenderData';
import { cubeMasks, steppedMasks } from '../reconstruction/fixtures';
import { compareViews, lineProfiles, MAX_DISAGREEING_LINES, PROFILE_LINES, type ViewInput } from './consistency';

const maskOf = (w: number, h: number, inside: (c: number, r: number) => boolean): Mask => {
  const data = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) data[r * w + c] = inside(c, r) ? 1 : 0;
  return { width: w, height: h, data };
};
const full = (m: Mask): Frame => ({ x: 0, y: 0, w: m.width, h: m.height });
const views = (front: Mask, side: Mask, top?: Mask, ff?: Frame[]): ViewInput[] => {
  const out: ViewInput[] = [
    { view: 'front', mask: front, frame: ff?.[0] ?? tightFrame(front) },
    { view: 'side', mask: side, frame: ff?.[1] ?? tightFrame(side) },
  ];
  if (top) out.push({ view: 'top', mask: top, frame: ff?.[2] ?? tightFrame(top) });
  return out;
};

// Independent copy of the convention: a voxel solid rendered into three masks of size n x n.
function renderSolid(solid: boolean[], dims: Dims): { front: Mask; side: Mask; top: Mask } {
  const { nx, ny, nz } = dims;
  const f = new Uint8Array(nx * ny);
  const s = new Uint8Array(nz * ny);
  const t = new Uint8Array(nx * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        if (!solid[(k * ny + j) * nx + i]) continue;
        f[(ny - 1 - j) * nx + i] = 1; // u -> +X, v -> -Y
        s[(ny - 1 - j) * nz + (nz - 1 - k)] = 1; // u -> -Z, v -> -Y
        t[k * nx + i] = 1; // u -> +X, v -> +Z
      }
  return {
    front: { width: nx, height: ny, data: f },
    side: { width: nz, height: ny, data: s },
    top: { width: nx, height: nz, data: t },
  };
}

describe('lineProfiles', () => {
  it('marks bands that hold an inside pixel and ignores pixels outside the frame', () => {
    const m = maskOf(64, 64, (c, r) => r >= 10 && r < 20 && c >= 5);
    const p = lineProfiles(m, full(m));
    expect(p.rows.map((on, i) => (on ? i : -1)).filter((i) => i >= 0)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    const cropped = lineProfiles(m, { x: 0, y: 12, w: 64, h: 52 });
    expect(cropped.rows[0]).toBe(true);
  });

  it('counts pixels outside the image as outside', () => {
    const m = maskOf(10, 10, () => true);
    const p = lineProfiles(m, { x: 0, y: 0, w: 10, h: 20 });
    expect(p.rows.slice(0, 32).every(Boolean)).toBe(true);
    expect(p.rows.slice(33).some(Boolean)).toBe(false);
    const away = lineProfiles(m, { x: 50, y: 50, w: 10, h: 10 });
    expect(away.rows.some(Boolean) || away.cols.some(Boolean)).toBe(false);
  });
});

describe('compareViews', () => {
  it('identical views agree, for any size and any mask', () => {
    fc.assert(
      fc.property(fc.integer({ min: 4, max: 90 }), fc.integer({ min: 4, max: 90 }), fc.integer(), (w, h, seed) => {
        const m = maskOf(w, h, (c, r) => ((c * 31 + r * 17 + seed) >>> 0) % 3 === 0 || (c === 1 && r === 1));
        const rep = compareViews(views(m, m, m, [full(m), full(m), full(m)]));
        // front/side height and front/top width compare the same profile; depth compares side cols reversed with top rows.
        expect(rep.pairs.find((p) => p.dimension === 'height')!.count).toBe(0);
        expect(rep.pairs.find((p) => p.dimension === 'width')!.count).toBe(0);
      }),
      { numRuns: 60 },
    );
  });

  it('a random voxel solid rendered with full frames has zero mismatch in every pair', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 12 }),
        fc.integer({ min: 2, max: 12 }),
        fc.integer({ min: 2, max: 12 }),
        fc.array(fc.boolean(), { minLength: 12 * 12 * 12, maxLength: 12 * 12 * 12 }),
        (nx, ny, nz, bits) => {
          const solid = Array.from({ length: nx * ny * nz }, (_, i) => bits[i % bits.length]!);
          if (!solid.some(Boolean)) return;
          const { front, side, top } = renderSolid(solid, { nx, ny, nz });
          // Full frames: the three image extents come from one solid.
          const rep2 = compareViews(views(front, side, top, [full(front), full(side), full(top)]));
          expect(rep2.pairs.map((p) => p.count)).toEqual([0, 0, 0]);
          expect(rep2.ok).toBe(true);
        },
      ),
      { numRuns: 60 },
    );
  });

  it('matches the core projection: a solid seen through projectVoxel agrees', () => {
    const dims: Dims = { nx: 6, ny: 7, nz: 5 };
    const front = new Uint8Array(6 * 7);
    const side = new Uint8Array(5 * 7);
    const top = new Uint8Array(6 * 5);
    const fr = (w: number, h: number): Frame => ({ x: 0, y: 0, w, h });
    for (let k = 0; k < 5; k++)
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 6; i++) {
          if (!(i + j + k < 9 && i >= 1)) continue;
          for (const [v, arr, w, h] of [['front', front, 6, 7], ['side', side, 5, 7], ['top', top, 6, 5]] as const) {
            const px = projectVoxel(v as ViewName, i, j, k, dims, fr(w, h));
            arr[px.row * w + px.col] = 1;
          }
        }
    const rep = compareViews(
      views(
        { width: 6, height: 7, data: front },
        { width: 5, height: 7, data: side },
        { width: 6, height: 5, data: top },
        [fr(6, 7), fr(5, 7), fr(6, 5)],
      ),
    );
    expect(rep.pairs.map((p) => p.count)).toEqual([0, 0, 0]);
  });

  it('a view shifted by s lines is reported with 2s disagreeing lines, in either order', () => {
    fc.assert(
      fc.property(fc.integer({ min: 10, max: 30 }), fc.integer({ min: 1, max: 9 }), (len, s) => {
        const front = maskOf(64, 64, (_c, r) => r >= 5 && r < 5 + len);
        const side = maskOf(64, 64, (_c, r) => r >= 5 + s && r < 5 + s + len);
        const ff = [full(front), full(side)];
        const a = compareViews(views(front, side, undefined, ff)).pairs[0]!;
        expect(a.count).toBe(2 * s);
        expect(a.onlyFirst).toBe(s);
        expect(a.onlySecond).toBe(s);
        expect(a.lines).toEqual([...Array(s).keys()].map((i) => 5 + i).concat([...Array(s).keys()].map((i) => 5 + len + i)));
        expect(a.ok).toBe(s * 2 <= MAX_DISAGREEING_LINES);
      }),
    );
  });

  it('a view scaled to a taller silhouette is reported with the added lines', () => {
    fc.assert(
      fc.property(fc.integer({ min: 8, max: 30 }), fc.integer({ min: 1, max: 20 }), (len, extra) => {
        const front = maskOf(64, 64, (_c, r) => r < len);
        const side = maskOf(64, 64, (_c, r) => r < len + extra);
        const p = compareViews(views(front, side, undefined, [full(front), full(side)])).pairs[0]!;
        expect(p.count).toBe(extra);
        expect(p.onlySecond).toBe(extra);
        expect(p.onlyFirst).toBe(0);
        if (!p.ok) expect(p.message).toContain('side view has parts');
      }),
    );
  });

  it('erasing one line in one view lists exactly that line', () => {
    const base = maskOf(64, 64, () => true);
    for (const line of [0, 17, 63]) {
      const holed = maskOf(64, 64, (_c, r) => r !== line);
      const p = compareViews(views(base, holed, undefined, [full(base), full(holed)])).pairs[0]!;
      expect(p.lines).toEqual([line]);
      expect(p.count).toBe(1);
      expect(p.share).toBe(1 / PROFILE_LINES);
    }
  });

  it('does not depend on the order the views are listed, and the count is symmetric', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 63 }), { maxLength: 40 }), fc.integer({ min: 0, max: 5 }), (rows, perm) => {
        const set = new Set(rows);
        const front = maskOf(64, 64, (_c, r) => set.has(r) || r === 0);
        const side = maskOf(64, 64, (_c, r) => r < 40);
        const top = maskOf(64, 64, (c, r) => c < 50 && r < 30);
        const all = views(front, side, top, [full(front), full(side), full(top)]);
        const order = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][perm]!;
        const shuffled = order.map((i) => all[i]!);
        expect(compareViews(shuffled)).toEqual(compareViews(all));
        const swapped = compareViews([
          { view: 'front', mask: side, frame: full(side) },
          { view: 'side', mask: front, frame: full(front) },
        ]).pairs[0]!;
        const orig = compareViews(all).pairs[0]!;
        expect(swapped.count).toBe(orig.count);
        expect(swapped.lines).toEqual(orig.lines);
      }),
    );
  });

  it('reports height only when the top view is missing (two-view mode)', () => {
    const m = maskOf(64, 64, () => true);
    const rep = compareViews(views(m, m, undefined, [full(m), full(m)]));
    expect(rep.pairs.map((p) => p.dimension)).toEqual(['height']);
    expect(rep.findings).toEqual(['The views agree.']);
  });

  it('pairs the depth lines the way the convention does (side reversed against top rows)', () => {
    // Deep at the back (-Z): canonical side u -> -Z, so back is the right side of the side image; top row 0 is -Z.
    const side = maskOf(64, 64, (c) => c >= 48);
    const top = maskOf(64, 64, (_c, r) => r < 16);
    const rep = compareViews(views(side, side, top, [full(side), full(side), full(top)]));
    expect(rep.pairs.find((p) => p.dimension === 'depth')!.count).toBe(0);
    const flipped = maskOf(64, 64, (_c, r) => r >= 48);
    const bad = compareViews(views(side, side, flipped, [full(side), full(side), full(flipped)]));
    expect(bad.pairs.find((p) => p.dimension === 'depth')!.count).toBe(32);
  });

  it('warns in plain words, and does not warn at the threshold', () => {
    const a = maskOf(64, 64, (_c, r) => r < 30);
    const b = maskOf(64, 64, (_c, r) => r < 30 + MAX_DISAGREEING_LINES);
    const c = maskOf(64, 64, (_c, r) => r < 30 + MAX_DISAGREEING_LINES + 1);
    const ok = compareViews(views(a, b, undefined, [full(a), full(b)]));
    const bad = compareViews(views(a, c, undefined, [full(a), full(c)]));
    expect(ok.ok).toBe(true);
    expect(bad.ok).toBe(false);
    expect(bad.findings[0]).toBe(
      'The front and side views disagree on heights: the side view has parts at 4 of 64 heights where the front view is empty. Those parts cannot be built.',
    );
  });
});

describe('built-in examples have no warning with tight frames', () => {
  const check = (name: string, m: { front: Mask; side: Mask; top: Mask }) => {
    const rep = compareViews(views(m.front, m.side, m.top));
    expect(rep.pairs.map((p) => [p.dimension, p.count <= MAX_DISAGREEING_LINES]), name).toEqual([
      ['height', true],
      ['width', true],
      ['depth', true],
    ]);
    expect(rep.ok).toBe(true);
  };
  it('steps and cube', () => {
    check('steps', steppedMasks());
    check('cube', cubeMasks());
  });
  for (const name of BLENDER_SHAPE_NAMES) {
    it(name, async () => {
      const mod = (await import(`../reconstruction/fixtures-data/blender-${name}.json`)) as { default: unknown };
      check(name, masksFromData(mod.default as BlenderShapeData));
    });
  }
});
