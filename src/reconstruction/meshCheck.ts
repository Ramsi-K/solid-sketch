/** Independent mesh checks used by tests and the extraction spike. Pure, no allocation limits. */
import type { Mesh } from './mesh';

export interface EdgeReport {
  readonly directedEdges: number;
  /** Directed edges that appear more than once. */
  readonly duplicateDirected: number;
  /** Directed edges whose reverse does not appear exactly as often (open or inconsistently oriented). */
  readonly unbalanced: number;
  /**
   * Watertight: every directed edge appears exactly as often as its reverse. The surface has no
   * holes and a well-defined volume, but an edge may be shared by four triangles.
   */
  readonly watertight: boolean;
  /** Manifold and closed: every edge is shared by exactly two triangles, once in each direction. */
  readonly manifold: boolean;
}

export function edgeReport(mesh: Pick<Mesh, 'indices' | 'vertexCount'>): EdgeReport {
  const V = Math.max(mesh.vertexCount, 1);
  const seen = new Map<number, number>();
  const idx = mesh.indices;
  for (let t = 0; t < idx.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = idx[t + e]!;
      const b = idx[t + ((e + 1) % 3)]!;
      const key = a * V + b;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }
  let duplicateDirected = 0;
  let unbalanced = 0;
  for (const [key, count] of seen) {
    if (count > 1) duplicateDirected++;
    const a = Math.floor(key / V);
    const b = key % V;
    if ((seen.get(b * V + a) ?? 0) !== count) unbalanced++;
  }
  return {
    directedEdges: seen.size,
    duplicateDirected,
    unbalanced,
    watertight: unbalanced === 0,
    manifold: unbalanced === 0 && duplicateDirected === 0,
  };
}

/**
 * Number of lattice edges where two occupied cells meet only diagonally (the other two cells around
 * the edge are empty). These are the "pinched" edges. Written independently of the mesher.
 */
export function pinchedEdgeCount(
  occupancy: Uint8Array,
  dims: { nx: number; ny: number; nz: number },
): number {
  const { nx, ny, nz } = dims;
  const occ = (i: number, j: number, k: number) =>
    i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && occupancy[(j * nz + k) * nx + i] === 1;
  let n = 0;
  for (let k = 0; k <= nz; k++) {
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        // Edge along x from corner (i, j, k): the four cells around it have x index i, y in {j-1, j}, z in {k-1, k}.
        if (i < nx) {
          const a = occ(i, j - 1, k - 1), b = occ(i, j, k - 1), c = occ(i, j - 1, k), d = occ(i, j, k);
          if ((a && d && !b && !c) || (b && c && !a && !d)) n++;
        }
        // Edge along y: cells have y index j, x in {i-1, i}, z in {k-1, k}.
        if (j < ny) {
          const a = occ(i - 1, j, k - 1), b = occ(i, j, k - 1), c = occ(i - 1, j, k), d = occ(i, j, k);
          if ((a && d && !b && !c) || (b && c && !a && !d)) n++;
        }
        // Edge along z: cells have z index k, x in {i-1, i}, y in {j-1, j}.
        if (k < nz) {
          const a = occ(i - 1, j - 1, k), b = occ(i, j - 1, k), c = occ(i - 1, j, k), d = occ(i, j, k);
          if ((a && d && !b && !c) || (b && c && !a && !d)) n++;
        }
      }
    }
  }
  return n;
}

/** Signed volume (positive when triangles wind counter-clockwise seen from outside). */
export function signedVolume(mesh: Pick<Mesh, 'positions' | 'indices'>): number {
  const p = mesh.positions;
  const idx = mesh.indices;
  let sum = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = 3 * idx[t]!, b = 3 * idx[t + 1]!, c = 3 * idx[t + 2]!;
    const ax = p[a]!, ay = p[a + 1]!, az = p[a + 2]!;
    const bx = p[b]!, by = p[b + 1]!, bz = p[b + 2]!;
    const cx = p[c]!, cy = p[c + 1]!, cz = p[c + 2]!;
    sum += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return sum / 6;
}

export function triangleArea(mesh: Pick<Mesh, 'positions' | 'indices'>, t: number): number {
  const p = mesh.positions;
  const a = 3 * mesh.indices[3 * t]!, b = 3 * mesh.indices[3 * t + 1]!, c = 3 * mesh.indices[3 * t + 2]!;
  const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!;
  const vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  return 0.5 * Math.hypot(cx, cy, cz);
}

export function minTriangleArea(mesh: Pick<Mesh, 'positions' | 'indices'>): number {
  let min = Infinity;
  for (let t = 0; t < mesh.indices.length / 3; t++) min = Math.min(min, triangleArea(mesh, t));
  return min;
}

export function meshBounds(mesh: Pick<Mesh, 'positions'>): { min: [number, number, number]; max: [number, number, number] } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    for (let c = 0; c < 3; c++) {
      min[c] = Math.min(min[c]!, mesh.positions[i + c]!);
      max[c] = Math.max(max[c]!, mesh.positions[i + c]!);
    }
  }
  return { min, max };
}

export function allFiniteAndInRange(mesh: Pick<Mesh, 'positions' | 'indices' | 'vertexCount'>): boolean {
  for (let i = 0; i < mesh.positions.length; i++) if (!Number.isFinite(mesh.positions[i]!)) return false;
  for (let i = 0; i < mesh.indices.length; i++) if (mesh.indices[i]! >= mesh.vertexCount) return false;
  return mesh.positions.length === 3 * mesh.vertexCount;
}
