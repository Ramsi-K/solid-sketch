// Shared helpers for the extraction spike (task 9). Spike code is not part of the app.
import type { Dims, Size } from '../../src/reconstruction/convention';

export interface SpikeMesh {
  positions: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
}

/** Padded sample grid: sample (a, b, c) is the occupancy of cell (a-1, b-1, c-1); the outer ring is empty. */
export function paddedSampler(occ: Uint8Array, dims: Dims) {
  const { nx, ny, nz } = dims;
  const sx = nx + 2, sy = ny + 2, sz = nz + 2;
  const at = (a: number, b: number, c: number): boolean => {
    const i = a - 1, j = b - 1, k = c - 1;
    return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && occ[(j * nz + k) * nx + i] === 1;
  };
  return { sx, sy, sz, at };
}

/** Physical position of sample (a, b, c): the center of cell (a-1, b-1, c-1). */
export function samplePos(a: number, b: number, c: number, dims: Dims, size: Size): [number, number, number] {
  return [
    -size.W / 2 + (a - 1 + 0.5) * (size.W / dims.nx),
    -size.H / 2 + (b - 1 + 0.5) * (size.H / dims.ny),
    -size.D / 2 + (c - 1 + 0.5) * (size.D / dims.nz),
  ];
}

export function pack(verts: number[], tris: number[]): SpikeMesh {
  return {
    positions: Float32Array.from(verts),
    indices: Uint32Array.from(tris),
    vertexCount: verts.length / 3,
    triangleCount: tris.length / 3,
  };
}
