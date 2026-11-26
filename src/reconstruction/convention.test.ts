import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  fwdIndex,
  revIndex,
  frontPixel,
  sidePixel,
  topPixel,
  projectVoxel,
  voxelCenter,
  type Dims,
  type Frame,
  type ViewName,
} from './convention';

const frame8: Frame = { x: 0, y: 0, w: 8, h: 8 };
const dims4: Dims = { nx: 4, ny: 4, nz: 4 };

describe('projection to the expected 2D position (hand-computed)', () => {
  it('front: u -> +X, v -> -Y (row 0 is the top)', () => {
    expect(frontPixel(0, 3, dims4, frame8)).toEqual({ col: 1, row: 1 });
    expect(frontPixel(3, 0, dims4, frame8)).toEqual({ col: 7, row: 7 });
    expect(frontPixel(0, 0, dims4, frame8)).toEqual({ col: 1, row: 7 });
  });

  it('canonical side (camera at +X): u -> -Z, so the back (k = 0) is on the image right', () => {
    expect(sidePixel(3, 0, dims4, frame8)).toEqual({ col: 7, row: 1 });
    expect(sidePixel(3, 3, dims4, frame8)).toEqual({ col: 1, row: 1 });
    expect(sidePixel(0, 3, dims4, frame8)).toEqual({ col: 1, row: 7 });
  });

  it('top (camera at +Y, image top is -Z): u -> +X, v -> +Z', () => {
    expect(topPixel(0, 0, dims4, frame8)).toEqual({ col: 1, row: 1 });
    expect(topPixel(3, 0, dims4, frame8)).toEqual({ col: 7, row: 1 });
    expect(topPixel(3, 3, dims4, frame8)).toEqual({ col: 7, row: 7 });
  });

  it('a frame offset shifts the pixel; a frame can start outside the image', () => {
    expect(frontPixel(0, 3, dims4, { x: 10, y: 20, w: 8, h: 8 })).toEqual({ col: 11, row: 21 });
    expect(frontPixel(0, 3, dims4, { x: -3, y: -3, w: 8, h: 8 })).toEqual({ col: -2, row: -2 });
  });

  it('handles different voxel and pixel counts without float error', () => {
    // 2 cells over 8 pixels: centers at 2 and 6.
    expect(fwdIndex(0, 2, 8)).toBe(2);
    expect(fwdIndex(1, 2, 8)).toBe(6);
    // 8 cells over 2 pixels: first four in pixel 0, last four in pixel 1.
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((a) => fwdIndex(a, 8, 2))).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    expect(revIndex(0, 8, 2)).toBe(1);
  });

  it('projectVoxel agrees with the per-view functions', () => {
    expect(projectVoxel('front', 1, 2, 3, dims4, frame8)).toEqual(frontPixel(1, 2, dims4, frame8));
    expect(projectVoxel('side', 1, 2, 3, dims4, frame8)).toEqual(sidePixel(2, 3, dims4, frame8));
    expect(projectVoxel('top', 1, 2, 3, dims4, frame8)).toEqual(topPixel(1, 3, dims4, frame8));
  });
});

describe('voxel centers', () => {
  it('are the centers of the cells of a box centered on the origin', () => {
    const dims: Dims = { nx: 2, ny: 2, nz: 2 };
    const size = { W: 2, H: 4, D: 6 };
    expect(voxelCenter(0, 0, 0, dims, size)).toEqual([-0.5, -1, -1.5]);
    expect(voxelCenter(1, 1, 1, dims, size)).toEqual([0.5, 1, 1.5]);
  });
});

const dimsArb = fc.record({
  nx: fc.integer({ min: 1, max: 9 }),
  ny: fc.integer({ min: 1, max: 9 }),
  nz: fc.integer({ min: 1, max: 9 }),
});
const frameArb = fc.record({
  x: fc.integer({ min: -5, max: 5 }),
  y: fc.integer({ min: -5, max: 5 }),
  w: fc.integer({ min: 1, max: 14 }),
  h: fc.integer({ min: 1, max: 14 }),
});

describe('pixel footprint (property)', () => {
  const views: ViewName[] = ['front', 'side', 'top'];
  for (const view of views) {
    it(`${view}: voxels sharing a pixel form a block along the depth axis and stay inside the frame`, () => {
      fc.assert(
        fc.property(dimsArb, frameArb, (dims, frame) => {
          type Group = { count: number; pairs: Set<string>; as: Set<number>; bs: Set<number> };
          const groups = new Map<string, Group>();
          for (let k = 0; k < dims.nz; k++)
            for (let j = 0; j < dims.ny; j++)
              for (let i = 0; i < dims.nx; i++) {
                const p = projectVoxel(view, i, j, k, dims, frame);
                expect(p.col).toBeGreaterThanOrEqual(frame.x);
                expect(p.col).toBeLessThan(frame.x + frame.w);
                expect(p.row).toBeGreaterThanOrEqual(frame.y);
                expect(p.row).toBeLessThan(frame.y + frame.h);
                // The two in-view axes, and the depth axis count.
                const [a, b] = view === 'front' ? [i, j] : view === 'side' ? [k, j] : [i, k];
                const key = `${p.col},${p.row}`;
                const g = groups.get(key) ?? { count: 0, pairs: new Set(), as: new Set(), bs: new Set() };
                g.count++;
                g.pairs.add(`${a},${b}`);
                g.as.add(a);
                g.bs.add(b);
                groups.set(key, g);
              }
          const depth = view === 'front' ? dims.nz : view === 'side' ? dims.nx : dims.ny;
          for (const g of groups.values()) {
            // Rectangle in the two view axes, and the full ray along the depth axis.
            expect(g.pairs.size).toBe(g.as.size * g.bs.size);
            expect(g.count).toBe(g.pairs.size * depth);
          }
        }),
        { numRuns: 60 },
      );
    });
  }
});
