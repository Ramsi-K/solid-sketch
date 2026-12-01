/**
 * Marching cubes on a padded signed field (spec 6, S1). Same field and layout as `extractSurfaceNets` in distance.ts:
 * (nx + 2, ny + 2, nz + 2) samples, index (c * sy + b) * sx + a, negative inside, outermost layer outside.
 * Pure TypeScript, no dependency, not wired into the app.
 *
 * One vertex per sign-changing lattice edge, at the linear zero crossing (plus the loop centers described below). The case table (256 cube sign patterns) is
 * built once from a face rule, in this file, so a reader can check the rule instead of a pasted table:
 *   - On each cube face the crossing edges are joined in pairs. A face with two crossings gets one segment.
 *     A checkerboard face (two diagonal corners inside, four crossings) keeps the two inside corners separate.
 *   - The segments of a cube chain into closed loops. A loop of three edges is one triangle. A longer loop gets one extra
 *     vertex at the mean of its edge points and is fanned around it, so no triangle edge runs across a cube face
 *     (a diagonal across a shared checkerboard face could otherwise be used by both cubes and by four triangles).
 * The rule depends only on the four corner signs of a face, so two cubes that share a face produce the same segments with
 * opposite direction. The output is closed and manifold for any field, including noise with checkerboard faces,
 * where naive surface nets can use one edge for two quads. Deterministic.
 */
import type { Dims, Size } from './convention';
import { LIMITS, assertTriangleCount, type Limits } from './limits';
import type { Mesh } from './mesh';

/** Cube corner n has offsets (n & 1, (n >> 1) & 1, n >> 2). */
const CORNER = (n: number): readonly [number, number, number] => [n & 1, (n >> 1) & 1, n >> 2];
/** The 12 cube edges as corner pairs, same order as distance.ts. */
const EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
];
const EDGE_OF = (p: number, q: number): number =>
  EDGES.findIndex(([a, b]) => (a === p && b === q) || (a === q && b === p));

/** Each face as its four corners in counter-clockwise order seen from outside the cube. */
const FACES: readonly (readonly [number, number, number, number])[] = (() => {
  const faces: [number, number, number, number][] = [];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3; // u x v points along +axis
    for (let side = 0; side < 2; side++) {
      const at = (du: number, dv: number): number => {
        const o = [0, 0, 0];
        o[axis] = side; o[u] = du; o[v] = dv;
        return o[0]! + 2 * o[1]! + 4 * o[2]!;
      };
      const cycle: [number, number, number, number] = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
      faces.push(side === 1 ? cycle : [cycle[0], cycle[3], cycle[2], cycle[1]]);
    }
  }
  return faces;
})();

export interface CubeCase {
  /** Triangles as triples of vertex ids: 0..11 is a cube edge, 12 + k is the center of loop k. */
  readonly triangles: Int8Array;
  /** The cube edges of each loop that has a center vertex (loops of more than three edges). Loop k is centered at 12 + k. */
  readonly centers: readonly Int8Array[];
}
/** The 256 cases, indexed by the inside corners as a bit mask. Built on first use. */
let table: readonly CubeCase[] | null = null;
export function marchingCubesTable(): readonly CubeCase[] {
  if (table) return table;
  const out: CubeCase[] = [];
  for (let mask = 0; mask < 256; mask++) {
    const inside = (n: number) => ((mask >> n) & 1) === 1;
    // directed segments: from edge `entry` (outside to inside along the face cycle) to edge `exit`
    const next = new Map<number, number>();
    const link = (from: number, to: number) => {
      if (next.has(from)) throw new Error(`marching cubes table: edge ${from} starts two segments (case ${mask})`);
      next.set(from, to);
    };
    for (const f of FACES) {
      const edge = (i: number) => EDGE_OF(f[i]!, f[(i + 1) % 4]!);
      const crossing = (i: number) => inside(f[i]!) !== inside(f[(i + 1) % 4]!);
      const count = [0, 1, 2, 3].filter(crossing).length;
      if (count === 0) continue;
      if (count === 4) {
        // checkerboard: cut off each inside corner i, from the edge before it to the edge after it
        for (let i = 0; i < 4; i++) if (inside(f[i]!)) link(edge((i + 3) % 4), edge(i));
      } else {
        let entry = -1, exit = -1;
        for (let i = 0; i < 4; i++) {
          if (!crossing(i)) continue;
          if (inside(f[(i + 1) % 4]!)) entry = edge(i); else exit = edge(i);
        }
        link(entry, exit);
      }
    }
    const tris: number[] = [];
    const centers: Int8Array[] = [];
    const used = new Set<number>();
    for (const start of [...next.keys()].sort((a, b) => a - b)) {
      if (used.has(start)) continue;
      const loop: number[] = [];
      let e = start;
      while (!used.has(e)) {
        used.add(e); loop.push(e);
        const n = next.get(e);
        if (n === undefined) throw new Error(`marching cubes table: open loop (case ${mask})`);
        e = n;
      }
      if (e !== start) throw new Error(`marching cubes table: loop does not close (case ${mask})`);
      if (loop.length === 3) { tris.push(loop[0]!, loop[1]!, loop[2]!); continue; }
      const id = 12 + centers.length;
      centers.push(Int8Array.from(loop));
      for (let i = 0; i < loop.length; i++) tris.push(id, loop[i]!, loop[(i + 1) % loop.length]!);
    }
    out.push({ triangles: Int8Array.from(tris), centers });
  }
  table = out;
  return out;
}

/** Keeps a vertex off a lattice sample when a field value is exactly 0 (two vertices would coincide). */
const T_MIN = 1e-3;

/**
 * Extract the zero surface of `field` (negative inside). Same contract as extractSurfaceNets: padded layout, outermost layer outside,
 * triangle limit checked before the mesh arrays are allocated. Outward-facing triangles (positive signed volume).
 */
export function extractMarchingCubes(field: Float32Array, dims: Dims, size: Size, limits: Limits = LIMITS): Mesh {
  const { nx, ny, nz } = dims;
  const sx = nx + 2, sy = ny + 2, sz = nz + 2;
  if (field.length !== sx * sy * sz) throw new Error(`field length ${field.length} does not match (${sx}, ${sy}, ${sz})`);
  const tab = marchingCubesTable();
  const slab = sx * sy * sz;
  const sample = (a: number, b: number, c: number) => (c * sy + b) * sx + a;
  const px = (a: number) => -size.W / 2 + (a - 1 + 0.5) * (size.W / nx);
  const py = (b: number) => -size.H / 2 + (b - 1 + 0.5) * (size.H / ny);
  const pz = (c: number) => -size.D / 2 + (c - 1 + 0.5) * (size.D / nz);
  // Pass 1: triangles from the case table, vertices from sign-changing lattice edges. No mesh buffer exists yet.
  let triangles = 0, centerCount = 0;
  const cases = new Uint8Array((sx - 1) * (sy - 1) * (sz - 1));
  let ci = 0;
  for (let c = 0; c + 1 < sz; c++) for (let b = 0; b + 1 < sy; b++) for (let a = 0; a + 1 < sx; a++, ci++) {
    let mask = 0;
    for (let n = 0; n < 8; n++) {
      const o = CORNER(n);
      if (field[sample(a + o[0], b + o[1], c + o[2])]! < 0) mask |= 1 << n;
    }
    cases[ci] = mask;
    triangles += tab[mask]!.triangles.length / 3;
    centerCount += tab[mask]!.centers.length;
  }
  assertTriangleCount(triangles, limits); // before any mesh buffer
  const edgeVertex = new Int32Array(3 * slab).fill(-1); // [axis * slab + sample of the lower end]
  let vertexCount = 0;
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
    const here = field[sample(a, b, c)]! < 0;
    if (a + 1 < sx && here !== (field[sample(a + 1, b, c)]! < 0)) edgeVertex[sample(a, b, c)] = vertexCount++;
    if (b + 1 < sy && here !== (field[sample(a, b + 1, c)]! < 0)) edgeVertex[slab + sample(a, b, c)] = vertexCount++;
    if (c + 1 < sz && here !== (field[sample(a, b, c + 1)]! < 0)) edgeVertex[2 * slab + sample(a, b, c)] = vertexCount++;
  }
  const edgeVertexCount = vertexCount;
  vertexCount += centerCount;
  const positions = new Float32Array(3 * vertexCount);
  const indices = new Uint32Array(3 * triangles);
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
    for (let axis = 0; axis < 3; axis++) {
      const v = edgeVertex[axis * slab + sample(a, b, c)]!;
      if (v < 0) continue;
      const a2 = a + (axis === 0 ? 1 : 0), b2 = b + (axis === 1 ? 1 : 0), c2 = c + (axis === 2 ? 1 : 0);
      const vp = field[sample(a, b, c)]!, vq = field[sample(a2, b2, c2)]!;
      const t = Math.min(1 - T_MIN, Math.max(T_MIN, vp / (vp - vq))); // opposite sides of zero, so vp - vq != 0
      positions[3 * v] = px(a) + t * (px(a2) - px(a));
      positions[3 * v + 1] = py(b) + t * (py(b2) - py(b));
      positions[3 * v + 2] = pz(c) + t * (pz(c2) - pz(c));
    }
  }
  // Pass 2: triangles. Cube edge e joins corners p < q; its vertex is stored at the lower end along the axis they differ in.
  const edgeSlot = EDGES.map(([p, q]) => {
    const op = CORNER(p), oq = CORNER(q);
    const axis = op[0] !== oq[0] ? 0 : op[1] !== oq[1] ? 1 : 2;
    return { axis, da: op[0], db: op[1], dc: op[2] };
  });
  let t = 0, nextCenter = edgeVertexCount;
  const ids = new Int32Array(16);
  ci = 0;
  for (let c = 0; c + 1 < sz; c++) for (let b = 0; b + 1 < sy; b++) for (let a = 0; a + 1 < sx; a++, ci++) {
    const cube = tab[cases[ci]!]!;
    if (cube.triangles.length === 0) continue;
    for (let e = 0; e < 12; e++) {
      const s = edgeSlot[e]!;
      ids[e] = edgeVertex[s.axis * slab + sample(a + s.da, b + s.db, c + s.dc)]!;
    }
    for (let k = 0; k < cube.centers.length; k++) {
      const loop = cube.centers[k]!;
      let mx = 0, my = 0, mz = 0;
      for (const e of loop) { mx += positions[3 * ids[e]!]!; my += positions[3 * ids[e]! + 1]!; mz += positions[3 * ids[e]! + 2]!; }
      positions[3 * nextCenter] = mx / loop.length; positions[3 * nextCenter + 1] = my / loop.length; positions[3 * nextCenter + 2] = mz / loop.length;
      ids[12 + k] = nextCenter++;
    }
    const tris = cube.triangles;
    for (let i = 0; i < tris.length; i += 3) {
      indices[3 * t] = ids[tris[i]!]!; indices[3 * t + 1] = ids[tris[i + 1]!]!; indices[3 * t + 2] = ids[tris[i + 2]!]!;
      t++;
    }
  }
  if (nextCenter !== vertexCount) throw new Error(`mesh bookkeeping mismatch: vertices ${nextCenter}/${vertexCount}`);
  if (t !== triangles) throw new Error(`mesh bookkeeping mismatch: triangles ${t}/${triangles}`);
  return { positions, indices, vertexCount, triangleCount: triangles };
}
