import type { Mesh } from './mesh';
import type { Size } from './convention';
/** Actual extents (max - min per axis) of the mesh vertices, in one pass with no copy. Null for a mesh with no vertices. */
export function meshExtents(mesh: Mesh): Size | null {
  if (mesh.vertexCount === 0) return null;
  const p = mesh.positions;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let o = 0, end = 3 * mesh.vertexCount; o < end; o += 3) {
    const x = p[o]!, y = p[o + 1]!, z = p[o + 2]!;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return { W: x1 - x0, H: y1 - y0, D: z1 - z0 };
}
