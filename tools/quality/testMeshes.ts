/** Small closed meshes with known geometry, for the metric tests. Outward, counter-clockwise. */
import type { Mesh } from '../../src/reconstruction/mesh';

export function mesh(positions: number[], indices: number[]): Mesh {
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices), vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
}
export function box(lo: readonly [number, number, number], hi: readonly [number, number, number]): Mesh {
  const p: number[] = [];
  for (const z of [lo[2], hi[2]]) for (const y of [lo[1], hi[1]]) for (const x of [lo[0], hi[0]]) p.push(x, y, z);
  // vertex index = x + 2 y + 4 z
  const quads = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
  const idx: number[] = [];
  for (const [a, b, c, d] of quads) idx.push(a!, b!, c!, a!, c!, d!);
  return mesh(p, idx);
}
/** Geodesic sphere, centered at the origin: an icosahedron subdivided `level` times, vertices pushed to the radius. */
export function icosphere(level: number, radius = 1): Mesh {
  const t = (1 + Math.sqrt(5)) / 2;
  let verts: Array<[number, number, number]> = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  let faces: Array<[number, number, number]> = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const norm = (v: [number, number, number]): [number, number, number] => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
  verts = verts.map(norm);
  for (let s = 0; s < level; s++) {
    const cache = new Map<number, number>();
    const mid = (a: number, b: number) => {
      const key = Math.min(a, b) * 1e6 + Math.max(a, b);
      let m = cache.get(key);
      if (m === undefined) { m = verts.length; verts.push(norm([(verts[a]![0] + verts[b]![0]) / 2, (verts[a]![1] + verts[b]![1]) / 2, (verts[a]![2] + verts[b]![2]) / 2])); cache.set(key, m); }
      return m;
    };
    faces = faces.flatMap(([a, b, c]) => { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]] as Array<[number, number, number]>; });
  }
  return mesh(verts.flatMap((v) => [v[0] * radius, v[1] * radius, v[2] * radius]), faces.flat());
}
/** Torus around the Y axis: ring radius R, tube radius r. */
export function torus(R: number, r: number, segs = 32, rings = 16): Mesh {
  const p: number[] = [], idx: number[] = [];
  for (let i = 0; i < segs; i++) for (let j = 0; j < rings; j++) {
    const a = (2 * Math.PI * i) / segs, b = (2 * Math.PI * j) / rings;
    const rr = R + r * Math.cos(b);
    p.push(rr * Math.cos(a), r * Math.sin(b), rr * Math.sin(a));
  }
  const at = (i: number, j: number) => (i % segs) * rings + (j % rings);
  for (let i = 0; i < segs; i++) for (let j = 0; j < rings; j++) {
    idx.push(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i + 1, j));
  }
  return mesh(p, idx);
}
export function translate(m: Mesh, d: readonly [number, number, number]): Mesh {
  const p = m.positions.slice();
  for (let i = 0; i < p.length; i += 3) { p[i]! += d[0]; p[i + 1]! += d[1]; p[i + 2]! += d[2]; }
  return { ...m, positions: p };
}
export function merge(a: Mesh, b: Mesh): Mesh {
  const p = new Float32Array(a.positions.length + b.positions.length);
  p.set(a.positions); p.set(b.positions, a.positions.length);
  const idx = new Uint32Array(a.indices.length + b.indices.length);
  idx.set(a.indices); for (let i = 0; i < b.indices.length; i++) idx[a.indices.length + i] = b.indices[i]! + a.vertexCount;
  return { positions: p, indices: idx, vertexCount: a.vertexCount + b.vertexCount, triangleCount: a.triangleCount + b.triangleCount };
}
export function flip(m: Mesh): Mesh {
  const idx = m.indices.slice();
  for (let t = 0; t < idx.length; t += 3) { const x = idx[t + 1]!; idx[t + 1] = idx[t + 2]!; idx[t + 2] = x; }
  return { ...m, indices: idx };
}
