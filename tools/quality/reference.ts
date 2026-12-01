/**
 * Reference surfaces for the quality harness (spec 6, R3.2). Reads the Blender models under docs/fixtures,
 * checks them, aligns them with a reconstruction's model frame, and compares them with the 256-column truth
 * intervals. Evaluation data only: nothing here is used by the reconstruction (R1.5).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Mesh } from '../../src/reconstruction/mesh';
import type { Frame, Size } from '../../src/reconstruction/convention';
import type { BlenderShapeData, BlenderTruthData } from '../../src/reconstruction/blenderData';

export const REPO_ROOT = resolve(import.meta.dirname, '..', '..');

export interface ObjPart { readonly name: string; readonly mesh: Mesh }
/** Parse an OBJ (v and f lines, any number of "o" parts) into one triangle mesh per part. Polygons are fan-triangulated; the parts keep the file's coordinates. */
export function parseObj(text: string): ObjPart[] {
  const all: number[] = [];
  const parts: Array<{ name: string; faces: number[] }> = [];
  let current: { name: string; faces: number[] } | null = null;
  for (const line of text.split('\n')) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'v') all.push(Number(t[1]), Number(t[2]), Number(t[3]));
    else if (t[0] === 'o') { current = { name: t[1] ?? 'part', faces: [] }; parts.push(current); }
    else if (t[0] === 'f') {
      if (!current) { current = { name: 'part', faces: [] }; parts.push(current); }
      const ids = t.slice(1).map((s) => Number(s.split('/')[0]) - 1);
      for (let k = 1; k + 1 < ids.length; k++) current.faces.push(ids[0]!, ids[k]!, ids[k + 1]!);
    }
  }
  return parts.map(({ name, faces }) => {
    const used = [...new Set(faces)].sort((a, b) => a - b);
    const local = new Map(used.map((g, l) => [g, l]));
    const positions = new Float32Array(3 * used.length);
    used.forEach((g, l) => { positions[3 * l] = all[3 * g]!; positions[3 * l + 1] = all[3 * g + 1]!; positions[3 * l + 2] = all[3 * g + 2]!; });
    const indices = Uint32Array.from(faces, (g) => local.get(g)!);
    return { name, mesh: { positions, indices, vertexCount: used.length, triangleCount: indices.length / 3 } };
  });
}
export function readObj(relative: string): ObjPart[] { return parseObj(readFileSync(resolve(REPO_ROOT, relative), 'utf8')); }

/** The reference file for a shape: the exact union where one was prepared, else the original (a single closed part). */
export function referenceFile(name: string, unionExists: (path: string) => boolean): string {
  const union = `docs/fixtures/blender-${name}-model-union.obj`;
  return unionExists(resolve(REPO_ROOT, union)) ? union : `docs/fixtures/blender-${name}-model.obj`;
}

/** Closed (every edge in exactly two triangles, once each way) and positive signed volume, for one mesh. Edges are matched by vertex position after welding at 1e-6. */
export function closednessOfPositions(mesh: Mesh): { weldedVertices: number; collapsedTriangles: number; openEdges: number; nonManifoldEdges: number; signedVolume: number; components: number } {
  const key = (i: number) => [0, 1, 2].map((a) => Math.round(mesh.positions[3 * i + a]! * 1e6)).join(',');
  const ids = new Map<string, number>();
  const weld = new Int32Array(mesh.vertexCount);
  for (let i = 0; i < mesh.vertexCount; i++) { const k = key(i); if (!ids.has(k)) ids.set(k, ids.size); weld[i] = ids.get(k)!; }
  const directed = new Map<string, number>();
  let collapsed = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const w = [0, 1, 2].map((e) => weld[mesh.indices[t + e]!]!);
    if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) { collapsed++; continue; } // closer than the 1e-6 weld distance: no area
    for (let e = 0; e < 3; e++) {
      const k = `${w[e]}>${w[(e + 1) % 3]}`;
      directed.set(k, (directed.get(k) ?? 0) + 1);
    }
  }
  let open = 0, nonManifold = 0;
  for (const [k, n] of directed) {
    const [a, b] = k.split('>');
    if (n > 1) nonManifold++;
    if ((directed.get(`${b}>${a}`) ?? 0) !== n) open++;
  }
  const parent = Array.from({ length: ids.size }, (_, i) => i);
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]!]!; x = parent[x]!; } return x; };
  for (let t = 0; t < mesh.indices.length; t += 3) for (let e = 1; e < 3; e++) {
    const a = find(weld[mesh.indices[t]!]!), b = find(weld[mesh.indices[t + e]!]!);
    if (a !== b) parent[b] = a;
  }
  let vol = 0;
  const p = mesh.positions;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = 3 * mesh.indices[t]!, b = 3 * mesh.indices[t + 1]!, c = 3 * mesh.indices[t + 2]!;
    vol += (p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) - p[a + 1]! * (p[b]! * p[c + 2]! - p[b + 2]! * p[c]!) + p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!)) / 6;
  }
  return { weldedVertices: ids.size, collapsedTriangles: collapsed, openEdges: open, nonManifoldEdges: nonManifold, signedVolume: vol, components: new Set(Array.from({ length: ids.size }, (_, i) => find(i))).size };
}

/** Where a reconstruction's model frame sits in Blender coordinates: the truth window and the tight frames of the front and side masks. */
export interface Alignment {
  readonly x0: number; readonly xw: number; readonly zBottom: number; readonly zh: number; readonly y0: number; readonly yw: number;
  readonly size: Size;
}
export function alignment(window: BlenderShapeData['window'], imageSize: number, front: Frame, side: Frame, size: Size): Alignment {
  const px = (2 * window.half) / imageSize;
  return {
    x0: window.cx - window.half + front.x * px, xw: front.w * px,
    zBottom: window.zCenter + window.half - (front.y + front.h) * px, zh: front.h * px,
    y0: window.cy - window.half + side.x * px, yw: side.w * px,
    size,
  };
}
/**
 * Blender (Z-up, front toward -Y) to the model frame (Y-up, centered, front toward +Z):
 * model (x, y, z) = (x_b, z_b, -y_b) shifted and scaled so the reconstruction box [-W/2, W/2] x [-H/2, H/2] x [-D/2, D/2]
 * matches the front and side frames. A rotation and a positive scale, so the winding is kept.
 */
export function referenceToModel(ref: Mesh, a: Alignment): Mesh {
  const { W, H, D } = a.size;
  const positions = new Float32Array(ref.positions.length);
  for (let i = 0; i < ref.positions.length; i += 3) {
    const xb = ref.positions[i]!, yb = ref.positions[i + 1]!, zb = ref.positions[i + 2]!;
    positions[i] = (xb - a.x0) * (W / a.xw) - W / 2;
    positions[i + 1] = (zb - a.zBottom) * (H / a.zh) - H / 2;
    positions[i + 2] = D / 2 - (yb - a.y0) * (D / a.yw);
  }
  return { ...ref, positions };
}

// ---------------------------------------------------------------------------------------- truth intervals
export type Intervals = ReadonlyArray<readonly [number, number]>;
/**
 * Inside intervals along Blender y of a closed triangle mesh at a regular grid of (x, z) positions: columns
 * x0 + (c + 0.5) dx for c < nx, rows zTop - (r + 0.5) dz for r < nz. Hits are paired by the sign of the face normal,
 * so overlapping parts and touching faces need no special case. Touching intervals are merged, as in the truth.
 */
export function castGrid(mesh: Mesh, x0: number, dx: number, nx: number, zTop: number, dz: number, nz: number): Intervals[][] {
  const cells: number[][] = new Array(nx * nz);
  const p = mesh.positions;
  for (let t = 0; t < mesh.triangleCount; t++) {
    const xs: number[] = [], zs: number[] = [];
    for (let k = 0; k < 3; k++) { const i = 3 * mesh.indices[3 * t + k]!; xs.push(p[i]!); zs.push(p[i + 2]!); }
    const c0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / dx - 0.5)), c1 = Math.min(nx - 1, Math.ceil((Math.max(...xs) - x0) / dx - 0.5));
    const r0 = Math.max(0, Math.floor((zTop - Math.max(...zs)) / dz - 0.5)), r1 = Math.min(nz - 1, Math.ceil((zTop - Math.min(...zs)) / dz - 0.5));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) (cells[r * nx + c] ??= []).push(t);
  }
  const rows: Intervals[][] = [];
  for (let r = 0; r < nz; r++) {
    const row: Intervals[] = [];
    for (let c = 0; c < nx; c++) {
      const x = x0 + (c + 0.5) * dx, z = zTop - (r + 0.5) * dz;
      const hits: Array<[number, number]> = [];
      for (const t of cells[r * nx + c] ?? []) {
        const a = 3 * mesh.indices[3 * t]!, b = 3 * mesh.indices[3 * t + 1]!, d = 3 * mesh.indices[3 * t + 2]!;
        // Project onto the x-z plane. The point is inside when it is on the same side of all three edges (top-left tie rule).
        const ax = p[a]!, az = p[a + 2]!, bx = p[b]!, bz = p[b + 2]!, dx = p[d]!, dz = p[d + 2]!;
        const area = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
        if (area === 0) continue;
        const edge = (ux: number, uz: number, vx: number, vz: number) => {
          const e = ((vx - ux) * (z - uz) - (vz - uz) * (x - ux)) * Math.sign(area);
          return e > 0 || (e === 0 && (vz > uz || (vz === uz && vx < ux)));
        };
        if (!(edge(ax, az, bx, bz) && edge(bx, bz, dx, dz) && edge(dx, dz, ax, az))) continue;
        const w1 = ((x - ax) * (dz - az) - (z - az) * (dx - ax)) / area, w2 = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / area;
        const y = p[a + 1]! + w1 * (p[b + 1]! - p[a + 1]!) + w2 * (p[d + 1]! - p[a + 1]!);
        // Face normal y component (cross product) in Blender coordinates; ray goes along +y.
        const nyc = (bz - az) * (p[d]! - p[a]!) - (dz - az) * (p[b]! - p[a]!);
        hits.push([y, nyc]);
      }
      hits.sort((u, v) => u[0] - v[0]);
      const out: Array<[number, number]> = [];
      let depth = 0, begin = 0;
      for (const [y, ny] of hits) {
        // Entering the solid moving along +y happens at a face whose outward normal points toward -y.
        const entering = ny < 0;
        if (entering) { if (depth === 0) begin = y; depth++; }
        else if (depth > 0) { depth--; if (depth === 0) out.push([begin, y]); }
      }
      // Touching solids (a hit that closes at the height another opens) are one interval, as in the truth.
      const merged: Array<[number, number]> = [];
      for (const iv of out) { const last = merged[merged.length - 1]; if (last && iv[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], iv[1]); else merged.push([iv[0], iv[1]]); }
      row.push(merged);
    }
    rows.push(row);
  }
  return rows;
}
/** The truth raster's columns (see castGrid). */
export function castColumns(mesh: Mesh, truth: BlenderTruthData): Intervals[][] {
  const n = truth.groundTruth.columns, px = (2 * truth.window.half) / n;
  return castGrid(mesh, truth.window.cx - truth.window.half, px, n, truth.window.zCenter + truth.window.half, px, n);
}
export interface TruthAgreement {
  readonly columns: number;
  /** Total inside length of the reference casts and of the truth, and of their intersection, summed over the columns (Blender units times column count). */
  readonly referenceLength: number; readonly truthLength: number; readonly commonLength: number;
  /** Intersection over union of the two interval sets, summed over all columns. */
  readonly iou: number;
  readonly columnsWithDifferentIntervalCount: number;
  readonly columnsWithEndpointDifferenceOver1e4: number;
  readonly maxEndpointDifference: number;
}
export function truthAgreement(cast: Intervals[][], truth: BlenderTruthData): TruthAgreement {
  const rows = truth.groundTruth.rows;
  let ref = 0, tru = 0, common = 0, countDiff = 0, endDiff = 0, maxEnd = 0, columns = 0;
  for (let r = 0; r < cast.length; r++) for (let c = 0; c < cast[r]!.length; c++) {
    columns++;
    const a = cast[r]![c]!, b = rows[r]![c]!;
    for (const [s, e] of a) ref += e - s;
    for (const [s, e] of b) tru += e - s;
    for (const [s, e] of a) for (const [s2, e2] of b) common += Math.max(0, Math.min(e, e2) - Math.max(s, s2));
    if (a.length !== b.length) { countDiff++; continue; }
    let worst = 0;
    for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i]![0] - b[i]![0]), Math.abs(a[i]![1] - b[i]![1]));
    maxEnd = Math.max(maxEnd, worst);
    if (worst > 1e-4) endDiff++;
  }
  return {
    columns, referenceLength: ref, truthLength: tru, commonLength: common, iou: ref + tru - common === 0 ? 1 : common / (ref + tru - common),
    columnsWithDifferentIntervalCount: countDiff, columnsWithEndpointDifferenceOver1e4: endDiff, maxEndpointDifference: maxEnd,
  };
}
/** Truth volume in Blender units cubed: summed interval lengths times the column cross-section. */
export function truthVolume(truth: BlenderTruthData): number {
  const n = truth.groundTruth.columns, px = (2 * truth.window.half) / n;
  let len = 0;
  for (const row of truth.groundTruth.rows) for (const col of row) for (const [a, b] of col) len += b - a;
  return len * px * px;
}
/**
 * Occupancy of a cubic grid of the model frame from the reference surface itself (no raster limit): a voxel is inside when
 * its center lies in an inside interval of the exact casts. Index (j * n + k) * n + i, as the candidates' occupancy.
 * `reference` is the surface in Blender coordinates.
 */
export function exactOccupancy(reference: Mesh, a: Alignment, n: number): Uint8Array {
  const zTop = a.zBottom + a.zh;
  const cols = castGrid(reference, a.x0, a.xw / n, n, zTop, a.zh / n, n);
  const out = new Uint8Array(n ** 3);
  for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) {
    const j = n - 1 - r;
    const iv = cols[r]![i]!;
    if (iv.length === 0) continue;
    for (let k = 0; k < n; k++) {
      const y = a.y0 + (n - 1 - k + 0.5) * (a.yw / n);
      for (const [s, e] of iv) if (y > s && y < e) { out[(j * n + k) * n + i] = 1; break; }
    }
  }
  return out;
}
