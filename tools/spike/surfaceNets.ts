// Option C (spike): naive surface nets on the padded occupancy samples.
// One vertex per mixed cell of the sample grid, placed at the mean of the crossing edge midpoints;
// one quad per crossing sample edge, joining the four cells around it.
import type { Dims, Size } from '../../src/reconstruction/convention';
import { pack, paddedSampler, samplePos, type SpikeMesh } from './common';

export function surfaceNets(occ: Uint8Array, dims: Dims, size: Size): SpikeMesh {
  const { sx, sy, sz, at } = paddedSampler(occ, dims);
  const cx = sx - 1, cy = sy - 1, cz = sz - 1; // cells of the sample grid
  const cellIndex = new Int32Array(cx * cy * cz).fill(-1);
  const ci = (a: number, b: number, c: number) => (c * cy + b) * cx + a;
  const verts: number[] = [];
  const corners: Array<[number, number, number]> = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const edges: Array<[number, number]> = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  for (let c = 0; c < cz; c++) for (let b = 0; b < cy; b++) for (let a = 0; a < cx; a++) {
    const s = corners.map(([da, db, dc]) => at(a + da, b + db, c + dc));
    let sum = [0, 0, 0], n = 0;
    for (const [p, q] of edges) {
      if (s[p] === s[q]) continue;
      const pp = samplePos(a + corners[p]![0], b + corners[p]![1], c + corners[p]![2], dims, size);
      const qq = samplePos(a + corners[q]![0], b + corners[q]![1], c + corners[q]![2], dims, size);
      sum = [sum[0]! + (pp[0] + qq[0]) / 2, sum[1]! + (pp[1] + qq[1]) / 2, sum[2]! + (pp[2] + qq[2]) / 2];
      n++;
    }
    if (n === 0) continue;
    cellIndex[ci(a, b, c)] = verts.length / 3;
    verts.push(sum[0]! / n, sum[1]! / n, sum[2]! / n);
  }
  const tris: number[] = [];
  const quad = (q: number[], flip: boolean) => {
    const o = flip ? [q[0]!, q[3]!, q[2]!, q[1]!] : q;
    tris.push(o[0]!, o[1]!, o[2]!, o[0]!, o[2]!, o[3]!);
  };
  for (let c = 0; c < sz; c++) for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) {
    const here = at(a, b, c);
    // x edge: samples (a,b,c) and (a+1,b,c); cells (a, b-1..b, c-1..c)
    if (a + 1 < sx && here !== at(a + 1, b, c) && b >= 1 && c >= 1 && b < cy + 1 && c < cz + 1) {
      quad([ci(a, b - 1, c - 1), ci(a, b, c - 1), ci(a, b, c), ci(a, b - 1, c)].map((i) => cellIndex[i]!), !here);
    }
    // y edge: cells (a-1..a, b, c-1..c); u = z, v = x
    if (b + 1 < sy && here !== at(a, b + 1, c) && a >= 1 && c >= 1) {
      quad([ci(a - 1, b, c - 1), ci(a - 1, b, c), ci(a, b, c), ci(a, b, c - 1)].map((i) => cellIndex[i]!), !here);
    }
    // z edge: cells (a-1..a, b-1..b, c); u = x, v = y
    if (c + 1 < sz && here !== at(a, b, c + 1) && a >= 1 && b >= 1) {
      quad([ci(a - 1, b - 1, c), ci(a, b - 1, c), ci(a, b, c), ci(a - 1, b, c)].map((i) => cellIndex[i]!), !here);
    }
  }
  return pack(verts, tris);
}
