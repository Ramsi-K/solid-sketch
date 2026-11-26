// Task 9 spike (R8.7): compare three surface extraction options on the same occupancy.
//   A  culled voxel faces with fan vertices (src/reconstruction/mesh.ts), the production candidate
//   B  marching tetrahedra on the occupancy samples (stand-in for the marching cubes family)
//   C  naive surface nets
// Writes docs/kiro-workflows/reconstruction-core/task-9/spike-results.json.
// Run with `npm run spike:extraction`. Not part of `npm test`.
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildMesh } from '../src/reconstruction/mesh';
import { LIMITS } from '../src/reconstruction/limits';
import { edgeReport, meshBounds, pinchedEdgeCount, signedVolume } from '../src/reconstruction/meshCheck';
import { reconstructHull } from '../src/reconstruction/hull';
import { validateViews } from '../src/reconstruction/views';
import { cubeMasks, headMasks, steppedMasks } from '../src/reconstruction/fixtures';
import type { Dims, Size } from '../src/reconstruction/convention';
import { surfaceNets } from './spike/surfaceNets';
import { marchingTets } from './spike/marchingTets';
import type { SpikeMesh } from './spike/common';

type Method = { id: string; name: string; run: (occ: Uint8Array, dims: Dims, size: Size) => SpikeMesh };
const METHODS: Method[] = [
  { id: 'A', name: 'culled voxel faces + fan vertices', run: (o, d, s) => buildMesh(o, d, s) },
  { id: 'B', name: 'marching tetrahedra (stand-in for marching cubes)', run: marchingTets },
  { id: 'C', name: 'naive surface nets', run: surfaceNets },
];

interface Case { name: string; occ: Uint8Array; dims: Dims; size: Size; repeats: number }

function fromViews(name: string, front: any, side: any, top: any, n: number): Case {
  const views = validateViews({ front, side: { camera: 'left', mask: side }, ...(top ? { top } : {}) }, { twoViewMode: true });
  const dims = { nx: n, ny: n, nz: n };
  const r = reconstructHull(views, { dims });
  return { name, occ: r.occupancy, dims, size: r.size, repeats: n >= 96 ? 3 : 5 };
}
function fromCells(name: string, n: number, cells: Array<[number, number, number]>): Case {
  const occ = new Uint8Array(n ** 3);
  for (const [i, j, k] of cells) occ[(j * n + k) * n + i] = 1;
  return { name, occ, dims: { nx: n, ny: n, nz: n }, size: { W: n, H: n, D: n }, repeats: 5 };
}
function noise(n: number, density: number, seed: number): Case {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const occ = new Uint8Array(n ** 3);
  for (let i = 0; i < occ.length; i++) occ[i] = rnd() < density ? 1 : 0;
  return { name: `noise ${n}^3 density ${density}`, occ, dims: { nx: n, ny: n, nz: n }, size: { W: n, H: n, D: n }, repeats: 5 };
}
const hash = (m: SpikeMesh) => {
  let h = 0x811c9dc5;
  for (const buf of [new Uint8Array(m.positions.buffer, m.positions.byteOffset, m.positions.byteLength), new Uint8Array(m.indices.buffer, m.indices.byteOffset, m.indices.byteLength)]) {
    for (let i = 0; i < buf.length; i++) { h ^= buf[i]!; h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h.toString(16);
};
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

it('extraction spike', () => {
  const cube = cubeMasks();
  const step = steppedMasks();
  const head = headMasks(2);
  const cases: Case[] = [
    fromViews('cube 8^3', cube.front, cube.side, cube.top, 8),
    fromViews('stepped 8^3, three views', step.front, step.side, step.top, 8),
    fromViews('head v2 64^3', head.front, head.side, undefined, 64),
    fromViews('head v2 96^3', head.front, head.side, undefined, 96),
    fromViews('head v2 128^3', head.front, head.side, undefined, 128),
    fromCells('edge-touch pair 3^3', 3, [[0, 0, 0], [1, 1, 0]]),
    fromCells('corner-touch pair 3^3', 3, [[0, 0, 0], [1, 1, 1]]),
    fromCells('self-touch ring 3^3', 3, [[0, 1, 1], [0, 2, 1], [1, 2, 1], [2, 2, 1], [0, 1, 2], [1, 1, 2], [2, 1, 2], [2, 2, 2]]),
    noise(20, 0.45, 4242),
  ];
  const results: unknown[] = [];
  for (const c of cases) {
    const count = c.occ.reduce((a, b) => a + b, 0);
    const voxelVolume = (c.size.W / c.dims.nx) * (c.size.H / c.dims.ny) * (c.size.D / c.dims.nz);
    const expectedVolume = count * voxelVolume;
    const row: Record<string, unknown> = {
      case: c.name, voxels: count, pinchedEdges: pinchedEdgeCount(c.occ, c.dims), methods: {} as Record<string, unknown>,
    };
    for (const m of METHODS) {
      const times: number[] = [];
      let last: SpikeMesh | null = null;
      let error: string | null = null;
      const before = process.memoryUsage().arrayBuffers;
      try {
        for (let r = 0; r < c.repeats; r++) {
          const t = performance.now();
          last = m.run(c.occ, c.dims, c.size);
          times.push(performance.now() - t);
        }
      } catch (e) {
        error = (e as Error).message;
      }
      if (!last) { (row.methods as Record<string, unknown>)[m.id] = { error }; continue; }
      const second = m.run(c.occ, c.dims, c.size);
      const rep = edgeReport(last);
      const b = meshBounds(last);
      (row.methods as Record<string, unknown>)[m.id] = {
        vertices: last.vertexCount,
        triangles: last.triangleCount,
        underTriangleCap: last.triangleCount <= LIMITS.maxTriangles,
        watertight: rep.watertight,
        manifold: rep.manifold,
        duplicateDirectedEdges: rep.duplicateDirected,
        volumeRatio: expectedVolume > 0 ? +(signedVolume(last) / expectedVolume).toFixed(4) : null,
        boundsMin: b.min.map((x) => +x.toFixed(3)),
        boundsMax: b.max.map((x) => +x.toFixed(3)),
        medianMs: +median(times).toFixed(1),
        meshMB: +((last.positions.byteLength + last.indices.byteLength) / 1048576).toFixed(2),
        arrayBufferDeltaMB: +((process.memoryUsage().arrayBuffers - before) / 1048576).toFixed(1),
        deterministic: hash(last) === hash(second),
      };
    }
    results.push(row);
  }
  mkdirSync('docs/kiro-workflows/reconstruction-core/task-9', { recursive: true });
  writeFileSync(
    'docs/kiro-workflows/reconstruction-core/task-9/spike-results.json',
    JSON.stringify({ when: new Date().toISOString(), node: process.version, triangleCap: LIMITS.maxTriangles, methods: METHODS.map((m) => ({ id: m.id, name: m.name })), results }, null, 2) + '\n',
  );
}, 600_000);
