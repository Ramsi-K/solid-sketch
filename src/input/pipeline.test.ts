import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { defaultSettings, extractMask, type MaskSettings, type Pixels } from './image';
import { buildMask } from './pipeline';
import { SMALL_DRAWING_PX } from './limits';
const pixelsArb = fc.tuple(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 12 })).chain(([width, height]) =>
  fc.uint8Array({ minLength: width * height * 4, maxLength: width * height * 4 }).map((d): Pixels => ({ width, height, data: new Uint8ClampedArray(d) })));
const settingsArb = fc.record({ mode: fc.constantFrom('alpha' as const, 'background' as const), threshold: fc.integer({ min: 0, max: 255 }),
  invert: fc.boolean(), mirror: fc.boolean(), fill: fc.boolean() });
const blank = (width: number, height: number, alpha: number): Pixels => {
  const data = new Uint8ClampedArray(width * height * 4); for (let i = 3; i < data.length; i += 4) data[i] = alpha; return { width, height, data };
};
describe('buildMask', () => {
  it('invert twice is identity and the counts add to the total', () => {
    fc.assert(fc.property(pixelsArb, settingsArb, (p, s) => {
      const a = extractMask(p, { ...s, fill: false, invert: false }), b = extractMask(p, { ...s, fill: false, invert: true });
      const total = p.width * p.height, ca = a.data.reduce((x, v) => x + v, 0), cb = b.data.reduce((x, v) => x + v, 0);
      expect(ca + cb).toBe(total);
      expect(extractMask({ ...p }, { ...s, fill: false, invert: !s.invert }).data).toEqual(extractMask(p, { ...s, fill: false, invert: !s.invert }).data);
      expect([...b.data].map(v => 1 - v)).toEqual([...a.data]);
    }));
  });
  it('gives a null mask for zero inside pixels and a valid mask otherwise', () => {
    const empty = buildMask(blank(20, 20, 0), { mode: 'alpha', threshold: 128, invert: false, mirror: false });
    expect(empty).toMatchObject({ mask: null, inside: 0, status: 'empty', tight: null, small: false });
    fc.assert(fc.property(pixelsArb, settingsArb, (p, s) => {
      const r = buildMask(p, s);
      expect(r.status === 'empty').toBe(r.mask === null);
      expect(r.inside).toBe(r.mask ? r.mask.data.reduce((x, v) => x + v, 0) : 0);
      expect(r.share).toBeCloseTo(r.inside / (p.width * p.height), 12);
    }));
  });
  it('reset (default settings) equals a fresh import after any setting changes', () => {
    fc.assert(fc.property(pixelsArb, fc.array(settingsArb, { maxLength: 5 }), (p, changes) => {
      const fresh = buildMask(p, defaultSettings(p));
      for (const c of changes) buildMask(p, c);
      expect(buildMask(p, defaultSettings(p))).toEqual(fresh);
    }));
  });
  it('small is true iff the longer tight side is under 64', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 100 }), fc.integer({ min: 1, max: 100 }), (w, h) => {
      const p = blank(128, 128, 0);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.data[(y * 128 + x) * 4 + 3] = 255;
      const s: MaskSettings = { mode: 'alpha', threshold: 128, invert: false, mirror: false };
      const r = buildMask(p, s);
      expect(r.tight).toEqual({ x: 0, y: 0, w, h });
      expect(r.small).toBe(Math.max(w, h) < SMALL_DRAWING_PX);
      expect(r.mask).not.toBeNull();
    }));
  });
});
describe('src/input purity', () => {
  const banned = [/from\s+['"]react/, /from\s+['"]three/, /from\s+['"][^'"]*\/(ui|alignment|workers)\//, /\bdocument\./, /\bwindow\./, /\bnew Worker\b/, /createImageBitmap/];
  // image.ts holds decodeImage (browser decoder); decode.ts will take it over later.
  const files = readdirSync(__dirname).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'image.ts' && f !== 'decode.ts');
  it.each(files)('%s imports nothing from React, the DOM, workers, ui or alignment', f => {
    const text = readFileSync(`${__dirname}/${f}`, 'utf8');
    for (const re of banned) expect(text, `${f} matches ${re}`).not.toMatch(re);
  });
});
