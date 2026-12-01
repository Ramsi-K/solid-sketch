import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { exportName } from './exportName';

describe('exportName', () => {
  it('names an example at its resolution', () => {
    expect(exportName('head', 128)).toBe('solid-sketch-head-128.obj');
  });
  it('uses "drawing" when there is no example', () => {
    expect(exportName(null, 64)).toBe('solid-sketch-drawing-64.obj');
    expect(exportName('!!!', 64)).toBe('solid-sketch-drawing-64.obj');
  });
  it('always gives a safe file name', () => {
    fc.assert(fc.property(fc.option(fc.string(), { nil: null }), fc.integer({ min: 1, max: 512 }), (s, r) => {
      expect(exportName(s, r)).toMatch(/^solid-sketch-[a-z0-9-]+-\d+\.obj$/);
    }));
  });
});
