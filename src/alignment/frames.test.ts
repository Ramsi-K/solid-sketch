import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { assertFrame, type Frame } from '../reconstruction/convention';
import type { Mask } from '../reconstruction/mask';
import { clampFrame, croppedShare, moveFrame, resizeFrame, setFrameSize, type Handle } from './frames';
const maskArb = fc.tuple(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 1, max: 20 })).chain(([width, height]) =>
  fc.uint8Array({ minLength: width * height, maxLength: width * height, min: 0, max: 1 }).map((data): Mask => ({ width, height, data })));
const frameArb = fc.record({ x: fc.integer({ min: -200, max: 200 }), y: fc.integer({ min: -200, max: 200 }),
  w: fc.integer({ min: -5, max: 300 }), h: fc.integer({ min: -5, max: 300 }) });
const handleArb = fc.constantFrom<Handle>('n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw');
const editArb = fc.record({ kind: fc.constantFrom('move', 'resize', 'clamp'), handle: handleArb, dx: fc.integer({ min: -150, max: 150 }),
  dy: fc.integer({ min: -150, max: 150 }), lock: fc.boolean(), raw: frameArb });
function valid(f: Frame, m: Mask): void {
  assertFrame(f, 'frame');
  const limit = 4 * Math.max(m.width, m.height);
  expect(f.w).toBeGreaterThanOrEqual(1); expect(f.h).toBeGreaterThanOrEqual(1);
  expect(f.w).toBeLessThanOrEqual(limit); expect(f.h).toBeLessThanOrEqual(limit);
  expect(f.x).toBeLessThan(m.width); expect(f.x + f.w).toBeGreaterThan(0);
  expect(f.y).toBeLessThan(m.height); expect(f.y + f.h).toBeGreaterThan(0);
}
describe('frames', () => {
  it('every edit sequence gives a valid frame that overlaps the image', () => {
    fc.assert(fc.property(maskArb, fc.array(editArb, { maxLength: 8 }), (m, edits) => {
      let f = clampFrame({ x: 0, y: 0, w: m.width, h: m.height }, m);
      for (const e of edits) {
        f = e.kind === 'move' ? moveFrame(f, e.dx, e.dy, m) : e.kind === 'resize' ? resizeFrame(f, e.handle, e.dx, e.dy, e.lock, m) : clampFrame(e.raw, m);
        valid(f, m);
      }
    }));
  });
  it('clampFrame is idempotent and rounds to integers', () => {
    fc.assert(fc.property(maskArb, fc.record({ x: fc.double({ min: -500, max: 500, noNaN: true }), y: fc.double({ min: -500, max: 500, noNaN: true }),
      w: fc.double({ min: -50, max: 900, noNaN: true }), h: fc.double({ min: -50, max: 900, noNaN: true }) }), (m, raw) => {
      const once = clampFrame(raw, m);
      expect(clampFrame(once, m)).toEqual(once);
      valid(once, m);
    }));
  });
  it('resize keeps the opposite edge fixed (no lock, inside the limits)', () => {
    const image = { width: 400, height: 400 };
    const f = fc.record({ x: fc.integer({ min: 0, max: 100 }), y: fc.integer({ min: 0, max: 100 }), w: fc.integer({ min: 20, max: 100 }), h: fc.integer({ min: 20, max: 100 }) });
    fc.assert(fc.property(f, handleArb, fc.integer({ min: -60, max: 60 }), fc.integer({ min: -60, max: 60 }), (a, handle, dx, dy) => {
      const r = resizeFrame(a, handle, dx, dy, false, image);
      if (handle.includes('e')) expect(r.x).toBe(a.x);
      if (handle.includes('w')) expect(r.x + r.w).toBe(a.x + a.w);
      if (handle.includes('s')) expect(r.y).toBe(a.y);
      if (handle.includes('n')) expect(r.y + r.h).toBe(a.y + a.h);
      if (!handle.includes('e') && !handle.includes('w')) expect({ x: r.x, w: r.w }).toEqual({ x: a.x, w: a.w });
      if (!handle.includes('n') && !handle.includes('s')) expect({ y: r.y, h: r.h }).toEqual({ y: a.y, h: a.h });
    }));
  });
  it('dragging past the opposite edge stops at 1 pixel', () => {
    expect(resizeFrame({ x: 10, y: 10, w: 20, h: 20 }, 'e', -500, 0, false, { width: 100, height: 100 })).toEqual({ x: 10, y: 10, w: 1, h: 20 });
    expect(resizeFrame({ x: 10, y: 10, w: 20, h: 20 }, 'nw', 500, 500, false, { width: 100, height: 100 })).toEqual({ x: 29, y: 29, w: 1, h: 1 });
  });
  it('aspect lock keeps |w1*h0 - h1*w0| <= max(w0, h0)', () => {
    const image = { width: 2000, height: 2000 };
    const f = fc.record({ x: fc.integer({ min: 100, max: 200 }), y: fc.integer({ min: 100, max: 200 }), w: fc.integer({ min: 20, max: 300 }), h: fc.integer({ min: 20, max: 300 }) });
    fc.assert(fc.property(f, handleArb, fc.integer({ min: -15, max: 200 }), fc.integer({ min: -15, max: 200 }), (a, handle, dx, dy) => {
      const r = resizeFrame(a, handle, dx, dy, true, image);
      expect(Math.abs(r.w * a.h - r.h * a.w)).toBeLessThanOrEqual(Math.max(a.w, a.h));
    }));
  });
  it('croppedShare equals a brute-force count and is 1 iff the frame holds no inside pixel', () => {
    fc.assert(fc.property(maskArb, frameArb.map(f => ({ ...f, w: Math.max(1, f.w), h: Math.max(1, f.h) })), (m, f) => {
      let total = 0, inside = 0;
      for (let r = 0; r < m.height; r++) for (let c = 0; c < m.width; c++) if (m.data[r * m.width + c]) {
        total++; if (c >= f.x && c < f.x + f.w && r >= f.y && r < f.y + f.h) inside++;
      }
      const share = croppedShare(m, f);
      expect(share).toBeCloseTo(total ? (total - inside) / total : 1, 12);
      expect(share === 1).toBe(inside === 0);
    }));
  });
});

describe('setFrameSize (numeric width and height fields)', () => {
  const f: Frame = { x: 10, y: 20, w: 200, h: 300 };
  it('lock on: typing width sets height, typing height sets width', () => {
    expect(setFrameSize(f, 'w', 100, true)).toEqual({ x: 10, y: 20, w: 100, h: 150 });
    expect(setFrameSize(f, 'h', 90, true)).toEqual({ x: 10, y: 20, w: 60, h: 90 });
  });
  it('lock off: only the typed field changes', () => {
    expect(setFrameSize(f, 'w', 100, false)).toEqual({ x: 10, y: 20, w: 100, h: 300 });
    expect(setFrameSize(f, 'h', 90, false)).toEqual({ x: 10, y: 20, w: 200, h: 90 });
  });
  it('property: lock keeps the ratio within one pixel; unlocked changes only the typed field', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 500 }), fc.integer({ min: 1, max: 500 }), fc.integer({ min: 1, max: 500 }),
      fc.constantFrom<'w' | 'h'>('w', 'h'), (w, h, value, key) => {
        const base: Frame = { x: 0, y: 0, w, h };
        const locked = setFrameSize(base, key, value, true);
        if (key === 'w') { expect(locked.w).toBe(value); expect(Math.abs(locked.h - (value * h) / w)).toBeLessThanOrEqual(1); }
        else { expect(locked.h).toBe(value); expect(Math.abs(locked.w - (value * w) / h)).toBeLessThanOrEqual(1); }
        expect(locked.h).toBeGreaterThanOrEqual(1); expect(locked.w).toBeGreaterThanOrEqual(1);
        expect(setFrameSize(base, key, value, false)).toEqual({ ...base, [key]: value });
      }));
  });
});
