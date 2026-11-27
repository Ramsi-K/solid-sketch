import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { InputError } from './errors';
import { readImageSize, sniffFormat } from './imageHeader';
import { checkFile, checkSize, MAX_FILE_BYTES } from './limits';
import { downscaleSize } from './rgba';

const png = (w: number, h: number) => {
  const b = new Uint8Array(24); b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
  new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b;
};
const jpeg = (w: number, h: number, segments: number[][], sof = 0xc0) => {
  const out = [255, 216];
  for (const s of segments) out.push(255, 0xe0, (s.length + 2) >> 8, (s.length + 2) & 255, ...s);
  out.push(255, sof, 0, 8, 8, h >> 8, h & 255, w >> 8, w & 255, 0);
  return new Uint8Array(out);
};
const code = (f: () => unknown) => { try { f(); } catch (e) { expect(e).toBeInstanceOf(InputError); return (e as InputError).code; } return null; };

describe('image header', () => {
  it('reads generated PNG sizes', () => fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), fc.integer({ min: 0, max: 2 ** 32 - 1 }),
    (w, h) => { expect(readImageSize(png(w, h))).toEqual([w, h]); })));
  it('reads generated JPEG sizes behind random leading segments and any frame marker', () => fc.assert(fc.property(
    fc.integer({ min: 1, max: 65535 }), fc.integer({ min: 1, max: 65535 }),
    fc.array(fc.array(fc.integer({ min: 0, max: 255 }), { maxLength: 40 }), { maxLength: 5 }),
    fc.constantFrom(0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc9, 0xcf),
    (w, h, segs, sof) => { expect(readImageSize(jpeg(w, h, segs, sof))).toEqual([w, h]); })));
  it('refuses GIF, WebP and BMP signatures', () => {
    const gif = new TextEncoder().encode('GIF89a\x10\0\x10\0');
    const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ');
    const bmp = new TextEncoder().encode('BM\0\0\0\0\0\0\0\0');
    for (const b of [gif, webp, bmp]) { expect(sniffFormat(b)).toBeNull(); expect(code(() => readImageSize(b))).toBe('unsupported-type'); }
  });
  it('refuses text bytes under a .png name', () => {
    expect(code(() => readImageSize(new TextEncoder().encode('This is not a picture, just words.')))).toBe('unsupported-type');
  });
  it('throws only InputError for empty, truncated and random bytes', () => {
    expect(code(() => readImageSize(new Uint8Array(0)))).toBe('unsupported-type');
    const full = png(100, 100), j = jpeg(100, 100, [[1, 2, 3]]);
    for (const src of [full, j]) for (let n = 0; n < src.length; n++) {
      const c = code(() => readImageSize(src.slice(0, n)));
      if (n < src.length) expect(c === null || typeof c === 'string').toBe(true);
    }
    fc.assert(fc.property(fc.uint8Array({ maxLength: 200 }), b => { code(() => readImageSize(b)); }));
    fc.assert(fc.property(fc.uint8Array({ maxLength: 200 }), b => {
      const withSig = new Uint8Array([255, 216, 255, ...b]); code(() => readImageSize(withSig));
      const withPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, ...b]); code(() => readImageSize(withPng));
    }));
  });
  it('refuses a JPEG that reaches the scan without a frame header', () => {
    expect(code(() => readImageSize(new Uint8Array([255, 216, 255, 218, 0, 2])))).toBe('corrupt-header');
  });
});

describe('limits', () => {
  it('checks the file size at the boundary', () => {
    expect(code(() => checkFile(0))).toBe('empty-file');
    expect(code(() => checkFile(1))).toBeNull();
    expect(code(() => checkFile(MAX_FILE_BYTES))).toBeNull();
    expect(code(() => checkFile(MAX_FILE_BYTES + 1))).toBe('file-too-large');
  });
  it('checks sizes at 16 and 8192', () => {
    expect(code(() => checkSize(16, 8192))).toBeNull();
    expect(code(() => checkSize(15, 100))).toBe('image-too-small');
    expect(code(() => checkSize(100, 15))).toBe('image-too-small');
    expect(code(() => checkSize(8193, 100))).toBe('image-too-large');
    expect(code(() => checkSize(0, 100))).toBe('corrupt-header');
  });
});

describe('downscaleSize', () => {
  it('keeps aspect within one pixel and never exceeds 2048', () => fc.assert(fc.property(
    fc.integer({ min: 1, max: 8192 }), fc.integer({ min: 1, max: 8192 }), (w, h) => {
      const [a, b] = downscaleSize(w, h);
      expect(Math.max(a, b)).toBeLessThanOrEqual(2048);
      expect(Math.min(a, b)).toBeGreaterThanOrEqual(1);
      if (Math.max(w, h) <= 2048) expect([a, b]).toEqual([w, h]);
      else { const r = 2048 / Math.max(w, h); expect(Math.abs(a - w * r)).toBeLessThanOrEqual(1); expect(Math.abs(b - h * r)).toBeLessThanOrEqual(1); }
    })));
});

describe('dependencies', () => {
  it('match the baseline recorded for Spec 2', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    const base = JSON.parse(readFileSync('docs/kiro-workflows/image-input/task-1/package-baseline.json', 'utf8'));
    expect(pkg.dependencies).toEqual(base.dependencies);
    expect(pkg.devDependencies).toEqual(base.devDependencies);
  });
});
