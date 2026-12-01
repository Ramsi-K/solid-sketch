/**
 * Quality metrics for the reconstruction-quality experiments (spec 6, requirement R3.3).
 * Pure functions over meshes, masks and occupancy grids. Nothing here is used by the app.
 * Distances are in model units (overall height 1) unless a name says pixels or voxels.
 */
import type { Mesh } from '../../src/reconstruction/mesh';
import { edgeReport, minTriangleArea, signedVolume, triangleArea } from '../../src/reconstruction/meshCheck';
import { signedDistance } from '../../src/reconstruction/distance';
import type { Frame, Size, ViewName } from '../../src/reconstruction/convention';
import type { Mask } from '../../src/reconstruction/mask';

// ---------------------------------------------------------------------------------------- statistics
export interface Stats { readonly mean: number; readonly p95: number; readonly max: number }
/** Nearest-rank percentile of a list (already sorted ascending). */
export function percentile(sorted: ArrayLike<number>, q: number): number {
  if (sorted.length === 0) return NaN;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))]!;
}
export function statsOf(values: ArrayLike<number>): Stats {
  const sorted = Float64Array.from(values).sort();
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) sum += sorted[i]!;
  return { mean: sorted.length ? sum / sorted.length : NaN, p95: percentile(sorted, 0.95), max: sorted.length ? sorted[sorted.length - 1]! : NaN };
}

// ---------------------------------------------------------------------------------------- volume scores
export interface VolumeScores { readonly iou: number; readonly excessPct: number; readonly missingPct: number }
/**
 * Occupancy against a reference occupancy sampled at the same cells. IoU = both / (both + only candidate +
 * only reference). Excess and missing are the shares of the reference volume (same definition as the
 * earlier fixture experiments). Both inputs are 0/1 arrays of equal length.
 */
export function volumeScores(candidate: ArrayLike<number>, reference: ArrayLike<number>): VolumeScores {
  if (candidate.length !== reference.length) throw new RangeError('occupancy arrays differ in length');
  let both = 0, onlyC = 0, onlyR = 0;
  for (let i = 0; i < candidate.length; i++) {
    const c = candidate[i] ? 1 : 0, r = reference[i] ? 1 : 0;
    if (c && r) both++; else if (c) onlyC++; else if (r) onlyR++;
  }
  const union = both + onlyC + onlyR;
  const refVolume = both + onlyR;
  return {
    iou: union === 0 ? 1 : both / union,
    excessPct: refVolume === 0 ? (onlyC === 0 ? 0 : Infinity) : (100 * onlyC) / refVolume,
    missingPct: refVolume === 0 ? 0 : (100 * onlyR) / refVolume,
  };
}

// ---------------------------------------------------------------------------------------- triangle geometry
type V3 = readonly [number, number, number];
/** Squared distance from p to triangle abc (closest point by Voronoi regions, Ericson, Real-Time Collision Detection). */
export function pointTriangleSq(px: number, py: number, pz: number, a: V3, b: V3, c: V3): number {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
  const apx = px - a[0], apy = py - a[1], apz = pz - a[2];
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  const sq = (x: number, y: number, z: number) => x * x + y * y + z * z;
  if (d1 <= 0 && d2 <= 0) return sq(apx, apy, apz);
  const bpx = px - b[0], bpy = py - b[1], bpz = pz - b[2];
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return sq(bpx, bpy, bpz);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    return sq(apx - v * abx, apy - v * aby, apz - v * abz);
  }
  const cpx = px - c[0], cpy = py - c[1], cpz = pz - c[2];
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return sq(cpx, cpy, cpz);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    return sq(apx - w * acx, apy - w * acy, apz - w * acz);
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    const qx = bpx - w * (c[0] - b[0]), qy = bpy - w * (c[1] - b[1]), qz = bpz - w * (c[2] - b[2]);
    return sq(qx, qy, qz);
  }
  const denom = 1 / (va + vb + vc);
  const v = vb * denom, w = vc * denom;
  return sq(apx - abx * v - acx * w, apy - aby * v - acy * w, apz - abz * v - acz * w);
}
function vertex(mesh: Pick<Mesh, 'positions' | 'indices'>, t: number, n: number): V3 {
  const i = 3 * mesh.indices[3 * t + n]!;
  return [mesh.positions[i]!, mesh.positions[i + 1]!, mesh.positions[i + 2]!];
}
/** Unit normal of triangle t (counter-clockwise from outside), or null for a zero-area triangle. */
export function triangleNormal(mesh: Pick<Mesh, 'positions' | 'indices'>, t: number): V3 | null {
  const a = vertex(mesh, t, 0), b = vertex(mesh, t, 1), c = vertex(mesh, t, 2);
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  return len > 0 ? [nx / len, ny / len, nz / len] : null;
}

/** Uniform grid over a triangle mesh for nearest-surface queries. */
export class TriIndex {
  private readonly lo: [number, number, number];
  private readonly cell: [number, number, number];
  private readonly g: number;
  private readonly start: Int32Array;
  private readonly items: Int32Array;
  constructor(readonly mesh: Mesh) {
    const T = mesh.triangleCount;
    const lo: [number, number, number] = [Infinity, Infinity, Infinity], hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < mesh.positions.length; i += 3) for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a]!, mesh.positions[i + a]!); hi[a] = Math.max(hi[a]!, mesh.positions[i + a]!);
    }
    this.g = Math.max(2, Math.min(96, Math.round(Math.cbrt(Math.max(T, 1) / 2))));
    this.lo = lo;
    this.cell = [0, 1, 2].map((a) => Math.max((hi[a]! - lo[a]!) / this.g, 1e-12)) as [number, number, number];
    const g = this.g;
    const range = (t: number) => {
      const a = vertex(mesh, t, 0), b = vertex(mesh, t, 1), c = vertex(mesh, t, 2);
      const r: number[] = [];
      for (let ax = 0; ax < 3; ax++) {
        const mn = Math.min(a[ax]!, b[ax]!, c[ax]!), mx = Math.max(a[ax]!, b[ax]!, c[ax]!);
        r.push(this.clampCell((mn - lo[ax]!) / this.cell[ax]!), this.clampCell((mx - lo[ax]!) / this.cell[ax]!));
      }
      return r as [number, number, number, number, number, number];
    };
    const counts = new Int32Array(g * g * g + 1);
    for (let t = 0; t < T; t++) {
      const [x0, x1, y0, y1, z0, z1] = range(t);
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) counts[(z * g + y) * g + x + 1]!++;
    }
    for (let i = 1; i < counts.length; i++) counts[i] = counts[i]! + counts[i - 1]!;
    this.start = counts;
    this.items = new Int32Array(counts[counts.length - 1]!);
    const fill = counts.slice(0, g * g * g);
    for (let t = 0; t < T; t++) {
      const [x0, x1, y0, y1, z0, z1] = range(t);
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.items[fill[(z * g + y) * g + x]!++] = t;
    }
  }
  private clampCell(v: number): number { return Math.min(this.g - 1, Math.max(0, Math.floor(v))); }
  /** Nearest triangle to a point: squared distance and triangle index. */
  nearest(px: number, py: number, pz: number): { d2: number; tri: number } {
    const g = this.g, p = [px, py, pz] as const;
    const c0 = [0, 1, 2].map((a) => this.clampCell((p[a]! - this.lo[a]!) / this.cell[a]!));
    let best = Infinity, bestTri = -1;
    const visit = (x: number, y: number, z: number) => {
      const k = (z * g + y) * g + x;
      for (let n = this.start[k]!; n < this.start[k + 1]!; n++) {
        const t = this.items[n]!;
        const d2 = pointTriangleSq(px, py, pz, vertex(this.mesh, t, 0), vertex(this.mesh, t, 1), vertex(this.mesh, t, 2));
        if (d2 < best) { best = d2; bestTri = t; }
      }
    };
    for (let r = 0; r <= g; r++) {
      const lo = c0.map((c) => Math.max(0, c - r)), hi = c0.map((c) => Math.min(g - 1, c + r));
      for (let z = lo[2]!; z <= hi[2]!; z++) for (let y = lo[1]!; y <= hi[1]!; y++) {
        const edgeRow = z === c0[2]! - r || z === c0[2]! + r || y === c0[1]! - r || y === c0[1]! + r;
        if (edgeRow || r === 0) for (let x = lo[0]!; x <= hi[0]!; x++) visit(x, y, z);
        else {
          if (c0[0]! - r >= 0) visit(c0[0]! - r, y, z);
          if (c0[0]! + r < g) visit(c0[0]! + r, y, z);
        }
      }
      // Everything not yet visited lies outside the block of cells [lo, hi]. Bound its distance from below.
      let bound = Infinity;
      for (let a = 0; a < 3; a++) {
        if (lo[a]! > 0) bound = Math.min(bound, Math.abs(p[a]! - (this.lo[a]! + lo[a]! * this.cell[a]!)));
        if (hi[a]! < g - 1) bound = Math.min(bound, Math.abs(this.lo[a]! + (hi[a]! + 1) * this.cell[a]! - p[a]!));
      }
      if (bound === Infinity || best <= bound * bound) break;
    }
    return { d2: best, tri: bestTri };
  }
}

/** Deterministic pseudo-random generator (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Points uniformly by area on a mesh. Returns positions and the triangle each point lies on. */
export function sampleSurface(mesh: Mesh, count: number, seed = 1): { points: Float64Array; tri: Int32Array } {
  const T = mesh.triangleCount;
  const cum = new Float64Array(T);
  let total = 0;
  for (let t = 0; t < T; t++) { total += triangleArea(mesh, t); cum[t] = total; }
  const rnd = mulberry32(seed);
  const points = new Float64Array(3 * count), tri = new Int32Array(count);
  for (let n = 0; n < count; n++) {
    const target = rnd() * total;
    let lo = 0, hi = T - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid]! < target) lo = mid + 1; else hi = mid; }
    const a = vertex(mesh, lo, 0), b = vertex(mesh, lo, 1), c = vertex(mesh, lo, 2);
    const r1 = Math.sqrt(rnd()), r2 = rnd();
    const wa = 1 - r1, wb = r1 * (1 - r2), wc = r1 * r2;
    for (let k = 0; k < 3; k++) points[3 * n + k] = wa * a[k]! + wb * b[k]! + wc * c[k]!;
    tri[n] = lo;
  }
  return { points, tri };
}

// ---------------------------------------------------------------------------------------- surface error
export interface DirectionalError { readonly distance: Stats; readonly normalAngleDeg: Stats; readonly samples: number }
export interface SurfaceError { readonly candidateToReference: DirectionalError; readonly referenceToCandidate: DirectionalError }
function directional(from: Mesh, to: TriIndex, count: number, seed: number): DirectionalError {
  const { points, tri } = sampleSurface(from, count, seed);
  const dist = new Float64Array(count), ang = new Float64Array(count);
  for (let n = 0; n < count; n++) {
    const hit = to.nearest(points[3 * n]!, points[3 * n + 1]!, points[3 * n + 2]!);
    dist[n] = Math.sqrt(hit.d2);
    const a = triangleNormal(from, tri[n]!), b = triangleNormal(to.mesh, hit.tri);
    ang[n] = a && b ? (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI : 0;
  }
  return { distance: statsOf(dist), normalAngleDeg: statsOf(ang), samples: count };
}
/**
 * Points uniformly by area on each mesh, distance to the nearest point of the other mesh and the angle
 * between the two face normals (the sample's triangle and the nearest triangle), in both directions.
 * The nearest triangle's face normal is used, not an interpolated one. Seeded, so repeatable.
 */
export function surfaceError(candidate: Mesh, reference: Mesh, samples = 20000, seed = 1): SurfaceError {
  const toRef = new TriIndex(reference), toCand = new TriIndex(candidate);
  return {
    candidateToReference: directional(candidate, toRef, samples, seed),
    referenceToCandidate: directional(reference, toCand, samples, seed + 1),
  };
}

// ---------------------------------------------------------------------------------------- topology and validity
export interface Topology {
  readonly components: number;
  /** Per component: vertices, Euler characteristic V - E + F, genus (2 - chi) / 2. */
  readonly perComponent: ReadonlyArray<{ vertices: number; triangles: number; euler: number; genus: number }>;
  /** Sum of the component genera. Only meaningful when the mesh is a closed manifold. */
  readonly genus: number;
}
/**
 * Connected components by shared vertex index (triangles that share a vertex are one component), and the
 * genus of each from the Euler characteristic. Valid for closed orientable manifolds.
 */
export function topology(mesh: Pick<Mesh, 'indices' | 'vertexCount' | 'triangleCount'>): Topology {
  const V = mesh.vertexCount;
  const parent = new Int32Array(V).map((_, i) => i);
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]!]!; x = parent[x]!; } return x; };
  const idx = mesh.indices;
  for (let t = 0; t < idx.length; t += 3) {
    const a = find(idx[t]!);
    for (let k = 1; k < 3; k++) { const b = find(idx[t + k]!); if (a !== b) parent[b] = a; }
  }
  const info = new Map<number, { vertices: Set<number>; edges: Set<number>; triangles: number }>();
  for (let t = 0; t < idx.length; t += 3) {
    const root = find(idx[t]!);
    let c = info.get(root);
    if (!c) { c = { vertices: new Set(), edges: new Set(), triangles: 0 }; info.set(root, c); }
    c.triangles++;
    for (let e = 0; e < 3; e++) {
      const a = idx[t + e]!, b = idx[t + (e + 1) % 3]!;
      c.vertices.add(a);
      c.edges.add(Math.min(a, b) * V + Math.max(a, b));
    }
  }
  const perComponent = [...info.values()].map((c) => {
    const euler = c.vertices.size - c.edges.size + c.triangles;
    return { vertices: c.vertices.size, triangles: c.triangles, euler, genus: (2 - euler) / 2 };
  }).sort((p, q) => q.triangles - p.triangles);
  return { components: perComponent.length, perComponent, genus: perComponent.reduce((s, c) => s + c.genus, 0) };
}
export interface Validity {
  readonly finite: boolean;
  readonly validIndices: boolean;
  /** Every directed edge appears as often as its reverse. */
  readonly closed: boolean;
  /** Every edge is in exactly two triangles, once in each direction. */
  readonly manifold: boolean;
  /** Closed and the signed volume is positive: consistently wound, facing outward. */
  readonly consistentWinding: boolean;
  readonly degenerateTriangles: number;
  readonly ok: boolean;
}
export const DEGENERATE_AREA = 1e-12; // model units squared; a voxel face at resolution 128 is about 6e-5
export function validity(mesh: Mesh): Validity {
  let finite = true;
  for (let i = 0; i < mesh.positions.length; i++) if (!Number.isFinite(mesh.positions[i]!)) { finite = false; break; }
  let validIndices = mesh.positions.length === 3 * mesh.vertexCount && mesh.indices.length === 3 * mesh.triangleCount;
  for (let i = 0; i < mesh.indices.length && validIndices; i++) if (mesh.indices[i]! >= mesh.vertexCount) validIndices = false;
  if (!finite || !validIndices || mesh.triangleCount === 0) {
    return { finite, validIndices, closed: false, manifold: false, consistentWinding: false, degenerateTriangles: 0, ok: false };
  }
  const report = edgeReport(mesh);
  let degenerateTriangles = 0;
  for (let t = 0; t < mesh.triangleCount; t++) if (triangleArea(mesh, t) < DEGENERATE_AREA) degenerateTriangles++;
  const consistentWinding = report.watertight && signedVolume(mesh) > 0;
  return {
    finite, validIndices, closed: report.watertight, manifold: report.manifold, consistentWinding, degenerateTriangles,
    ok: report.manifold && consistentWinding && degenerateTriangles === 0,
  };
}
export { minTriangleArea };

/** Diagnostic only: share of mesh area whose normal is within `degrees` of a coordinate axis. Never decides a candidate. */
export function axisAlignedShare(mesh: Mesh, degrees = 5): number {
  const cos = Math.cos((degrees * Math.PI) / 180);
  let aligned = 0, total = 0;
  for (let t = 0; t < mesh.triangleCount; t++) {
    const area = triangleArea(mesh, t), n = triangleNormal(mesh, t);
    total += area;
    if (n && Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])) >= cos) aligned += area;
  }
  return total === 0 ? 0 : aligned / total;
}

// ---------------------------------------------------------------------------------------- silhouettes
/** Maps a model point to pixel coordinates (edge coordinates: pixel (c, r) covers [c, c+1) x [r, r+1)) of a view's mask. */
export function projector(view: ViewName, frame: Frame, size: Size): (x: number, y: number, z: number) => [number, number] {
  const { W, H, D } = size;
  switch (view) {
    case 'front': return (x, y) => [frame.x + ((x + W / 2) / W) * frame.w, frame.y + ((H / 2 - y) / H) * frame.h];
    case 'side': return (_x, y, z) => [frame.x + ((D / 2 - z) / D) * frame.w, frame.y + ((H / 2 - y) / H) * frame.h];
    case 'top': return (x, _y, z) => [frame.x + ((x + W / 2) / W) * frame.w, frame.y + ((z + D / 2) / D) * frame.h];
  }
}
/** Orthographic projection of the whole mesh as a filled mask: a pixel is inside when its center lies in a projected triangle. */
export function rasterizeProjection(mesh: Mesh, project: (x: number, y: number, z: number) => [number, number], width: number, height: number): Mask {
  const data = new Uint8Array(width * height);
  const p = mesh.positions;
  const pts = new Float64Array(2 * mesh.vertexCount);
  for (let v = 0; v < mesh.vertexCount; v++) {
    const [c, r] = project(p[3 * v]!, p[3 * v + 1]!, p[3 * v + 2]!);
    pts[2 * v] = c; pts[2 * v + 1] = r;
  }
  for (let t = 0; t < mesh.triangleCount; t++) {
    const ia = mesh.indices[3 * t]!, ib = mesh.indices[3 * t + 1]!, ic = mesh.indices[3 * t + 2]!;
    const ax = pts[2 * ia]!, ay = pts[2 * ia + 1]!, bx = pts[2 * ib]!, by = pts[2 * ib + 1]!, cx = pts[2 * ic]!, cy = pts[2 * ic + 1]!;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area === 0) continue;
    const c0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), c1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const r0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), r1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    for (let r = r0; r <= r1; r++) {
      const py = r + 0.5;
      for (let c = c0; c <= c1; c++) {
        const px = c + 0.5;
        const w0 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area;
        const w1 = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) data[r * width + c] = 1;
      }
    }
  }
  return { width, height, data };
}
function outlinePixels(mask: Mask): number[] {
  const out: number[] = [];
  const { width: w, height: h, data } = mask;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (!data[r * w + c]) continue;
    if (c === 0 || r === 0 || c === w - 1 || r === h - 1 || !data[r * w + c - 1] || !data[r * w + c + 1] || !data[(r - 1) * w + c] || !data[(r + 1) * w + c]) out.push(r * w + c);
  }
  return out;
}
/**
 * Distance from an outline pixel to the other mask's outline pixels, from that mask's signed distance at the pixel
 * (zero on the pixel edge, so an inside pixel on the outline reads -0.5 and the first outside pixel reads +0.5).
 */
function outlineGap(sd: number): number { return sd < 0 ? Math.max(0, -sd - 0.5) : sd + 0.5; }
export interface Displacement { readonly p95: number; readonly max: number; readonly samples: number }
/**
 * Boundary displacement between two masks of the same size, in pixels: every outline pixel of each mask
 * (an inside pixel with a 4-neighbour outside) is measured against the other mask's edge with the exact
 * signed distance from distance.ts. Both directions are pooled. Zero for identical masks. It is a
 * different measure from the change in area: a mask can keep its area and move its outline, and the
 * reverse.
 */
export function boundaryDisplacement(a: Mask, b: Mask): Displacement {
  if (a.width !== b.width || a.height !== b.height) throw new RangeError('masks differ in size');
  const stride = a.width + 2;
  const at = (m: Mask, pixel: number) => { const r = Math.floor(pixel / m.width), c = pixel % m.width; return (r + 1) * stride + c + 1; };
  const fa = signedDistance(a).data, fb = signedDistance(b).data;
  const values: number[] = [];
  for (const p of outlinePixels(a)) values.push(outlineGap(fb[at(a, p)]!));
  for (const p of outlinePixels(b)) values.push(outlineGap(fa[at(b, p)]!));
  const s = statsOf(values);
  return { p95: s.p95, max: s.max, samples: values.length };
}
/** Signed change of the projected area against the mask area, in percent of the mask area. */
export function projectedAreaChangePct(projection: Mask, mask: Mask): number {
  let p = 0, m = 0;
  for (let i = 0; i < projection.data.length; i++) { p += projection.data[i]!; m += mask.data[i]!; }
  return m === 0 ? NaN : (100 * (p - m)) / m;
}
export interface ViewSilhouette {
  readonly displacementPx: Displacement;
  readonly displacementModel: { readonly p95: number; readonly max: number };
  readonly displacementVoxels: { readonly p95: number; readonly max: number };
  readonly areaChangePct: number;
}
/** Both silhouette measures for one view. `voxel` is the voxel edge in the plane of the view, in model units. */
export function viewSilhouette(mesh: Mesh, mask: Mask, view: ViewName, frame: Frame, size: Size, resolution: number): ViewSilhouette {
  const projection = rasterizeProjection(mesh, projector(view, frame, size), mask.width, mask.height);
  const d = boundaryDisplacement(projection, mask);
  const [pw, ph] = view === 'front' ? [size.W, size.H] : view === 'side' ? [size.D, size.H] : [size.W, size.D];
  const unit = Math.sqrt((pw / frame.w) * (ph / frame.h)); // model units per pixel
  const voxel = Math.sqrt((pw / resolution) * (ph / resolution));
  return {
    displacementPx: d,
    displacementModel: { p95: d.p95 * unit, max: d.max * unit },
    displacementVoxels: { p95: (d.p95 * unit) / voxel, max: (d.max * unit) / voxel },
    areaChangePct: projectedAreaChangePct(projection, mask),
  };
}

// ---------------------------------------------------------------------------------------- thin parts
export interface SliceLoop { readonly cx: number; readonly cz: number; readonly extentX: number; readonly extentZ: number }
/**
 * Loops of the intersection of the mesh with the horizontal plane y = h. Segments are chained through the
 * mesh edges they cross, so no tolerance is needed. Each loop is reported by its bounding box in x and z.
 */
export function sliceLoops(mesh: Mesh, h: number): SliceLoop[] {
  const V = mesh.vertexCount, p = mesh.positions, idx = mesh.indices;
  const parent = new Map<number, number>();
  const find = (x: number): number => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; while (parent.get(x) !== r) { const n = parent.get(x)!; parent.set(x, r); x = n; } return r; };
  const point = new Map<number, [number, number]>();
  const crossing = (a: number, b: number): number => {
    const key = Math.min(a, b) * V + Math.max(a, b);
    if (!point.has(key)) {
      const ya = p[3 * a + 1]!, yb = p[3 * b + 1]!, t = (h - ya) / (yb - ya);
      point.set(key, [p[3 * a]! + t * (p[3 * b]! - p[3 * a]!), p[3 * a + 2]! + t * (p[3 * b + 2]! - p[3 * a + 2]!)]);
      parent.set(key, key);
    }
    return key;
  };
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
    const up = v.map((i) => p[3 * i + 1]! >= h);
    if (up[0] === up[1] && up[1] === up[2]) continue;
    const keys: number[] = [];
    for (let e = 0; e < 3; e++) if (up[e] !== up[(e + 1) % 3]) keys.push(crossing(v[e]!, v[(e + 1) % 3]!));
    const a = find(keys[0]!), b = find(keys[1]!);
    if (a !== b) parent.set(b, a);
  }
  const boxes = new Map<number, { x0: number; x1: number; z0: number; z1: number }>();
  for (const [key, [x, z]] of point) {
    const root = find(key);
    const b = boxes.get(root);
    if (!b) boxes.set(root, { x0: x, x1: x, z0: z, z1: z });
    else { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); }
  }
  return [...boxes.values()].map((b) => ({ cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, extentX: b.x1 - b.x0, extentZ: b.z1 - b.z0 }))
    .sort((a, b) => a.cx - b.cx || a.cz - b.cz);
}
export interface ThinWidth { readonly heightFraction: number; readonly loops: number; /** Smallest min(extent x, extent z) over the selected loops, 0 when there is none. */ readonly minWidth: number }
/**
 * Minimum cross-section width of selected parts at fixed heights (fractions of the mesh height, from the
 * bottom). A part is a loop of the slice; its width is the smaller of its x and z extents. `select`
 * keeps the loops of interest (for example the loops far from the center line for the torso's arms).
 */
export function thinWidths(mesh: Mesh, fractions: readonly number[], select: (loop: SliceLoop, halfWidth: number) => boolean = () => true): ThinWidth[] {
  let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    y0 = Math.min(y0, mesh.positions[i + 1]!); y1 = Math.max(y1, mesh.positions[i + 1]!);
    x0 = Math.min(x0, mesh.positions[i]!); x1 = Math.max(x1, mesh.positions[i]!);
  }
  const halfWidth = (x1 - x0) / 2;
  return fractions.map((f) => {
    const loops = sliceLoops(mesh, y0 + f * (y1 - y0)).filter((l) => select(l, halfWidth));
    return { heightFraction: f, loops: loops.length, minWidth: loops.length ? Math.min(...loops.map((l) => Math.min(l.extentX, l.extentZ))) : 0 };
  });
}
/** Sample heights (fractions of the height, off the voxel layers) and selectors for the two thin-part tests. */
export const CHAIR_LEG_FRACTIONS = [0.101, 0.201, 0.301] as const; // below the seat (seat bottom at 0.44 of the height)
export const TORSO_ARM_FRACTIONS = [0.351, 0.451, 0.551] as const; // within the arm rods (0.27 to 0.77 of the height)
export const torsoArmSelect = (l: SliceLoop, halfWidth: number): boolean => Math.abs(l.cx) > 0.7 * halfWidth;

// ---------------------------------------------------------------------------------------- cost
export interface Cost { readonly wallMs: number; readonly typedArrayBytes: number; readonly triangles: number }
/** Bytes of the large typed arrays a path holds at its peak, by the formulas in candidates.ts. An accounting, not a process measurement. */
export function meshBytes(mesh: Pick<Mesh, 'positions' | 'indices'>): number { return mesh.positions.byteLength + mesh.indices.byteLength; }
