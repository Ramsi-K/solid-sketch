/**
 * Resolution and output-size limits (R7). The numbers are measured and recorded in
 * docs/kiro-workflows/reconstruction-core/task-8/measurements.json; see the design, section 9.
 *
 * Order of checks: validate the numbers, compare the voxel count with the cap before allocating
 * anything, and (after the hull) count exposed faces without allocating to compare the triangle
 * count with its cap before any mesh buffer exists.
 */
import { ReconstructionError } from './errors';
import type { Dims } from './convention';

export interface Limits {
  /** Largest allowed nx * ny * nz. */
  readonly maxVoxels: number;
  /** Largest allowed number of output triangles. */
  readonly maxTriangles: number;
}

export const LIMITS: Limits = {
  maxVoxels: 2 ** 24, // 256 x 256 x 256, a 16 MiB occupancy array
  maxTriangles: 1_200_000,
};

/** Memory budget for the core's own buffers (occupancy, extraction buffers, mesh, OBJ text). */
export const PEAK_BUDGET_BYTES = 512 * 1024 * 1024;

const fmt = (n: number) => (Number.isFinite(n) ? n.toLocaleString('en-US') : String(n));

export class LimitError extends ReconstructionError {
  constructor(
    code: 'voxel-cap' | 'triangle-cap',
    message: string,
    public readonly limit: number,
    public readonly requested: number,
  ) {
    super(code, message, code === 'voxel-cap' ? 'resolution' : 'triangles');
    this.name = 'LimitError';
  }
}

export function voxelCount(dims: Dims): number {
  return dims.nx * dims.ny * dims.nz;
}

/** Throws before any allocation if the resolution is above the voxel cap. */
export function assertVoxelBudget(dims: Dims, limits: Limits = LIMITS): void {
  const requested = voxelCount(dims);
  if (!(requested <= limits.maxVoxels)) {
    throw new LimitError(
      'voxel-cap',
      `Resolution ${fmt(dims.nx)} x ${fmt(dims.ny)} x ${fmt(dims.nz)} is ${fmt(requested)} voxels. ` +
        `The limit is ${fmt(limits.maxVoxels)} voxels. Lower the resolution.`,
      limits.maxVoxels,
      requested,
    );
  }
}

/**
 * Number of voxel faces that separate an occupied voxel from an empty one or from the outside.
 * One pass, no allocation. Each exposed face is two triangles in a culled-face mesh.
 */
export function countExposedFaces(occupancy: Uint8Array, dims: Dims): number {
  const { nx, ny, nz } = dims;
  const strideJ = nx * nz;
  let faces = 0;
  for (let j = 0; j < ny; j++) {
    for (let k = 0; k < nz; k++) {
      const base = j * strideJ + k * nx;
      for (let i = 0; i < nx; i++) {
        const c = base + i;
        if (!occupancy[c]) continue;
        if (i === 0 || !occupancy[c - 1]) faces++;
        if (i === nx - 1 || !occupancy[c + 1]) faces++;
        if (k === 0 || !occupancy[c - nx]) faces++;
        if (k === nz - 1 || !occupancy[c + nx]) faces++;
        if (j === 0 || !occupancy[c - strideJ]) faces++;
        if (j === ny - 1 || !occupancy[c + strideJ]) faces++;
      }
    }
  }
  return faces;
}

/** Triangles a culled-face mesh would need for this occupancy. */
export function triangleCountFor(occupancy: Uint8Array, dims: Dims): number {
  return 2 * countExposedFaces(occupancy, dims);
}

/** Throws if a triangle count is above the cap. Use when the count is already known. */
export function assertTriangleCount(requested: number, limits: Limits = LIMITS): number {
  if (requested > limits.maxTriangles) {
    throw new LimitError(
      'triangle-cap',
      `This shape would need ${fmt(requested)} triangles. The limit is ${fmt(limits.maxTriangles)}. ` +
        'Lower the resolution or simplify the silhouettes.',
      limits.maxTriangles,
      requested,
    );
  }
  return requested;
}

/** Throws before any mesh buffer is allocated if the mesh would exceed the triangle cap. */
export function assertTriangleBudget(occupancy: Uint8Array, dims: Dims, limits: Limits = LIMITS): number {
  return assertTriangleCount(triangleCountFor(occupancy, dims), limits);
}
