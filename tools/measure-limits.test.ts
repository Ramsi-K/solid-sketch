// Records time and memory at the size limits (R7.1, design section 9).
// Writes docs/kiro-workflows/reconstruction-core/task-8/measurements.json.
// Mesh and OBJ numbers here come from synthetic buffers of the worst-case size, because the real
// mesher and OBJ writer do not exist yet. Tasks 9 and 10 repeat the measurement with real code.
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { reconstructHull } from '../src/reconstruction/hull';
import { reconstructSection } from '../src/reconstruction/section';
import { LIMITS, PEAK_BUDGET_BYTES, assertTriangleBudget, countExposedFaces, LimitError } from '../src/reconstruction/limits';
import { validateMask } from '../src/reconstruction/mask';
import { validateViews } from '../src/reconstruction/views';
import { headMasks } from '../src/reconstruction/fixtures';

const MB = 1024 * 1024;
const mem = () => {
  const m = process.memoryUsage();
  return {
    rssMB: +(m.rss / MB).toFixed(1),
    arrayBuffersMB: +(m.arrayBuffers / MB).toFixed(1),
    heapUsedMB: +(m.heapUsed / MB).toFixed(1),
    peakRssMB: +(process.resourceUsage().maxRSS / 1024).toFixed(1),
  };
};
const timed = <T>(fn: () => T): { value: T; ms: number } => {
  const t = performance.now();
  const value = fn();
  return { value, ms: +(performance.now() - t).toFixed(1) };
};
const fullMask = (n: number) => validateMask({ width: n, height: n, data: new Uint8Array(n * n).fill(1) });

it('measure limits', () => {
  const out: Record<string, unknown> = {
    when: new Date().toISOString(),
    machine: { platform: process.platform, node: process.version, cpus: os.cpus().length, totalMemGB: +(os.totalmem() / 1024 ** 3).toFixed(1) },
    limits: { ...LIMITS, peakBudgetMB: PEAK_BUDGET_BYTES / MB },
    baseline: mem(),
  };

  // 1. Full box hull, growing resolution.
  const fullViews = validateViews({ front: fullMask(8), side: { camera: 'left', mask: fullMask(8) } });
  const full: unknown[] = [];
  for (const n of [64, 128, 192, 256]) {
    const dims = { nx: n, ny: n, nz: n };
    const { value: r, ms } = timed(() => reconstructHull(fullViews, { dims }));
    const f = timed(() => countExposedFaces(r.occupancy, dims));
    full.push({ n, voxels: n ** 3, hullMs: ms, occupancyMB: +(r.occupancy.length / MB).toFixed(1), faces: f.value, triangles: 2 * f.value, countFacesMs: f.ms, ...mem() });
  }
  out.fullBox = full;

  // 2. The head: what a real shape costs.
  const hm = headMasks();
  const headViews = validateViews({ front: hm.front, side: { camera: 'left', mask: hm.side } });
  const head: unknown[] = [];
  for (const n of [64, 128, 192, 256]) {
    const dims = { nx: n, ny: n, nz: n };
    const h = timed(() => reconstructHull(headViews, { dims }));
    const f = timed(() => countExposedFaces(h.value.occupancy, dims));
    const s = timed(() => reconstructSection(headViews, { dims, exponent: 2 }));
    const sf = countExposedFaces(s.value.occupancy, dims);
    head.push({
      n, hullMs: h.ms, voxels: h.value.count, strictTriangles: 2 * f.value, strictUnderCap: 2 * f.value <= LIMITS.maxTriangles,
      sectionMs: s.ms, sectionVoxels: s.value.count, sectionTriangles: 2 * sf, sectionUnderCap: 2 * sf <= LIMITS.maxTriangles, ...mem(),
    });
  }
  out.head = head;

  // 3. Checkerboard at the voxel cap: the worst case for triangles. Must be rejected before any mesh buffer.
  {
    const n = 256;
    const dims = { nx: n, ny: n, nz: n };
    const build = timed(() => {
      const occ = new Uint8Array(n ** 3);
      for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) occ[(j * n + k) * n + i] = (i + j + k) % 2 === 0 ? 1 : 0;
      return occ;
    });
    let message = '';
    const check = timed(() => {
      try {
        assertTriangleBudget(build.value, dims);
      } catch (e) {
        if (e instanceof LimitError) message = e.message;
        else throw e;
      }
    });
    out.checkerboard256 = { buildMs: build.ms, rejectMs: check.ms, message, ...mem() };
  }

  // 4. Synthetic worst case at the triangle cap: unwelded upper bound of vertices (3 per triangle),
  //    index buffer, and OBJ text built in chunks and joined once. The vertex upper bound is 3 per triangle
  //    (no sharing at all); a mesh of separate quads would need only 2 per triangle.
  {
    const T = LIMITS.maxTriangles;
    const V = 3 * T; // true worst case: no vertex shared between triangles
    const before = mem();
    const t0 = performance.now();
    const positions = new Float32Array(3 * V);
    const indices = new Uint32Array(3 * T);
    for (let i = 0; i < positions.length; i++) positions[i] = ((i * 2654435761) % 2000) / 1000 - 1;
    for (let i = 0; i < indices.length; i++) indices[i] = i % V;
    const afterBuffers = mem();
    const chunks: string[] = [];
    let chunk: string[] = [];
    const flush = () => { chunks.push(chunk.join('')); chunk = []; };
    for (let v = 0; v < V; v++) {
      chunk.push(`v ${positions[3 * v]!.toFixed(6)} ${positions[3 * v + 1]!.toFixed(6)} ${positions[3 * v + 2]!.toFixed(6)}\n`);
      if (chunk.length === 20000) flush();
    }
    for (let t = 0; t < T; t++) {
      chunk.push(`f ${indices[3 * t]! + 1} ${indices[3 * t + 1]! + 1} ${indices[3 * t + 2]! + 1}\n`);
      if (chunk.length === 20000) flush();
    }
    flush();
    const text = chunks.join('');
    const ms = performance.now() - t0;
    const after = mem();
    out.syntheticAtTriangleCap = {
      note: 'Synthetic buffers of worst-case size. Real mesh and OBJ code is measured again in tasks 9 and 10.',
      triangles: T, verticesUpperBound: V,
      positionsMB: +(positions.byteLength / MB).toFixed(1), indicesMB: +(indices.byteLength / MB).toFixed(1),
      objTextMB: +(text.length / MB).toFixed(1), totalMs: +ms.toFixed(0),
      beforeBuffers: before, afterBuffers, afterObj: after,
      peakIncreaseOverBaselineMB: +(after.peakRssMB - (out.baseline as { peakRssMB: number }).peakRssMB).toFixed(1),
      withinBudget: after.peakRssMB - (out.baseline as { peakRssMB: number }).peakRssMB < PEAK_BUDGET_BYTES / MB,
    };
  }

  out.final = mem();
  mkdirSync('docs/kiro-workflows/reconstruction-core/task-8', { recursive: true });
  writeFileSync('docs/kiro-workflows/reconstruction-core/task-8/measurements.json', JSON.stringify(out, null, 2) + '\n');
}, 300_000);
