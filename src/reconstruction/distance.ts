/**
 * Smooth (distance) surface (shape-options R13). An approximation from the silhouettes; the strict hull
 * (hull.ts) is not changed and this file shares nothing with the voxel-face mesher.
 *
 * Each view gets a signed distance to its silhouette edge (negative inside, in model units), sampled
 * at the voxel centers (plus one padded layer). The views are combined by the maximum (intersection).
 * The surface is extracted at distance zero with naive surface nets: one vertex per mixed cell, at the
 * mean of the linearly interpolated zero crossings on the cell's edges, one quad per crossing edge.
 * Closed and consistently oriented by construction. Deterministic. Pure TypeScript.
 */
import type { Dims, Frame, Size } from './convention';
import type { Mask } from './mask';
import { tightFrame } from './mask';
import { sizeFromFrames, topAspectWarning } from './sizing';
import type { ValidatedViews } from './views';
import { validateDims } from './validate';
import { LIMITS, assertTriangleCount, assertVoxelBudget, type Limits } from './limits';
import { EMPTY_MESH, type Mesh } from './mesh';
import { TWO_VIEW_WARNING, type HullOptions, type HullStatus, type ConstraintLevel } from './hull';
import type { ViewName } from './convention';

export const SMOOTH_SURFACE_NOTE =
  'Smooth (distance) surface: an approximation that follows the silhouette edges. It does not recover hidden concavities.';

/** Squared Euclidean distance to the nearest seed (value 1), exact, Felzenszwalb and Huttenlocher. */
function squaredDistance(seed: Uint8Array, w: number, h: number): Float64Array {
  const INF = 1e20;
  const f = new Float64Array(Math.max(w, h));
  const d = new Float64Array(Math.max(w, h));
  const v = new Int32Array(Math.max(w, h));
  const z = new Float64Array(Math.max(w, h) + 1);
  const out = new Float64Array(w * h);
  for (let n = 0; n < out.length; n++) out[n] = seed[n] ? 0 : INF;
  const pass = (len: number, get: (i: number) => number, set: (i: number, x: number) => void) => {
    for (let i = 0; i < len; i++) f[i] = get(i);
    let k = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      const cross = (p: number) => ((f[q]! + q * q) - (f[p]! + p * p)) / (2 * q - 2 * p);
      let s = cross(v[k]!);
      while (s <= z[k]!) { k--; s = cross(v[k]!); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1]! < q) k++;
      const p = v[k]!;
      d[q] = (q - p) * (q - p) + f[p]!;
    }
    for (let i = 0; i < len; i++) set(i, d[i]!);
  };
  for (let x = 0; x < w; x++) pass(h, (y) => out[y * w + x]!, (y, val) => { out[y * w + x] = val; });
  for (let y = 0; y < h; y++) pass(w, (x) => out[y * w + x]!, (x, val) => { out[y * w + x] = val; });
  return out;
}

/** Signed distance (pixels, negative inside, zero on the pixel edge) at pixel centers, with a 1 pixel empty border. */
export interface DistanceField {
  readonly width: number; // padded
  readonly height: number;
  readonly data: Float32Array;
}
export function signedDistance(mask: Mask): DistanceField {
  const w = mask.width + 2, h = mask.height + 2;
  const inside = new Uint8Array(w * h);
  const outside = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const mr = r - 1, mc = c - 1;
      const on = mr >= 0 && mc >= 0 && mr < mask.height && mc < mask.width && mask.data[mr * mask.width + mc] === 1;
      inside[r * w + c] = on ? 1 : 0;
      outside[r * w + c] = on ? 0 : 1;
    }
  }
  const toOutside = squaredDistance(outside, w, h); // for inside pixels
  const toInside = squaredDistance(inside, w, h); // for outside pixels
  const data = new Float32Array(w * h);
  for (let n = 0; n < data.length; n++) {
    data[n] = inside[n] ? -(Math.sqrt(toOutside[n]!) - 0.5) : Math.sqrt(toInside[n]!) - 0.5;
  }
  return { width: w, height: h, data };
}

/** Distance at a point given in mask pixel-edge coordinates (pixel (c, r) covers [c, c+1) x [r, r+1)), bilinear. */
export function sampleField(field: DistanceField, u: number, v: number): number {
  // Pixel centers sit at index + 0.5; the padded array is shifted by one.
  const fx = u - 0.5 + 1, fy = v - 0.5 + 1;
  const cx = Math.min(Math.max(fx, 0), field.width - 1), cy = Math.min(Math.max(fy, 0), field.height - 1);
  const x0 = Math.min(Math.floor(cx), field.width - 2), y0 = Math.min(Math.floor(cy), field.height - 2);
  const tx = cx - x0, ty = cy - y0;
  const d = field.data, w = field.width;
  const a = d[y0 * w + x0]!, b = d[y0 * w + x0 + 1]!, c = d[(y0 + 1) * w + x0]!, e = d[(y0 + 1) * w + x0 + 1]!;
  const value = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + e * tx) * ty;
  return value + Math.hypot(fx - cx, fy - cy); // beyond the padded border: farther outside
}

export interface SmoothResult {
  readonly mesh: Mesh;
  readonly dims: Dims;
  readonly size: Size;
  readonly viewsUsed: readonly ViewName[];
  readonly constraint: ConstraintLevel;
  readonly notes: readonly string[];
  readonly warnings: readonly string[];
  readonly status: HullStatus;
  /** Number of voxel centers inside every view (for the page's count). */
  readonly count: number;
  /** The combined signed field on the padded (nx+2, ny+2, nz+2) sample grid, index (c * sy + b) * sx + a. For tests and measurements. */
  readonly field: Float32Array;
}

/**
 * Naive surface nets on a padded signed field (negative inside). The grid has (nx + 2, ny + 2, nz + 2) samples,
 * index (c * sy + b) * sx + a, with sample a at voxel center i = a - 1. The outermost layer must be outside
 * (positive) so the surface closes. Shared by the Smooth (distance) path and the field experiments.
 */
export function extractSurfaceNets(field: Float32Array, dims: Dims, size: Size, limits: Limits = LIMITS): Mesh {
  const { nx, ny, nz } = dims;
  const sx = nx + 2, sy = ny + 2, sz = nz + 2;
  const at = (a: number, b: number, c: number) => field[(c * sy + b) * sx + a]!;
  const inside = (a: number, b: number, c: number) => at(a, b, c) < 0;
  const cx = sx - 1, cy = sy - 1, cz = sz - 1; // cells of the sample grid
  // Pass 1: count crossing edges (quads) and mixed cells. No mesh buffer exists yet.
  let quads = 0;
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
    const here = inside(a, b, c);
    if (a + 1 < sx && here !== inside(a + 1, b, c)) quads++;
    if (b + 1 < sy && here !== inside(a, b + 1, c)) quads++;
    if (c + 1 < sz && here !== inside(a, b, c + 1)) quads++;
  }
  const triangleCount = assertTriangleCount(2 * quads, limits); // before any mesh buffer
  const cellIndex = new Int32Array(cx * cy * cz).fill(-1);
  const ci = (a: number, b: number, c: number) => (c * cy + b) * cx + a;
  const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  const px = (a: number) => -size.W / 2 + (a - 1 + 0.5) * (size.W / nx);
  const py = (b: number) => -size.H / 2 + (b - 1 + 0.5) * (size.H / ny);
  const pz = (c: number) => -size.D / 2 + (c - 1 + 0.5) * (size.D / nz);
  let vertexCount = 0;
  for (let c = 0; c < cz; c++) for (let b = 0; b < cy; b++) for (let a = 0; a < cx; a++) {
    let any = false, all = true;
    for (const [da, db, dc] of CORNERS) {
      if (inside(a + da, b + db, c + dc)) any = true; else all = false;
    }
    if (any && !all) cellIndex[ci(a, b, c)] = vertexCount++;
  }
  const positions = new Float32Array(3 * vertexCount);
  const indices = new Uint32Array(3 * triangleCount);
  const val = new Float64Array(8);
  for (let c = 0; c < cz; c++) for (let b = 0; b < cy; b++) for (let a = 0; a < cx; a++) {
    const v = cellIndex[ci(a, b, c)]!;
    if (v < 0) continue;
    for (let n = 0; n < 8; n++) val[n] = at(a + CORNERS[n]![0], b + CORNERS[n]![1], c + CORNERS[n]![2]);
    let sumX = 0, sumY = 0, sumZ = 0, n = 0;
    for (const [p, q] of EDGES) {
      const vp = val[p]!, vq = val[q]!;
      if ((vp < 0) === (vq < 0)) continue;
      const t = vp / (vp - vq); // vp and vq have opposite sides of zero (vp - vq != 0)
      const P = CORNERS[p]!, Q = CORNERS[q]!;
      sumX += px(a + P[0]) + t * (px(a + Q[0]) - px(a + P[0]));
      sumY += py(b + P[1]) + t * (py(b + Q[1]) - py(b + P[1]));
      sumZ += pz(c + P[2]) + t * (pz(c + Q[2]) - pz(c + P[2]));
      n++;
    }
    positions[3 * v] = sumX / n; positions[3 * v + 1] = sumY / n; positions[3 * v + 2] = sumZ / n;
  }
  let t = 0;
  const quad = (q0: number, q1: number, q2: number, q3: number, flip: boolean) => {
    const o = 3 * t;
    if (flip) { indices[o] = q0; indices[o + 1] = q3; indices[o + 2] = q2; indices[o + 3] = q0; indices[o + 4] = q2; indices[o + 5] = q1; }
    else { indices[o] = q0; indices[o + 1] = q1; indices[o + 2] = q2; indices[o + 3] = q0; indices[o + 4] = q2; indices[o + 5] = q3; }
    t += 2;
  };
  const cell = (a: number, b: number, c: number) => cellIndex[ci(a, b, c)]!;
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
    const here = inside(a, b, c);
    if (a + 1 < sx && here !== inside(a + 1, b, c)) quad(cell(a, b - 1, c - 1), cell(a, b, c - 1), cell(a, b, c), cell(a, b - 1, c), !here);
    if (b + 1 < sy && here !== inside(a, b + 1, c)) quad(cell(a - 1, b, c - 1), cell(a - 1, b, c), cell(a, b, c), cell(a, b, c - 1), !here);
    if (c + 1 < sz && here !== inside(a, b, c + 1)) quad(cell(a - 1, b - 1, c), cell(a, b - 1, c), cell(a, b, c), cell(a - 1, b, c), !here);
  }
  if (t !== triangleCount) throw new Error(`mesh bookkeeping mismatch: triangles ${t}/${triangleCount}`);
  return { positions, indices, vertexCount, triangleCount };
}

const OUTSIDE_PAD = 1e-6;

export function reconstructSmooth(views: ValidatedViews, options: HullOptions): SmoothResult {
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
  const warnings = views.top ? [...views.warnings] : [TWO_VIEW_WARNING, ...views.warnings];
  if (views.top && frames.top) {
    const w = topAspectWarning(frames.top, size);
    if (w) warnings.push(w);
  }
  const sx = nx + 2, sy = ny + 2, sz = nz + 2;
  // Per-view 2D tables over the padded sample grid, in model units. Padded index a is voxel i = a - 1.
  const table = (
    mask: Mask, nu: number, nv: number, uOf: (a: number) => number, vOf: (b: number) => number,
    unitU: number, unitV: number,
  ): Float32Array => {
    const field = signedDistance(mask);
    const unit = Math.sqrt(unitU * unitV); // model units per pixel
    const out = new Float32Array((nu + 2) * (nv + 2));
    for (let b = 0; b < nv + 2; b++) {
      for (let a = 0; a < nu + 2; a++) out[b * (nu + 2) + a] = sampleField(field, uOf(a), vOf(b)) * unit;
    }
    return out;
  };
  const front = table(views.front, nx, ny,
    (a) => frames.front.x + ((a - 1 + 0.5) / nx) * frames.front.w,
    (b) => frames.front.y + ((ny - 1 - (b - 1) + 0.5) / ny) * frames.front.h,
    size.W / frames.front.w, size.H / frames.front.h);
  const side = table(views.side, nz, ny,
    (c) => frames.side.x + ((nz - 1 - (c - 1) + 0.5) / nz) * frames.side.w,
    (b) => frames.side.y + ((ny - 1 - (b - 1) + 0.5) / ny) * frames.side.h,
    size.D / frames.side.w, size.H / frames.side.h);
  const top = views.top && frames.top
    ? table(views.top, nx, nz,
      (a) => frames.top!.x + ((a - 1 + 0.5) / nx) * frames.top!.w,
      (c) => frames.top!.y + ((c - 1 + 0.5) / nz) * frames.top!.h,
      size.W / frames.top.w, size.D / frames.top.h)
    : null;
  // Combined field: maximum of the views (intersection). The outermost layer is forced outside so the surface closes.
  const field = new Float32Array(sx * sy * sz);
  let count = 0;
  for (let c = 0; c < sz; c++) {
    for (let b = 0; b < sy; b++) {
      for (let a = 0; a < sx; a++) {
        let d = Math.max(front[b * sx + a]!, side[b * sz + c]!);
        if (top) d = Math.max(d, top[c * sx + a]!);
        const border = a === 0 || b === 0 || c === 0 || a === sx - 1 || b === sy - 1 || c === sz - 1;
        if (border) d = Math.max(d, OUTSIDE_PAD);
        else if (d < 0) count++;
        field[(c * sy + b) * sx + a] = d;
      }
    }
  }
  const constraint: ConstraintLevel = views.top ? 'three-view' : 'two-view';
  const base = {
    dims, size, field, constraint, notes: [SMOOTH_SURFACE_NOTE], warnings, count,
    viewsUsed: (views.top ? ['front', 'side', 'top'] : ['front', 'side']) as ViewName[],
  };
  if (count === 0) return { ...base, mesh: EMPTY_MESH, status: 'empty intersection' };

  return { ...base, mesh: extractSurfaceNets(field, dims, size, limits), status: 'ok' };
}
