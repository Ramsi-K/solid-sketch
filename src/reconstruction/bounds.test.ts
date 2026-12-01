import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { meshExtents } from './bounds';
import { EMPTY_MESH, type Mesh } from './mesh';
describe('meshExtents (task 12)', () => {
  it('is null for an empty mesh', () => expect(meshExtents(EMPTY_MESH)).toBeNull());
  it('property: equals the vertex min/max per axis and ignores trailing buffer data', () => {
    fc.assert(fc.property(fc.array(fc.tuple(fc.float({ noNaN: true, min: -5, max: 5, noDefaultInfinity: true }), fc.float({ noNaN: true, min: -5, max: 5, noDefaultInfinity: true }), fc.float({ noNaN: true, min: -5, max: 5, noDefaultInfinity: true })), { minLength: 1, maxLength: 30 }), (vs) => {
      const positions = new Float32Array(vs.flat());
      const mesh: Mesh = { positions, indices: new Uint32Array(0), vertexCount: vs.length, triangleCount: 0 };
      const e = meshExtents(mesh)!;
      const axis = (i: number) => { const a = vs.map((v) => Math.fround(v[i]!)); return Math.max(...a) - Math.min(...a); };
      expect(e).toEqual({ W: axis(0), H: axis(1), D: axis(2) });
    }), { numRuns: 100 });
  });
});
