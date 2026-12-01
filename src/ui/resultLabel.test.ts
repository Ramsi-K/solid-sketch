import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { resultLabel, resultViews } from './resultLabel';
import type { BuildOutput } from '../workers/build';
const out = (o: Partial<BuildOutput>): BuildOutput => ({ mesh: { positions: new Float32Array(), indices: new Uint32Array() } as never, size: { W: 1, H: 1, D: 1 } as never, views: ['front', 'side', 'top'], warnings: [], count: 1, path: 'blocks', notes: [], ...o });
describe('resultLabel', () => {
  it('names every combination', () => {
    expect(resultLabel(out({ shape: 'strict', smoothing: 0 }))).toBe('Blocks, strict hull');
    expect(resultLabel(out({ shape: 'rounded', smoothing: 0 }))).toBe('Blocks, rounded shapes');
    expect(resultLabel(out({ shape: 'strict', smoothing: 3 }))).toBe('Blocks, strict hull, smoothing 3 passes');
    expect(resultLabel(out({ shape: 'rounded', smoothing: 8 }))).toBe('Blocks, rounded shapes, smoothing 8 passes');
    expect(resultLabel(out({ path: 'smooth' }))).toBe('Smooth (distance)');
    expect(resultLabel(out({ path: 'rounded-field', localDepth: false }))).toBe('Rounded field (assumption)');
    expect(resultLabel(out({ path: 'rounded-field', localDepth: true }))).toBe('Rounded field (assumption), local depth');
  });
  it('lists the views used', () => {
    expect(resultViews(out({}))).toBe('Views used: Front, Side, Top');
    expect(resultViews(out({ views: ['front', 'side'] }))).toBe('Views used: Front, Side');
  });
  it('is never empty and names the path', () => {
    fc.assert(fc.property(fc.constantFrom('blocks', 'smooth', 'rounded-field'), fc.constantFrom('strict', 'rounded'), fc.constantFrom(0, 3, 8), fc.boolean(), (path, shape, smoothing, localDepth) => {
      const l = resultLabel(out({ path, shape, smoothing, localDepth }));
      expect(l).toContain({ blocks: 'Blocks', smooth: 'Smooth', 'rounded-field': 'Rounded field' }[path]);
    }));
  });
});
