/**
 * Smoothed signed field of an occupancy grid (spec 6, R4.1 S2 and R4.2). Experiment code, not wired into
 * the worker or the page; nothing here changes the strict hull or any existing output.
 *
 * Steps: exact 3D Euclidean distance (the Felzenszwalb and Huttenlocher method that distance.ts uses in 2D,
 * here with a spacing per axis) to a signed field, separable Gaussian smoothing with a sigma per axis, and the
 * border layer forced outside so the existing surface nets (extractSurfaceNets in distance.ts) close the mesh.
 *
 * Field convention: the padded (nx + 2, ny + 2, nz + 2) grid of distance.ts, index (c * sy + b) * sx + a with
 * sample a at voxel center i = a - 1. Negative inside, positive outside, in model units. A voxel center
 * is at its distance to the nearest center of the other class, so an inside and an outside neighbor along an
 * axis hold -s and +s and the zero crossing sits on the voxel face between them (s is the spacing).
 * Pure TypeScript. Deterministic.
 */
import type { Dims, Size } from './convention';
import { ReconstructionError, assertPositiveFinite } from './errors';
import { LIMITS, assertVoxelBudget, type Limits } from './limits';
import { validateDims } from './validate';

/** Smoothing setting (R4.2): physical = model units (height 1: 0.008, 0.016, 0.024), voxels = per axis. */
export type FieldSmoothing =
  | { readonly kind: 'physical'; readonly radius: number }
  | { readonly kind: 'voxels'; readonly radius: number };

export interface Spacing { readonly x: number; readonly y: number; readonly z: number }
export interface Sigmas { readonly x: number; readonly y: number; readonly z: number }

/** Voxel size per axis in model units. */
export function spacingOf(dims: Dims, size: Size): Spacing {
  return { x: size.W / dims.nx, y: size.H / dims.ny, z: size.D / dims.nz };
}

/** Gaussian sigma per axis in voxels. Physical: radius / spacing_axis. Voxel-relative: radius on every axis. */
export function sigmasFor(smoothing: FieldSmoothing, spacing: Spacing): Sigmas {
  const r = smoothing.radius;
  if (typeof r !== 'number' || !Number.isFinite(r) || r < 0) {
    throw new ReconstructionError('invalid-number', `smoothing radius must be a finite number, 0 or more, got ${String(r)}.`, 'radius');
  }
  if (smoothing.kind === 'voxels') return { x: r, y: r, z: r };
  assertPositiveFinite(spacing.x, 'spacing.x');
  assertPositiveFinite(spacing.y, 'spacing.y');
  assertPositiveFinite(spacing.z, 'spacing.z');
  return { x: r / spacing.x, y: r / spacing.y, z: r / spacing.z };
}

/** Largest sigma (voxels) accepted per axis: the kernel then spans at most 2 * 64 + 1 samples. */
export const MAX_SIGMA_VOXELS = 16;
/** Below this sigma (voxels) the kernel weight at one voxel is below 1e-100, so the pass is skipped. */
const MIN_SIGMA_VOXELS = 0.05;

const INF = 1e20;

/**
 * Squared distance (model units squared) from every sample to the nearest seed, exact. `out` holds 0 at seeds and
 * INF elsewhere on entry and the squared distance on return. Three 1D passes, one per axis.
 */
function squaredDistance(out: Float32Array, sx: number, sy: number, sz: number, spacing: Spacing): void {
  const longest = Math.max(sx, sy, sz);
  const f = new Float64Array(longest);
  const d = new Float64Array(longest);
  const v = new Int32Array(longest);
  const z = new Float64Array(longest + 1);
  const pass = (len: number, step: number, base: number, s: number) => {
    const w = s * s;
    for (let i = 0; i < len; i++) f[i] = out[base + i * step]!;
    let k = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      const cross = (p: number) => ((f[q]! + w * q * q) - (f[p]! + w * p * p)) / (2 * w * (q - p));
      let t = cross(v[k]!);
      while (t <= z[k]!) { k--; t = cross(v[k]!); }
      k++; v[k] = q; z[k] = t; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1]! < q) k++;
      const p = v[k]!;
      d[q] = w * (q - p) * (q - p) + f[p]!;
    }
    for (let i = 0; i < len; i++) out[base + i * step] = d[i]!;
  };
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) pass(sx, 1, (c * sy + b) * sx, spacing.x);
  for (let c = 0; c < sz; c++) for (let a = 0; a < sx; a++) pass(sy, sx, c * sy * sx + a, spacing.y);
  for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) pass(sz, sx * sy, b * sx + a, spacing.z);
}

/**
 * Signed distance field of an occupancy grid on the padded sample grid (1 layer of outside on every side).
 * Needs at least one outside sample, which the padding always gives. With no inside voxel the field is the
 * constant diagonal of the box, positive.
 */
export function signedDistance3D(occupancy: Uint8Array, dimsIn: Dims, size: Size, limits: Limits = LIMITS): Float32Array {
  const dims = validateDims(dimsIn);
  assertVoxelBudget(dims, limits); // before any allocation
  const { nx, ny, nz } = dims;
  if (occupancy.length !== nx * ny * nz) {
    throw new ReconstructionError('invalid-occupancy', `occupancy has ${occupancy.length} entries, expected ${nx * ny * nz}.`, 'occupancy');
  }
  const sx = nx + 2, sy = ny + 2, sz = nz + 2;
  const spacing = spacingOf(dims, size);
  assertPositiveFinite(spacing.x, 'size.W');
  assertPositiveFinite(spacing.y, 'size.H');
  assertPositiveFinite(spacing.z, 'size.D');
  const total = sx * sy * sz;
  const inside = new Uint8Array(total);
  let any = false;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (occupancy[(j * nz + k) * nx + i]) { inside[((k + 1) * sy + (j + 1)) * sx + i + 1] = 1; any = true; }
  }
  const out = new Float32Array(total);
  if (!any) {
    out.fill(Math.hypot(size.W, size.H, size.D));
    return out;
  }
  // Outside samples: distance to the nearest inside center.
  for (let n = 0; n < total; n++) out[n] = inside[n] ? 0 : INF;
  squaredDistance(out, sx, sy, sz, spacing);
  for (let n = 0; n < total; n++) if (!inside[n]) out[n] = Math.sqrt(out[n]!);
  // Inside samples: distance to the nearest outside center (the working array is freed on return).
  const toOutside = new Float32Array(total);
  for (let n = 0; n < total; n++) toOutside[n] = inside[n] ? INF : 0;
  squaredDistance(toOutside, sx, sy, sz, spacing);
  for (let n = 0; n < total; n++) if (inside[n]) out[n] = -Math.sqrt(toOutside[n]!);
  return out;
}

/** Normalized Gaussian kernel, half width round(4 sigma) (truncate 4, as the offline experiment's filter). */
function kernelOf(sigma: number): Float64Array {
  const radius = Math.max(1, Math.floor(4 * sigma + 0.5));
  const k = new Float64Array(2 * radius + 1);
  let sum = 0;
  for (let t = -radius; t <= radius; t++) { const w = Math.exp(-(t * t) / (2 * sigma * sigma)); k[t + radius] = w; sum += w; }
  for (let t = 0; t < k.length; t++) k[t] = k[t]! / sum;
  return k;
}

/**
 * Separable Gaussian smoothing in place, a sigma per axis in voxels (0 leaves that axis alone). Edges repeat the
 * nearest sample. The kernel sums to 1, so a constant field stays constant.
 */
export function gaussianSmooth(field: Float32Array, sx: number, sy: number, sz: number, sigmas: Sigmas): void {
  for (const [name, s] of [['x', sigmas.x], ['y', sigmas.y], ['z', sigmas.z]] as const) {
    if (typeof s !== 'number' || !Number.isFinite(s) || s < 0 || s > MAX_SIGMA_VOXELS) {
      throw new ReconstructionError('invalid-number', `sigma ${name} must be between 0 and ${MAX_SIGMA_VOXELS} voxels, got ${String(s)}.`, `sigma.${name}`);
    }
  }
  const line = new Float64Array(Math.max(sx, sy, sz));
  const pass = (sigma: number, len: number, step: number, bases: (visit: (base: number) => void) => void) => {
    if (sigma < MIN_SIGMA_VOXELS) return; // the kernel is the identity to float32 precision
    const kernel = kernelOf(sigma);
    const radius = (kernel.length - 1) / 2;
    bases((base) => {
      for (let i = 0; i < len; i++) line[i] = field[base + i * step]!;
      for (let i = 0; i < len; i++) {
        let acc = 0;
        for (let t = -radius; t <= radius; t++) {
          const at = i + t < 0 ? 0 : i + t >= len ? len - 1 : i + t;
          acc += kernel[t + radius]! * line[at]!;
        }
        field[base + i * step] = acc;
      }
    });
  };
  pass(sigmas.x, sx, 1, (visit) => { for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) visit((c * sy + b) * sx); });
  pass(sigmas.y, sy, sx, (visit) => { for (let c = 0; c < sz; c++) for (let a = 0; a < sx; a++) visit(c * sy * sx + a); });
  pass(sigmas.z, sz, sx * sy, (visit) => { for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) visit(b * sx + a); });
}

/** Smallest positive value forced on the outermost layer, as in distance.ts. */
export const BORDER_OUTSIDE = 1e-6;

export interface SmoothedField {
  /** Padded (nx + 2, ny + 2, nz + 2) field, index (c * sy + b) * sx + a. Negative inside. */
  readonly field: Float32Array;
  readonly sigmas: Sigmas;
  readonly spacing: Spacing;
}

/**
 * Occupancy to smoothed signed field, ready for extractSurfaceNets. The outermost layer is forced outside after
 * smoothing. With radius 0 the inside set equals the occupancy.
 */
export function smoothedField(
  occupancy: Uint8Array, dims: Dims, size: Size, smoothing: FieldSmoothing, limits: Limits = LIMITS,
): SmoothedField {
  const spacing = spacingOf(dims, size);
  const sigmas = sigmasFor(smoothing, spacing); // validate before any allocation
  const field = signedDistance3D(occupancy, dims, size, limits);
  const sx = dims.nx + 2, sy = dims.ny + 2, sz = dims.nz + 2;
  gaussianSmooth(field, sx, sy, sz, sigmas);
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
    if (a === 0 || b === 0 || c === 0 || a === sx - 1 || b === sy - 1 || c === sz - 1) {
      const n = (c * sy + b) * sx + a;
      if (field[n]! < BORDER_OUTSIDE) field[n] = BORDER_OUTSIDE;
    }
  }
  return { field, sigmas, spacing };
}
