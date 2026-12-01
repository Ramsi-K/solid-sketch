import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { removeSpecks } from './cleanup';
import { extractMask, type Pixels } from './image';

const maskArb = fc.tuple(fc.integer({ min: 1, max: 14 }), fc.integer({ min: 1, max: 14 })).chain(([w, h]) =>
  fc.uint8Array({ minLength: w * h, maxLength: w * h }).map(d => ({ w, h, data: Uint8Array.from(d, v => v & 1) })));
const sizeArb = fc.integer({ min: 0, max: 40 });
/** Four-connected region areas, one per inside pixel. */
function areas(data: Uint8Array, w: number, h: number): number[] {
  const out = new Array<number>(data.length).fill(0), seen = new Uint8Array(data.length);
  for (let s = 0; s < data.length; s++) {
    if (!data[s] || seen[s]) continue;
    const members = [s], stack = [s]; seen[s] = 1;
    while (stack.length) {
      const i = stack.pop()!, x = i % w, y = (i - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (data[j] && !seen[j]) { seen[j] = 1; members.push(j); stack.push(j); }
      }
    }
    for (const m of members) out[m] = members.length;
  }
  return out;
}

describe('removeSpecks', () => {
  it('never adds pixels and never empties a non-empty mask', () => {
    fc.assert(fc.property(maskArb, sizeArb, ({ w, h, data }, size) => {
      const before = Uint8Array.from(data); removeSpecks(data, w, h, size);
      for (let i = 0; i < data.length; i++) expect(data[i]!).toBeLessThanOrEqual(before[i]!);
      if (before.some(v => v)) expect(data.some(v => v)).toBe(true);
    }));
  });
  it('keeps every region at or above the size and removes smaller ones unless nothing else would remain', () => {
    fc.assert(fc.property(maskArb, sizeArb, ({ w, h, data }, size) => {
      const before = Uint8Array.from(data), a = areas(before, w, h); removeSpecks(data, w, h, size);
      if (a.some(v => v >= size)) for (let i = 0; i < data.length; i++) expect(data[i]).toBe(before[i]! && a[i]! >= size ? 1 : 0);
    }));
  });
  it('size 0 changes nothing and the result is idempotent', () => {
    fc.assert(fc.property(maskArb, sizeArb, ({ w, h, data }, size) => {
      const zero = Uint8Array.from(data); removeSpecks(zero, w, h, 0); expect(zero).toEqual(data);
      removeSpecks(data, w, h, size); const once = Uint8Array.from(data); removeSpecks(data, w, h, size); expect(data).toEqual(once);
    }));
  });
  it('keeps the largest region when all are small', () => {
    const d = Uint8Array.from([1, 0, 1, 1, 0, 0, 0, 0, 1]);
    removeSpecks(d, 3, 3, 10); expect([...d]).toEqual([1, 0, 0, 1, 0, 0, 0, 0, 0]);
  });
});

describe('extractMask order', () => {
  it('fills an outline first, so the filled interior is not a speck', () => {
    const w = 7, data = new Uint8ClampedArray(w * w * 4);
    for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) if (x === 1 || x === 5 || y === 1 || y === 5) data[(y * w + x) * 4 + 3] = 255;
    const p: Pixels = { width: w, height: w, data };
    const m = extractMask(p, { mode: 'alpha', threshold: 128, invert: false, mirror: false, fill: true, speckSize: 20 });
    expect(m.data.reduce((a, b) => a + b, 0)).toBe(25);
  });
});
