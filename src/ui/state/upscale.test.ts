import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { changeUpscale } from './upscale';
describe('changeUpscale (R12.7)', () => {
  it('a different value moves the revision by one; the same value leaves it alone', () => fc.assert(fc.property(
    fc.boolean(), fc.boolean(), fc.nat(1000), (current, value, revision) => {
      const next = changeUpscale(current, value, revision);
      expect(next.upscale).toBe(value);
      expect(next.revision).toBe(value === current ? revision : revision + 1);
    })));
});
