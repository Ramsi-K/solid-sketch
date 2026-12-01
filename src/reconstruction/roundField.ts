/**
 * EXPERIMENT (spec 6, S3): the rounded cross-section as a continuous field. Not wired into the worker or the UI.
 *
 * section.ts keeps a voxel when |(i - cx) / a|^n + |(k - cz) / b|^n <= 1, with the run centers and half widths
 * taken from whole voxels. This file evaluates the same test as a continuous value:
 *   - the run extents of a height row are real numbers: the zero crossings of the per-view signed distance
 *     (distance.ts) along that row, at the row's own continuous height, not the row of whole pixels;
 *   - the test value f = |xn|^n + |zn|^n - 1 becomes a signed distance estimate f / |grad f| in model units;
 *   - the field is the maximum of that value and the strict hull field (the same per-view tables as the
 *     Smooth (distance) path), so the result is always inside the strict hull.
 * Light Gaussian smoothing of the field (field.ts) is optional. The surface comes from extractSurfaceNets
 * by default or from marching cubes (extractor 'mc'). The combined pipeline of task Q5 is this field with
 * COMBINED_SMOOTHING, extractor 'mc' and, as an assumption, localDepth.
 *
 * This is an artist-chosen assumption, not a recovered shape (ASSUMED_ROUND_LABEL). Continuous sampling may
 * reduce the one-voxel jumps of the radius; it does not change the assumption, and three silhouettes do not
 * determine a rounded shape in general.
 */
import type { Dims, Frame, Size, ViewName } from './convention';
import { ASSUMED_ROUND_LABEL } from './section';
import { extractMarchingCubes } from './marchingCubes';
import { extractSurfaceNets, sampleField, signedDistance, type DistanceField } from './distance';
import { BORDER_OUTSIDE, gaussianSmooth, sigmasFor, spacingOf, type FieldSmoothing, type Sigmas } from './field';
import { assertPositiveFinite, ReconstructionError } from './errors';
import { TWO_VIEW_WARNING, type ConstraintLevel, type HullOptions, type HullStatus } from './hull';
import { LIMITS, assertVoxelBudget } from './limits';
import { EMPTY_MESH, type Mesh } from './mesh';
import { tightFrame } from './mask';
import { sizeFromFrames, topAspectWarning } from './sizing';
import { validateDims } from './validate';
import type { ValidatedViews } from './views';

export { ASSUMED_ROUND_LABEL };

export interface RoundFieldOptions extends HullOptions {
  /**
   * Artist assumption, off by default: in a height row where the front view has two or more separated runs, cap the
   * depth of each separated run at its own width. The main body run (every run at least MAIN_BODY_FRACTION of the widest run of the row) keeps its depth (R5.2).
   */
  readonly localDepth?: boolean;
  /** Surface extractor. Default 'nets' (surface nets); 'mc' is marching cubes. */
  readonly extractor?: 'nets' | 'mc';
  /** Superellipse exponent, at least 1. Default 2 (ellipse). */
  readonly exponent?: number;
  /** Light field smoothing after the field is built. Default none. */
  readonly smoothing?: FieldSmoothing;
}

export interface RoundFieldResult {
  /** Padded (nx + 2, ny + 2, nz + 2) field, index (c * sy + b) * sx + a, negative inside, outermost layer outside. */
  readonly field: Float32Array;
  readonly dims: Dims;
  readonly size: Size;
  readonly viewsUsed: readonly ViewName[];
  readonly constraint: ConstraintLevel;
  readonly warnings: readonly string[];
  readonly notes: readonly string[];
  readonly status: HullStatus;
  /** Voxel centers where the field is negative. */
  readonly count: number;
  readonly sigmas: Sigmas | null;
  readonly assumption: typeof ASSUMED_ROUND_LABEL;
  readonly exponent: number;
}

export interface RoundSurfaceResult extends RoundFieldResult {
  readonly mesh: Mesh;
}

/** Physical Gaussian smoothing radius (model units at height 1) of the combined rounded pipeline. */
export const COMBINED_SMOOTHING: FieldSmoothing = { kind: 'physical', radius: 0.016 };
/** Default resolution of the rounded path; lower resolutions are valid, faster previews. */
export const ROUNDED_DEFAULT_RESOLUTION = 128;
/** A run of a split row is main body, and not capped, when it is at least this fraction of the widest run in the row. */
export const MAIN_BODY_FRACTION = 0.8;
export const LOCAL_DEPTH_NOTE =
  'Local depth (assumption): where parts such as arms or legs are separated from the body in the front view, their depth is limited to their width. ' +
  'The main body keeps the depth the side view gives it. The drawings do not show this; turn it off for the strict rounded shape.';
export const ROUND_FIELD_NOTE =
  'Assumed round section: each slice is rounded to an ellipse-like shape chosen by you, evaluated as a continuous ' +
  'field. This is an assumption, not something the drawings show. The strict hull is the same input without it.';

/** A run of the silhouette along one image row, in pixel-edge coordinates (pixel c covers [c, c + 1)). */
export interface RunExtent {
  readonly start: number;
  readonly end: number;
}

/**
 * Sub-pixel runs of one image row. The row is the horizontal line at pixel-edge coordinate `v` (any real number).
 * The signed distance is sampled bilinearly along the line at the pixel centers; between two centers it is linear,
 * so each sign change gives one exact zero crossing. For a vertical straight edge the crossing is the pixel edge
 * (whole-pixel extent); for a slanted or curved edge it moves with `v`.
 */
export function rowRunExtents(field: DistanceField, v: number): RunExtent[] {
  const runs: RunExtent[] = [];
  const cols = field.width - 2; // mask width; centers at u = c + 0.5 for c = -1 .. cols
  let prev = sampleField(field, -0.5, v);
  let start = prev < 0 ? -0.5 : Number.NaN;
  for (let c = 0; c <= cols; c++) {
    const u = c + 0.5;
    const cur = sampleField(field, u, v);
    if (prev < 0 !== cur < 0) {
      const t = prev / (prev - cur); // prev and cur have different signs, or one is zero
      const x = u - 1 + Math.min(Math.max(t, 0), 1);
      if (cur < 0) start = x;
      else runs.push({ start, end: x });
    }
    prev = cur;
  }
  if (prev < 0) runs.push({ start, end: cols + 0.5 });
  return runs;
}

interface Axis {
  /** Per voxel along the axis: run center and half width in model units, or half width 0 when outside every run. */
  readonly offset: Float64Array;
  readonly half: Float64Array;
}

/**
 * For each voxel position (pixel-edge coordinate), the run that strictly contains it. When `cap` is given and the row
 * has two or more runs, `cap[n]` is the half width of the run if it is separated (not the widest run of the row), else
 * Infinity; with one run it is Infinity everywhere. A run counts as main body when it is at least MAIN_BODY_FRACTION
 * of the widest run, so a near-equal pair of parts (two legs of 100 and 101 px) is treated alike.
 */
function assign(positions: Float64Array, runs: readonly RunExtent[], unit: number, out: Axis, cap?: Float64Array): void {
  let widest = 0;
  for (const r of runs) widest = Math.max(widest, r.end - r.start);
  for (let n = 0; n < positions.length; n++) {
    const u = positions[n]!;
    out.half[n] = 0;
    out.offset[n] = 0;
    if (cap) cap[n] = Number.POSITIVE_INFINITY;
    for (const r of runs) {
      if (u > r.start && u < r.end) {
        out.offset[n] = (u - (r.start + r.end) / 2) * unit;
        out.half[n] = ((r.end - r.start) / 2) * unit;
        if (cap && runs.length > 1 && r.end - r.start < widest * MAIN_BODY_FRACTION) cap[n] = out.half[n]!;
        break;
      }
    }
  }
}

/**
 * Continuous rounded field intersected with the strict hull field. Allocations: the padded field, three small
 * per-view tables and per-row scratch arrays.
 */
export function roundField(views: ValidatedViews, options: RoundFieldOptions): RoundFieldResult {
  const n = options.exponent ?? 2;
  assertPositiveFinite(n, 'exponent');
  if (n < 1) throw new ReconstructionError('invalid-exponent', `exponent must be at least 1, got ${n}.`, 'exponent');
  const dims = validateDims(options.dims);
  const limits = options.limits ?? LIMITS;
  assertVoxelBudget(dims, limits); // before any allocation
  const { nx, ny, nz } = dims;
  const frames: Record<'front' | 'side', Frame> & { top?: Frame } = {
    front: options.frames?.front ?? tightFrame(views.front),
    side: options.frames?.side ?? tightFrame(views.side),
    ...(views.top ? { top: options.frames?.top ?? tightFrame(views.top) } : {}),
  };
  const { size } = sizeFromFrames(options.height ?? 1, frames.front, frames.side, options.depth);
  const spacing = spacingOf(dims, size);
  const sigmas = options.smoothing ? sigmasFor(options.smoothing, spacing) : null; // validate before allocating
  const warnings = views.top ? [...views.warnings] : [TWO_VIEW_WARNING, ...views.warnings];
  if (views.top && frames.top) {
    const w = topAspectWarning(frames.top, size);
    if (w) warnings.push(w);
  }
  const sx = nx + 2, sy = ny + 2, sz = nz + 2;

  // Pixel-edge coordinates of the padded samples. Same mapping as reconstructSmooth. Padded index a is voxel a - 1.
  const frontU = (a: number) => frames.front.x + ((a - 1 + 0.5) / nx) * frames.front.w;
  const frontV = (b: number) => frames.front.y + ((ny - 1 - (b - 1) + 0.5) / ny) * frames.front.h;
  const sideU = (c: number) => frames.side.x + ((nz - 1 - (c - 1) + 0.5) / nz) * frames.side.w;
  const sideV = (b: number) => frames.side.y + ((ny - 1 - (b - 1) + 0.5) / ny) * frames.side.h;
  const topU = (a: number) => frames.top!.x + ((a - 1 + 0.5) / nx) * frames.top!.w;
  const topV = (c: number) => frames.top!.y + ((c - 1 + 0.5) / nz) * frames.top!.h;

  const frontD = signedDistance(views.front);
  const sideD = signedDistance(views.side);
  const table = (d: DistanceField, nu: number, nv: number, uOf: (a: number) => number, vOf: (b: number) => number, unitU: number, unitV: number) => {
    const unit = Math.sqrt(unitU * unitV);
    const out = new Float32Array((nu + 2) * (nv + 2));
    for (let b = 0; b < nv + 2; b++) for (let a = 0; a < nu + 2; a++) out[b * (nu + 2) + a] = sampleField(d, uOf(a), vOf(b)) * unit;
    return out;
  };
  const unitFrontX = size.W / frames.front.w, unitSideZ = size.D / frames.side.w;
  const front = table(frontD, nx, ny, frontU, frontV, unitFrontX, size.H / frames.front.h);
  const side = table(sideD, nz, ny, sideU, sideV, unitSideZ, size.H / frames.side.h);
  const top = views.top && frames.top
    ? table(signedDistance(views.top), nx, nz, topU, topV, size.W / frames.top.w, size.D / frames.top.h)
    : null;

  const field = new Float32Array(sx * sy * sz);
  const fu = new Float64Array(nx), su = new Float64Array(nz);
  for (let a = 0; a < nx; a++) fu[a] = frontU(a + 1);
  for (let c = 0; c < nz; c++) su[c] = sideU(c + 1);
  const fx: Axis = { offset: new Float64Array(nx), half: new Float64Array(nx) };
  const sz3: Axis = { offset: new Float64Array(nz), half: new Float64Array(nz) };
  const fcap = options.localDepth ? new Float64Array(nx) : undefined;
  for (let b = 0; b < sy; b++) {
    const interior = b >= 1 && b <= ny;
    if (interior) {
      assign(fu, rowRunExtents(frontD, frontV(b)), unitFrontX, fx, fcap);
      assign(su, rowRunExtents(sideD, sideV(b)), unitSideZ, sz3);
    }
    for (let c = 0; c < sz; c++) {
      for (let a = 0; a < sx; a++) {
        let d = Math.max(front[b * sx + a]!, side[b * sz + c]!);
        if (top) d = Math.max(d, top[c * sx + a]!);
        const border = a === 0 || b === 0 || c === 0 || a === sx - 1 || b === sy - 1 || c === sz - 1;
        if (border) d = Math.max(d, BORDER_OUTSIDE);
        else {
          const aHalf = fx.half[a - 1]!;
          const bHalf = fcap ? Math.min(sz3.half[c - 1]!, fcap[a - 1]!) : sz3.half[c - 1]!;
          if (aHalf > 0 && bHalf > 0) {
            const xn = Math.abs(fx.offset[a - 1]! / aHalf), zn = Math.abs(sz3.offset[c - 1]! / bHalf);
            const f = xn ** n + zn ** n - 1;
            const gx = (n * xn ** (n - 1)) / aHalf, gz = (n * zn ** (n - 1)) / bHalf;
            const g = Math.hypot(gx, gz);
            const inner = Math.min(aHalf, bHalf);
            const round = g > 1e-12 ? Math.max(f / g, -inner) : -inner;
            d = Math.max(d, round);
          }
        }
        field[(c * sy + b) * sx + a] = d;
      }
    }
  }

  if (sigmas) {
    gaussianSmooth(field, sx, sy, sz, sigmas);
    for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
      if (a === 0 || b === 0 || c === 0 || a === sx - 1 || b === sy - 1 || c === sz - 1) {
        const at = (c * sy + b) * sx + a;
        if (field[at]! < BORDER_OUTSIDE) field[at] = BORDER_OUTSIDE;
      }
    }
  }
  let count = 0;
  for (let c = 1; c <= nz; c++) for (let b = 1; b <= ny; b++) for (let a = 1; a <= nx; a++) if (field[(c * sy + b) * sx + a]! < 0) count++;
  return {
    field, dims, size, sigmas, count, exponent: n, assumption: ASSUMED_ROUND_LABEL,
    viewsUsed: views.top ? ['front', 'side', 'top'] : ['front', 'side'],
    constraint: views.top ? 'three-view' : 'two-view',
    warnings, notes: options.localDepth ? [ROUND_FIELD_NOTE, LOCAL_DEPTH_NOTE] : [ROUND_FIELD_NOTE],
    status: count === 0 ? 'empty intersection' : 'ok',
  };
}

/** The field and its surface (surface nets by default, marching cubes with extractor 'mc'). An empty intersection gives the empty mesh. */
export function reconstructRound(views: ValidatedViews, options: RoundFieldOptions): RoundSurfaceResult {
  const r = roundField(views, options);
  if (r.count === 0) return { ...r, mesh: EMPTY_MESH };
  return { ...r, mesh: (options.extractor === 'mc' ? extractMarchingCubes : extractSurfaceNets)(r.field, r.dims, r.size, options.limits ?? LIMITS) };
}

