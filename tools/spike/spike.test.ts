// Small checks that the spike prototypes work on a single voxel, so the spike numbers mean something.
import { describe, expect, it } from 'vitest';
import { surfaceNets } from './surfaceNets';
import { marchingTets } from './marchingTets';
import { edgeReport } from '../../src/reconstruction/meshCheck';

const one = new Uint8Array(27);
one[(1 * 3 + 1) * 3 + 1] = 1;
const dims = { nx: 3, ny: 3, nz: 3 };
const size = { W: 3, H: 3, D: 3 };

describe('spike prototypes', () => {
  it('surface nets: one voxel gives 8 vertices and 12 triangles, watertight', () => {
    const m = surfaceNets(one, dims, size);
    expect(m.vertexCount).toBe(8);
    expect(m.triangleCount).toBe(12);
    expect(edgeReport(m).watertight).toBe(true);
  });
  it('marching tetrahedra: one voxel is closed and non-empty', () => {
    const m = marchingTets(one, dims, size);
    expect(m.triangleCount).toBeGreaterThan(0);
    expect(edgeReport(m).watertight).toBe(true);
  });
});
