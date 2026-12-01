// Shape-options task 10: the smooth (distance) surface against the six Blender shapes' true shapes.
// Samples the true shape at the voxel centers and compares with the voxels the smooth field marks inside
// and with the strict hull. Writes docs/kiro-workflows/shape-options/task-10/smooth-fixtures.json.
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, blenderInside, blenderMasks, type BlenderShapeName } from '../src/reconstruction/blenderFixtures';
import { reconstructHull, voxelIndex } from '../src/reconstruction/hull';
import { reconstructSmooth } from '../src/reconstruction/distance';
import { edgeReport, signedVolume } from '../src/reconstruction/meshCheck';
import { validateViews } from '../src/reconstruction/views';
import { tightFrame, type Mask } from '../src/reconstruction/mask';
import type { Dims } from '../src/reconstruction/convention';

function against(name: BlenderShapeName, inside: (i: number, j: number, k: number) => boolean, dims: Dims, front: Mask, side: Mask) {
  const { cx, zCenter, half, cy } = BLENDER_SHAPES[name].window;
  const ff = tightFrame(front), sf = tightFrame(side);
  const px = (2 * half) / front.width;
  const x0 = cx - half + ff.x * px, xw = ff.w * px;
  const zTop = zCenter + half - ff.y * px, zh = ff.h * px;
  const y0 = cy - half + sf.x * px, yw = sf.w * px;
  let both = 0, onlyRecon = 0, onlyTruth = 0;
  for (let j = 0; j < dims.ny; j++) {
    const z = zTop - (dims.ny - 1 - j + 0.5) * (zh / dims.ny);
    for (let k = 0; k < dims.nz; k++) {
      const y = y0 + (dims.nz - 1 - k + 0.5) * (yw / dims.nz);
      for (let i = 0; i < dims.nx; i++) {
        const truth = blenderInside(name, x0 + (i + 0.5) * (xw / dims.nx), y, z);
        const recon = inside(i, j, k);
        if (truth && recon) both++; else if (recon) onlyRecon++; else if (truth) onlyTruth++;
      }
    }
  }
  const t = both + onlyTruth;
  return { iou: +(both / (both + onlyRecon + onlyTruth)).toFixed(4), extraPct: +((100 * onlyRecon) / t).toFixed(1), missingPct: +((100 * onlyTruth) / t).toFixed(1) };
}

it('smooth surface against the true shapes', () => {
  const rows: Record<string, unknown>[] = [];
  for (const name of BLENDER_SHAPE_NAMES) {
    for (const imagePx of [1024, 128]) {
      const { front, side, top } = blenderMasks(name, imagePx);
      const views = validateViews({ front, side: { camera: 'left', mask: side }, top });
      for (const n of [64, 128]) {
        const dims = { nx: n, ny: n, nz: n };
        const hull = reconstructHull(views, { dims });
        const smooth = reconstructSmooth(views, { dims });
        const sx = n + 2, sy = n + 2;
        const report = edgeReport(smooth.mesh);
        rows.push({
          shape: name, imagePx, grid: n,
          hull: against(name, (i, j, k) => hull.occupancy[voxelIndex(i, j, k, dims)] === 1, dims, front, side),
          smooth: against(name, (i, j, k) => smooth.field[((k + 1) * sy + (j + 1)) * sx + (i + 1)]! < 0, dims, front, side),
          smoothTriangles: smooth.mesh.triangleCount, closed: report.manifold, volume: +signedVolume(smooth.mesh).toFixed(5),
        });
      }
    }
  }
  const dir = 'docs/kiro-workflows/shape-options/task-10';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/smooth-fixtures.json`, JSON.stringify({ when: new Date().toISOString(), rows }, null, 2) + '\n');
}, 900_000);
