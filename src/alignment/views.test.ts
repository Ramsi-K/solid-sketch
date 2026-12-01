import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { assertFrame, fwdIndex, revIndex, sidePixel, topPixel, type Frame } from '../reconstruction/convention';
import { mirrorHorizontal, pixelAt, type Mask } from '../reconstruction/mask';
import { topAspectWarning } from '../reconstruction/sizing';
import { linkedDimensions } from './dimensions';
import { DIMENSION_VIEWS, gridLines, pairedFraction } from './grid';
import { mirrorFrame, mirrorFrameForTurns } from './mirror';
const frameArb = fc.record({ x: fc.integer({ min: -50, max: 50 }), y: fc.integer({ min: -50, max: 50 }),
  w: fc.integer({ min: 1, max: 300 }), h: fc.integer({ min: 1, max: 300 }) });
const maskArb = fc.tuple(fc.integer({ min: 1, max: 16 }), fc.integer({ min: 1, max: 16 })).chain(([width, height]) =>
  fc.uint8Array({ minLength: width * height, maxLength: width * height, min: 0, max: 1 }).map((data): Mask => ({ width, height, data })));
describe('mirrorFrameForTurns', () => {
  it('after an odd number of turns the frame flips up-down, matching the mask', () => {
    const f = { x: 1, y: 0, w: 2, h: 3 };
    expect(mirrorFrameForTurns(f, 5, 8, 1)).toEqual({ x: 1, y: 5, w: 2, h: 3 });
    expect(mirrorFrameForTurns(f, 5, 8, 3)).toEqual({ x: 1, y: 5, w: 2, h: 3 });
    expect(mirrorFrameForTurns(f, 5, 8, 2)).toEqual(mirrorFrame(f, 5));
  });
});
describe('mirrorFrame', () => {
  it('twice is identity and keeps the frame valid', () => {
    fc.assert(fc.property(frameArb, fc.integer({ min: 1, max: 500 }), (f, width) => {
      expect(mirrorFrame(mirrorFrame(f, width), width)).toEqual(f);
      assertFrame(mirrorFrame(f, width), 'mirrored');
    }));
  });
  it('(right, mask, F) samples the same pixels as (left, mirrored mask, mirrored F) for every voxel, except at exact pixel boundaries', () => {
    fc.assert(fc.property(maskArb, frameArb, fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 12 }), (m, f, ny, nz) => {
      const mm = mirrorHorizontal(m), mf = mirrorFrame(f, m.width), dims = { nx: 1, ny, nz };
      for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
        // Right-side view (camera at -X): u -> +Z, v -> -Y, written out independently.
        const col = f.x + fwdIndex(k, nz, f.w), row = f.y + revIndex(j, ny, f.h);
        const p = sidePixel(j, k, dims, mf);
        const mirroredCol = m.width - 1 - p.col;
        expect(p.row).toBe(row);
        // A voxel centre exactly on a pixel boundary (tie) is rounded one pixel apart by the two directions; no rule can be exact there.
        const tie = ((2 * k + 1) * f.w) % (2 * nz) === 0;
        if (tie) expect(col - mirroredCol).toBe(1); else expect(mirroredCol).toBe(col);
        if (!tie) expect(pixelAt(mm, p.col, p.row)).toBe(pixelAt(m, col, row));
      }
    }));
  });
});
describe('gridLines', () => {
  it('lines are strictly increasing and inside the frame', () => {
    fc.assert(fc.property(frameArb, fc.integer({ min: 2, max: 8 }), (f, n) => {
      const g = gridLines(f, n);
      for (const [list, start, extent] of [[g.cols, f.x, f.w], [g.rows, f.y, f.h]] as const) {
        for (let i = 0; i < list.length; i++) {
          expect(list[i]!.at).toBeGreaterThan(start); expect(list[i]!.at).toBeLessThan(start + extent);
          if (i) expect(list[i]!.at).toBeGreaterThan(list[i - 1]!.at);
        }
        if (extent >= n) expect(list).toHaveLength(n - 1);
      }
    }));
  });
  it('draws quarters by default and is the same for equal sizes', () => {
    expect(gridLines({ x: 10, y: 0, w: 40, h: 8 }).cols.map(l => l.at)).toEqual([20, 30, 40]);
    expect(gridLines({ x: 0, y: 5, w: 40, h: 8 }).cols.map(l => l.at - 0)).toEqual([10, 20, 30]);
  });
  it('depth pairing agrees with sidePixel and topPixel within one pixel', () => {
    fc.assert(fc.property(frameArb, frameArb, fc.integer({ min: 1, max: 40 }), (side, top, nz) => {
      const dims = { nx: 1, ny: 1, nz };
      for (let k = 0; k < nz; k++) {
        const fs = (sidePixel(0, k, dims, side).col - side.x + 0.5) / side.w;
        const ft = (topPixel(0, k, dims, top).row - top.y + 0.5) / top.h;
        // side column fraction f pairs with top row fraction 1 - f; each is the cell's fraction within one pixel
        expect(Math.abs(pairedFraction('depth', 'side', Math.round(fs * 1000), 1000) - ft)).toBeLessThanOrEqual(1 / side.w + 1 / top.h + 0.001);
      }
    }));
  });
  it('height and width pair equal fractions; a view that lacks the dimension throws', () => {
    expect(pairedFraction('height', 'front', 1, 4)).toBe(0.25);
    expect(pairedFraction('width', 'top', 3, 4)).toBe(0.75);
    expect(pairedFraction('depth', 'top', 1, 4)).toBe(0.75);
    expect(() => pairedFraction('depth', 'front', 1, 4)).toThrow();
    expect(DIMENSION_VIEWS.depth).toEqual(['side', 'top']);
  });
});
describe('linkedDimensions', () => {
  it('W/H and D/H equal the frame ratios', () => {
    fc.assert(fc.property(frameArb, frameArb, frameArb, fc.double({ min: 0.1, max: 10, noNaN: true }), (front, side, top, H) => {
      const d = linkedDimensions({ front, side, top }, H);
      expect(d.size.W / d.size.H).toBeCloseTo(front.w / front.h, 9);
      expect(d.size.D / d.size.H).toBeCloseTo(side.w / side.h, 9);
    }));
  });
  it('the aspect warning appears iff the relative difference exceeds 5%, with the core text', () => {
    fc.assert(fc.property(frameArb, frameArb, frameArb, (front, side, top) => {
      const d = linkedDimensions({ front, side, top });
      expect(d.warning !== null).toBe(d.relativeDifference > 0.05);
      expect(d.warning).toBe(topAspectWarning(top, d.size));
    }));
  });
  it('a depth override changes D only; no top frame gives no warning', () => {
    const f: Frame = { x: 0, y: 0, w: 10, h: 20 };
    const d = linkedDimensions({ front: f, side: f }, 1, 3);
    expect(d.size).toEqual({ W: 0.5, H: 1, D: 3 });
    expect(d.warning).toBeNull();
  });
});
describe('src/alignment purity', () => {
  const banned = [/from\s+['"]react/, /from\s+['"]three/, /from\s+['"][^'"]*\/(ui|workers)\//, /from\s+['"][^'"]*\/input\//, /\bdocument\./, /\bwindow\./, /\bnew Worker\b/];
  const files = readdirSync(__dirname).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  it.each(files)('%s imports nothing from React, three, the DOM, workers, ui or input', f => {
    const text = readFileSync(`${__dirname}/${f}`, 'utf8');
    for (const re of banned) expect(text, `${f} matches ${re}`).not.toMatch(re);
  });
});
