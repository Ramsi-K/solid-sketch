import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ReconstructionError } from './errors';
import { voxelCenter, type Dims, type Frame } from './convention';
import { sizeFromFrames, topAspectWarning, TOP_ASPECT_TOLERANCE } from './sizing';

const thrown = (fn: () => unknown): ReconstructionError => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ReconstructionError);
    return e as ReconstructionError;
  }
  throw new Error('expected an error but none was thrown');
};

const frameArb = fc.record({
  x: fc.integer({ min: 0, max: 5 }),
  y: fc.integer({ min: 0, max: 5 }),
  w: fc.integer({ min: 1, max: 400 }),
  h: fc.integer({ min: 1, max: 400 }),
});
const heightArb = fc.double({ min: 0.01, max: 100, noNaN: true });

describe('width and default depth come from the frame aspect ratios (R4.2)', () => {
  it('hand-computed: H = 2, front 100x200, side 150x200 gives W = 1, D0 = 1.5', () => {
    const s = sizeFromFrames(2, { x: 0, y: 0, w: 100, h: 200 }, { x: 0, y: 0, w: 150, h: 200 });
    expect(s.size).toEqual({ W: 1, H: 2, D: 1.5 });
    expect(s.D0).toBe(1.5);
    expect(s.depthScale).toBe(1);
  });

  it('property: W / H equals the front aspect and D0 / H equals the side aspect', () => {
    fc.assert(
      fc.property(heightArb, frameArb, frameArb, (H, front, side) => {
        const s = sizeFromFrames(H, front, side);
        expect(s.size.W / H).toBeCloseTo(front.w / front.h, 9);
        expect(s.D0 / H).toBeCloseTo(side.w / side.h, 9);
        expect(s.size.H).toBe(H);
        expect(s.size.D).toBe(s.D0);
      }),
    );
  });

  it('pixel offsets and absolute sizes of the frames do not matter, only their aspect', () => {
    const a = sizeFromFrames(1, { x: 0, y: 0, w: 50, h: 100 }, { x: 3, y: 4, w: 30, h: 60 });
    const b = sizeFromFrames(1, { x: 9, y: 9, w: 500, h: 1000 }, { x: 0, y: 0, w: 300, h: 600 });
    expect(b.size).toEqual(a.size);
  });
});

describe('adjustable depth (R4.4)', () => {
  const dims: Dims = { nx: 3, ny: 4, nz: 5 };
  const front: Frame = { x: 0, y: 0, w: 80, h: 100 };
  const side: Frame = { x: 0, y: 0, w: 60, h: 100 };

  it('depthScale is D / D0', () => {
    expect(sizeFromFrames(1, front, side, 1.2).depthScale).toBeCloseTo(2, 12);
  });

  it('property: voxel z coordinates scale by D / D0; x and y are unchanged', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.05, max: 20, noNaN: true }), (D) => {
        const base = sizeFromFrames(1, front, side);
        const stretched = sizeFromFrames(1, front, side, D);
        for (let k = 0; k < dims.nz; k++)
          for (let j = 0; j < dims.ny; j++)
            for (let i = 0; i < dims.nx; i++) {
              const [x0, y0, z0] = voxelCenter(i, j, k, dims, base.size);
              const [x1, y1, z1] = voxelCenter(i, j, k, dims, stretched.size);
              expect(x1).toBe(x0);
              expect(y1).toBe(y0);
              expect(z1).toBeCloseTo(z0 * stretched.depthScale, 9);
            }
      }),
      { numRuns: 50 },
    );
  });

  it('keeps the silhouette pattern but not the proportions: a longer D stretches z only', () => {
    const base = sizeFromFrames(1, front, side);
    const deeper = sizeFromFrames(1, front, side, base.D0 * 2);
    expect(deeper.size.W).toBe(base.size.W);
    expect(deeper.size.H).toBe(base.size.H);
    expect(deeper.size.D / deeper.size.W).toBeCloseTo((base.size.D / base.size.W) * 2, 12);
  });
});

describe('invalid sizes are rejected with the field named (R7.5)', () => {
  const front: Frame = { x: 0, y: 0, w: 10, h: 10 };
  const side: Frame = { x: 0, y: 0, w: 10, h: 10 };
  const bad: unknown[] = [0, -1, NaN, Infinity, -Infinity, '2', null];

  it('height', () => {
    for (const v of bad) expect(thrown(() => sizeFromFrames(v as number, front, side)).field).toBe('height');
  });

  it('depth', () => {
    for (const v of [0, -1, NaN, Infinity, '2', null])
      expect(thrown(() => sizeFromFrames(1, front, side, v as number)).field).toBe('depth');
  });

  it('frames with a zero, negative or fractional size', () => {
    expect(thrown(() => sizeFromFrames(1, { x: 0, y: 0, w: 0, h: 10 }, side)).field).toBe('front frame.w');
    expect(thrown(() => sizeFromFrames(1, front, { x: 0, y: 0, w: 10, h: -2 })).field).toBe('side frame.h');
    expect(thrown(() => sizeFromFrames(1, front, { x: 0, y: 0, w: 10.5, h: 10 })).field).toBe('side frame.w');
  });
});

describe('top view aspect warning (R4.5)', () => {
  const size = { W: 1, H: 2, D: 1.5 }; // W : D = 0.6667

  it('no warning when the aspect matches within the tolerance', () => {
    expect(topAspectWarning({ x: 0, y: 0, w: 200, h: 300 }, size)).toBeNull();
    expect(topAspectWarning({ x: 0, y: 0, w: 204, h: 300 }, size)).toBeNull(); // +2%
  });

  it('warns when the aspect differs by more than the tolerance, with the numbers', () => {
    const w = topAspectWarning({ x: 0, y: 0, w: 300, h: 300 }, size);
    expect(w).not.toBeNull();
    expect(w).toContain('1.00');
    expect(w).toContain('0.67');
    expect(w).toContain('50%');
  });

  it('also warns when the top view is narrower than W : D (sign of the difference does not matter)', () => {
    // W : D = 0.6667; this top frame is 100 / 300 = 0.3333, which is 50% below.
    const w = topAspectWarning({ x: 0, y: 0, w: 100, h: 300 }, size);
    expect(w).not.toBeNull();
    expect(w).toContain('0.33');
    expect(w).toContain('50%');
    // Narrower by 2% stays quiet.
    expect(topAspectWarning({ x: 0, y: 0, w: 196, h: 300 }, size)).toBeNull();
  });

  it('the tolerance is 5% and the boundary is respected (property)', () => {
    expect(TOP_ASPECT_TOLERANCE).toBe(0.05);
    fc.assert(
      fc.property(fc.integer({ min: 10, max: 1000 }), (h) => {
        const wanted = size.W / size.D;
        const wInside = Math.round(h * wanted * 1.03);
        const wOutside = Math.round(h * wanted * 1.2);
        const aspectIn = wInside / h;
        const aspectOut = wOutside / h;
        const relIn = Math.abs(aspectIn - wanted) / wanted;
        const relOut = Math.abs(aspectOut - wanted) / wanted;
        expect(topAspectWarning({ x: 0, y: 0, w: wInside, h }, size) === null).toBe(relIn <= 0.05);
        expect(topAspectWarning({ x: 0, y: 0, w: wOutside, h }, size) === null).toBe(relOut <= 0.05);
      }),
    );
  });
});
