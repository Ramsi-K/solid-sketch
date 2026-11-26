/** Strict visual hull (R5): keep a voxel if and only if every independent view marks its projected center inside. */
import { fwdIndex, revIndex, type Dims, type Frame, type Size, type ViewName } from './convention';
import { pixelAt, tightFrame } from './mask';
import { sizeFromFrames, topAspectWarning } from './sizing';
import type { ValidatedViews } from './views';
import { validateDims } from './validate';
import { assertVoxelBudget, type Limits } from './limits';

export interface HullOptions {
  readonly dims: Dims;
  /** Overall height H. Default 1. */
  readonly height?: number;
  /** Overall depth D. Default is derived from the side frame. Never changes occupancy. */
  readonly depth?: number;
  /** Per-view frames. Default is the tight bounding box of each silhouette. */
  readonly frames?: Partial<Record<ViewName, Frame>>;
  /**
   * Size limits. Default is LIMITS from limits.ts. Tests pass small values. Never forward this from
   * page input or from a worker message: it can raise the cap.
   */
  readonly limits?: Limits;
}

export type ConstraintLevel = 'two-view' | 'three-view';
export type HullStatus = 'ok' | 'empty intersection';

export interface HullResult {
  /** nx*ny*nz bytes, index (j * nz + k) * nx + i. 1 = occupied. */
  readonly occupancy: Uint8Array;
  readonly dims: Dims;
  readonly size: Size;
  readonly viewsUsed: readonly ViewName[];
  readonly constraint: ConstraintLevel;
  readonly notes: readonly string[];
  readonly warnings: readonly string[];
  readonly status: HullStatus;
  readonly count: number;
}

export const TWO_VIEW_WARNING =
  'Two-view mode: no top view. Each horizontal slice is the front width times the side depth, so the result ' +
  'is too big, and narrow parts such as ears, arms or a nose become strips as deep as the whole object. ' +
  'Adding a top view fixes most of it.';

export function voxelIndex(i: number, j: number, k: number, dims: Dims): number {
  return (j * dims.nz + k) * dims.nx + i;
}

export function reconstructHull(views: ValidatedViews, options: HullOptions): HullResult {
  const dims = validateDims(options.dims);
  assertVoxelBudget(dims, options.limits); // before any allocation (R7.3)
  const { nx, ny, nz } = dims;
  const frames = {
    front: options.frames?.front ?? tightFrame(views.front),
    side: options.frames?.side ?? tightFrame(views.side),
    top: views.top ? (options.frames?.top ?? tightFrame(views.top)) : undefined,
  };
  const { size } = sizeFromFrames(options.height ?? 1, frames.front, frames.side, options.depth);

  const warnings = views.top ? [...views.warnings] : [TWO_VIEW_WARNING, ...views.warnings];
  if (views.top && frames.top) {
    const w = topAspectWarning(frames.top, size);
    if (w) warnings.push(w);
  }

  // Per-axis lookup tables (design section 5).
  const frontCol = new Int32Array(nx);
  for (let i = 0; i < nx; i++) frontCol[i] = frames.front.x + fwdIndex(i, nx, frames.front.w);
  const frontRow = new Int32Array(ny);
  for (let j = 0; j < ny; j++) frontRow[j] = frames.front.y + revIndex(j, ny, frames.front.h);
  const sideCol = new Int32Array(nz);
  for (let k = 0; k < nz; k++) sideCol[k] = frames.side.x + revIndex(k, nz, frames.side.w);
  const sideRow = new Int32Array(ny);
  for (let j = 0; j < ny; j++) sideRow[j] = frames.side.y + revIndex(j, ny, frames.side.h);
  const topCol = new Int32Array(nx);
  const topRow = new Int32Array(nz);
  if (views.top && frames.top) {
    for (let i = 0; i < nx; i++) topCol[i] = frames.top.x + fwdIndex(i, nx, frames.top.w);
    for (let k = 0; k < nz; k++) topRow[k] = frames.top.y + fwdIndex(k, nz, frames.top.h);
  }

  const occupancy = new Uint8Array(nx * ny * nz);
  let count = 0;
  for (let j = 0; j < ny; j++) {
    for (let k = 0; k < nz; k++) {
      if (!pixelAt(views.side, sideCol[k]!, sideRow[j]!)) continue;
      const base = (j * nz + k) * nx;
      for (let i = 0; i < nx; i++) {
        if (!pixelAt(views.front, frontCol[i]!, frontRow[j]!)) continue;
        if (views.top && !pixelAt(views.top, topCol[i]!, topRow[k]!)) continue;
        occupancy[base + i] = 1;
        count++;
      }
    }
  }

  const constraint: ConstraintLevel = views.top ? 'three-view' : 'two-view';
  return {
    occupancy,
    dims,
    size,
    viewsUsed: views.top ? ['front', 'side', 'top'] : ['front', 'side'],
    constraint,
    notes: [],
    warnings,
    status: count === 0 ? 'empty intersection' : 'ok',
    count,
  };
}
