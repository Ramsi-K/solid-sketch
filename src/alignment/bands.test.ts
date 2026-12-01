import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { bandsForView, compareViews, PROFILE_LINES } from './consistency';
import type { Mask } from '../reconstruction/mask';

const rect = (w: number, h: number, x0: number, y0: number, x1: number, y1: number): Mask => {
  const data = new Uint8Array(w * h);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data[y * w + x] = 1;
  return { width: w, height: h, data };
};
const full = (m: Mask) => ({ x: 0, y: 0, w: m.width, h: m.height });

describe('bandsForView', () => {
  it('lists the disagreeing rows on both height views and none for a view outside the pair', () => {
    const front = rect(64, 64, 0, 0, 64, 64);
    const side = rect(64, 64, 0, 0, 64, 32);
    const report = compareViews([{ view: 'front', mask: front, frame: full(front) }, { view: 'side', mask: side, frame: full(side) }]);
    const f = bandsForView(report, 'front');
    expect(f).toHaveLength(1);
    expect(f[0]!.axis).toBe('rows');
    expect(f[0]!.lines).toHaveLength(32);
    expect(f[0]!.label).toBe('Height: 32 lines disagree');
    expect(bandsForView(report, 'side')[0]!.lines).toEqual(f[0]!.lines);
    expect(bandsForView(report, 'top')).toEqual([]);
  });
  it('is empty when the views agree', () => {
    const m = rect(64, 64, 8, 8, 56, 56);
    const report = compareViews([{ view: 'front', mask: m, frame: full(m) }, { view: 'side', mask: m, frame: full(m) }]);
    expect(bandsForView(report, 'front')).toEqual([]);
  });
  it('depth: side lines are mirrored back to side columns; counts match the pair on every view', () => {
    fc.assert(fc.property(fc.integer({ min: 8, max: 56 }), fc.integer({ min: 8, max: 56 }), (a, b) => {
      const side = rect(64, 64, 0, 0, a, 64), top = rect(64, 64, 0, 0, 64, b);
      const report = compareViews([{ view: 'side', mask: side, frame: full(side) }, { view: 'top', mask: top, frame: full(top) }]);
      const pair = report.pairs[0]!;
      const s = bandsForView(report, 'side'), t = bandsForView(report, 'top');
      if (pair.ok) return s.length === 0 && t.length === 0;
      return s[0]!.axis === 'cols' && t[0]!.axis === 'rows' && s[0]!.lines.length === pair.count && t[0]!.lines.length === pair.count
        && s[0]!.lines.every((i) => i >= 0 && i < PROFILE_LINES) && [...s[0]!.lines].reverse().every((v, k) => v === PROFILE_LINES - 1 - t[0]!.lines[k]!);
    }));
  });
});
