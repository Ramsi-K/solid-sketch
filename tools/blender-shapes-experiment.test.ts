// Checkpoint C, round 3: does rounding help only heads? Six Blender shapes, two and three views,
// strict hull and the round section at exponents 2 and 4, against each model's true shape.
// Run with `npm run experiment:shapes`. Writes docs/kiro-workflows/reconstruction-core/checkpoint-c/shapes-results.json.
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, blenderInside, blenderMasks, type BlenderShapeName } from '../src/reconstruction/blenderFixtures';
import { reconstructHull, voxelIndex } from '../src/reconstruction/hull';
import { reconstructSection } from '../src/reconstruction/section';
import { validateViews } from '../src/reconstruction/views';
import { tightFrame, type Mask } from '../src/reconstruction/mask';
import type { Dims } from '../src/reconstruction/convention';

const IMAGE_SIZES = [1024, 128];
const GRIDS = [64, 128];

function againstTruth(name: BlenderShapeName, occ: Uint8Array, dims: Dims, front: Mask, side: Mask) {
  const { cx, cy, zCenter, half } = BLENDER_SHAPES[name].window;
  const ff = tightFrame(front);
  const sf = tightFrame(side);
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
        const recon = occ[voxelIndex(i, j, k, dims)] === 1;
        if (truth && recon) both++;
        else if (recon) onlyRecon++;
        else if (truth) onlyTruth++;
      }
    }
  }
  const t = both + onlyTruth;
  return {
    iou: +(both / (both + onlyRecon + onlyTruth)).toFixed(4),
    extraPct: +((100 * onlyRecon) / t).toFixed(1),
    missingPct: +((100 * onlyTruth) / t).toFixed(1),
  };
}

it('six shapes', () => {
  const rows: Record<string, unknown>[] = [];
  for (const name of BLENDER_SHAPE_NAMES) {
    for (const size of IMAGE_SIZES) {
      const { front, side, top } = blenderMasks(name, size);
      const sets = {
        two: validateViews({ front, side: { camera: 'left', mask: side } }, { twoViewMode: true }),
        three: validateViews({ front, side: { camera: 'left', mask: side }, top }),
      };
      for (const n of GRIDS) {
        const dims = { nx: n, ny: n, nz: n };
        const row: Record<string, unknown> = { shape: name, imagePx: size, grid: n };
        for (const [label, views] of Object.entries(sets)) {
          row[`${label}Hull`] = againstTruth(name, reconstructHull(views, { dims }).occupancy, dims, front, side);
          row[`${label}Round2`] = againstTruth(name, reconstructSection(views, { dims, exponent: 2 }).occupancy, dims, front, side);
          row[`${label}Round4`] = againstTruth(name, reconstructSection(views, { dims, exponent: 4 }).occupancy, dims, front, side);
        }
        rows.push(row);
      }
    }
  }
  const dir = 'docs/kiro-workflows/reconstruction-core/checkpoint-c';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/shapes-results.json`, JSON.stringify({ when: new Date().toISOString(), rows }, null, 2) + '\n');
}, 900_000);
