// Option B stand-in (spike): marching tetrahedra on the padded occupancy samples.
// The full marching cubes table is not reproduced here; marching tetrahedra is the smallest member
// of the marching family that is closed by construction (no ambiguous cases), so it stands in for it.
// Each cube is split into six tetrahedra around its main diagonal, which is conforming across cubes.
import type { Dims, Size } from '../../src/reconstruction/convention';
import { pack, paddedSampler, samplePos, type SpikeMesh } from './common';

const CORNER: Array<[number, number, number]> = [
  [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
];
const TETS = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];

export function marchingTets(occ: Uint8Array, dims: Dims, size: Size): SpikeMesh {
  const { sx, sy, sz, at } = paddedSampler(occ, dims);
  const sid = (a: number, b: number, c: number) => (c * sy + b) * sx + a;
  const verts: number[] = [];
  const edgeVertex = new Map<number, number>();
  const tris: number[] = [];
  const N = sx * sy * sz;

  const vertexOn = (p: [number, number, number], q: [number, number, number]): number => {
    const ip = sid(...p), iq = sid(...q);
    const key = ip < iq ? ip * N + iq : iq * N + ip;
    let v = edgeVertex.get(key);
    if (v === undefined) {
      const pp = samplePos(...p, dims, size), qq = samplePos(...q, dims, size);
      v = verts.length / 3;
      verts.push((pp[0] + qq[0]) / 2, (pp[1] + qq[1]) / 2, (pp[2] + qq[2]) / 2);
      edgeVertex.set(key, v);
    }
    return v;
  };
  const emit = (poly: number[], inside: [number, number, number][], outside: [number, number, number][]) => {
    // Orient by the direction from inside to outside.
    const mid = (pts: [number, number, number][]) => {
      const q = pts.map((p) => samplePos(...p, dims, size));
      return [0, 1, 2].map((d) => q.reduce((s, x) => s + x[d]!, 0) / q.length) as [number, number, number];
    };
    const mi = mid(inside), mo = mid(outside);
    const dir = [mo[0] - mi[0], mo[1] - mi[1], mo[2] - mi[2]];
    const P = (v: number) => [verts[3 * v]!, verts[3 * v + 1]!, verts[3 * v + 2]!];
    const [p0, p1, p2] = [P(poly[0]!), P(poly[1]!), P(poly[2]!)];
    const u = [p1[0]! - p0[0]!, p1[1]! - p0[1]!, p1[2]! - p0[2]!], w = [p2[0]! - p0[0]!, p2[1]! - p0[1]!, p2[2]! - p0[2]!];
    const n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const flip = n[0]! * dir[0]! + n[1]! * dir[1]! + n[2]! * dir[2]! < 0;
    const ordered = flip ? [...poly].reverse() : poly;
    for (let i = 1; i + 1 < ordered.length; i++) tris.push(ordered[0]!, ordered[i]!, ordered[i + 1]!);
  };

  for (let c = 0; c + 1 < sz; c++) for (let b = 0; b + 1 < sy; b++) for (let a = 0; a + 1 < sx; a++) {
    const pts = CORNER.map(([da, db, dc]) => [a + da, b + db, c + dc] as [number, number, number]);
    for (const tet of TETS) {
      const p = tet.map((t) => pts[t]!);
      const inn = p.filter((q) => at(...q));
      const out = p.filter((q) => !at(...q));
      if (inn.length === 0 || out.length === 0) continue;
      if (inn.length === 1) emit(out.map((o) => vertexOn(inn[0]!, o)), inn, out);
      else if (out.length === 1) emit(inn.map((i) => vertexOn(i, out[0]!)), inn, out);
      else emit([vertexOn(inn[0]!, out[0]!), vertexOn(inn[0]!, out[1]!), vertexOn(inn[1]!, out[1]!), vertexOn(inn[1]!, out[0]!)], inn, out);
    }
  }
  return pack(verts, tris);
}
