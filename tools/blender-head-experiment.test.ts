// Checkpoint C experiment: the Blender-made head at several image sizes and grid sizes.
// Run with `npm run experiment:blender-head`. Writes docs/kiro-workflows/reconstruction-core/checkpoint-c/.
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { blenderHeadInside, blenderHeadMasks, BLENDER_HEAD } from '../src/reconstruction/blenderHead';
import { reconstructHull, voxelIndex } from '../src/reconstruction/hull';
import { reconstructSection } from '../src/reconstruction/section';
import { validateViews } from '../src/reconstruction/views';
import { componentSizes } from '../src/reconstruction/connectivity';
import { fwdIndex, revIndex } from '../src/reconstruction/convention';
import { pixelAt, tightFrame, type Mask } from '../src/reconstruction/mask';
import type { Dims } from '../src/reconstruction/convention';

const IMAGE_SIZES = [1024, 512, 256, 128, 64];
const GRIDS = [64, 96, 128];

/** Rows of the front view (sampled at the grid) that contain more than one stretch of filled cells. */
function rowsWithGaps(front: Mask, n: number) {
  const f = tightFrame(front);
  let rows = 0;
  let maxRuns = 0;
  for (let j = 0; j < n; j++) {
    const row = f.y + revIndex(j, n, f.h);
    let runs = 0;
    let prev = false;
    for (let i = 0; i < n; i++) {
      const on = pixelAt(front, f.x + fwdIndex(i, n, f.w), row);
      if (on && !prev) runs++;
      prev = on;
    }
    if (runs > 1) rows++;
    maxRuns = Math.max(maxRuns, runs);
  }
  return { rows, maxRuns };
}

/** Compare an occupancy with the Blender model at each voxel centre. */
function againstTruth(occ: Uint8Array, dims: Dims, front: Mask, side: Mask) {
  const { half, zCenter } = BLENDER_HEAD.window;
  const ff = tightFrame(front);
  const sf = tightFrame(side);
  const px = (2 * half) / front.width; // world size of one pixel at this image size
  // Physical extents of the frames in Blender coordinates.
  const x0 = -half + ff.x * px, xw = ff.w * px;
  const zTop = zCenter + half - ff.y * px, zh = ff.h * px;
  const y0 = -half + sf.x * px, yw = sf.w * px; // side columns run from the face (-y) to the back
  let both = 0, onlyRecon = 0, onlyTruth = 0;
  for (let j = 0; j < dims.ny; j++) {
    const z = zTop - (dims.ny - 1 - j + 0.5) * (zh / dims.ny);
    for (let k = 0; k < dims.nz; k++) {
      // app k runs from the back (-Z app = +y Blender) to the face; canonical side column = nz-1-k.
      const y = y0 + (dims.nz - 1 - k + 0.5) * (yw / dims.nz);
      for (let i = 0; i < dims.nx; i++) {
        const x = x0 + (i + 0.5) * (xw / dims.nx);
        const truth = blenderHeadInside(x, y, z);
        const recon = occ[voxelIndex(i, j, k, dims)] === 1;
        if (truth && recon) both++;
        else if (recon) onlyRecon++;
        else if (truth) onlyTruth++;
      }
    }
  }
  return {
    iou: +(both / (both + onlyRecon + onlyTruth)).toFixed(4),
    extraVoxelsPct: +((100 * onlyRecon) / (both + onlyTruth)).toFixed(1),
    missingVoxelsPct: +((100 * onlyTruth) / (both + onlyTruth)).toFixed(1),
  };
}

it('Blender head: image size x grid size, two views and three views', () => {
  const rows: Record<string, unknown>[] = [];
  for (const size of IMAGE_SIZES) {
    const { front, side, top } = blenderHeadMasks(size);
    const two = validateViews({ front, side: { camera: 'left', mask: side } }, { twoViewMode: true });
    const three = validateViews({ front, side: { camera: 'left', mask: side }, top });
    for (const n of GRIDS) {
      const dims = { nx: n, ny: n, nz: n };
      const gaps = rowsWithGaps(front, n);
      const run = (views: typeof two, label: string) => {
        const hull = reconstructHull(views, { dims });
        const sec = reconstructSection(views, { dims, exponent: 2 });
        return {
          [label + 'Hull']: { ...againstTruth(hull.occupancy, dims, front, side), pieces: componentSizes(hull.occupancy, n, n, n).length, warnings: hull.warnings.length },
          [label + 'Section']: { ...againstTruth(sec.occupancy, dims, front, side), pieces: componentSizes(sec.occupancy, n, n, n).length },
        };
      };
      rows.push({ imagePx: size, grid: n, frontRowsWithSeveralPieces: gaps.rows, ...run(two, 'two'), ...run(three, 'three') });
    }
  }
  const dir = 'docs/kiro-workflows/reconstruction-core/checkpoint-c';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/blender-head-results.json`, JSON.stringify({ when: new Date().toISOString(), rows }, null, 2) + '\n');
}, 600_000);
