// Task 10: time and memory of the real OBJ writer (R7.1). Runs in its own process (own config) so the
// process-wide peak RSS belongs to this measurement only. Writes task-10/measurements.json.
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { buildMesh } from '../src/reconstruction/mesh';
import { LIMITS, PEAK_BUDGET_BYTES } from '../src/reconstruction/limits';
import { reconstructHull } from '../src/reconstruction/hull';
import { validateViews } from '../src/reconstruction/views';
import { headMasks } from '../src/reconstruction/fixtures';
import { objParts } from '../src/export/obj';

const MB = 1024 * 1024;
const peak = () => +(process.resourceUsage().maxRSS / 1024).toFixed(1);
const rss = () => +(process.memoryUsage().rss / MB).toFixed(1);

it('measure the OBJ writer', () => {
  const out: Record<string, unknown> = {
    when: new Date().toISOString(),
    machine: { platform: process.platform, node: process.version, totalMemGB: +(os.totalmem() / 1024 ** 3).toFixed(1) },
    triangleCap: LIMITS.maxTriangles,
    budgetMB: PEAK_BUDGET_BYTES / MB,
    baselinePeakMB: peak(),
  };
  const rows: unknown[] = [];
  const measure = (name: string, mesh: ReturnType<typeof buildMesh>) => {
    const before = peak();
    const t0 = performance.now();
    const parts = objParts(mesh, { height: 1, source: name });
    const ms = performance.now() - t0;
    let chars = 0;
    for (const p of parts) chars += p.length;
    rows.push({
      case: name, vertices: mesh.vertexCount, triangles: mesh.triangleCount,
      parts: parts.length, textMB: +(chars / MB).toFixed(1), writeMs: +ms.toFixed(0),
      meshMB: +((mesh.positions.byteLength + mesh.indices.byteLength) / MB).toFixed(1),
      peakBeforeMB: before, peakAfterMB: peak(), rssAfterMB: rss(),
    });
  };
  // Worst real case under the cap: a 58^3 checkerboard (every filled voxel its own cube).
  {
    const n = 58;
    const occ = new Uint8Array(n ** 3);
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) occ[(j * n + k) * n + i] = (i + j + k) % 2 === 0 ? 1 : 0;
    measure('checkerboard 58^3 (worst real case under the cap)', buildMesh(occ, { nx: n, ny: n, nz: n }, { W: 1, H: 1, D: 1 }));
  }
  // A real shape at the largest allowed grid.
  {
    const h = headMasks(2);
    const r = reconstructHull(validateViews({ front: h.front, side: { camera: 'left', mask: h.side } }, { twoViewMode: true }), { dims: { nx: 256, ny: 256, nz: 256 } });
    measure('head v2 256^3', buildMesh(r.occupancy, r.dims, r.size));
  }
  out.rows = rows;
  out.finalPeakMB = peak();
  out.peakIncreaseMB = +((out.finalPeakMB as number) - (out.baselinePeakMB as number)).toFixed(1);
  out.withinBudget = (out.peakIncreaseMB as number) < PEAK_BUDGET_BYTES / MB;
  mkdirSync('docs/kiro-workflows/reconstruction-core/task-10', { recursive: true });
  writeFileSync('docs/kiro-workflows/reconstruction-core/task-10/measurements.json', JSON.stringify(out, null, 2) + '\n');
}, 300_000);
