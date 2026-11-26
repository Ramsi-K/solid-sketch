// Draws one horizontal slice of the Blender head, seen from above, at the row where the front view
// splits into several pieces. Writes checkpoint-c/slice.svg. Run with `npm run experiment:blender-head`.
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { blenderHeadInside, blenderHeadMasks, BLENDER_HEAD } from '../src/reconstruction/blenderHead';
import { reconstructHull, voxelIndex } from '../src/reconstruction/hull';
import { reconstructSection } from '../src/reconstruction/section';
import { validateViews } from '../src/reconstruction/views';
import { fwdIndex, revIndex } from '../src/reconstruction/convention';
import { pixelAt, tightFrame } from '../src/reconstruction/mask';

it('slice drawing', () => {
  const n = 128;
  const { front, side, top } = blenderHeadMasks(1024);
  const views = validateViews({ front, side: { camera: 'left', mask: side } }, { twoViewMode: true });
  const views3 = validateViews({ front, side: { camera: 'left', mask: side }, top });
  const dims = { nx: n, ny: n, nz: n };
  const hull = reconstructHull(views, { dims });
  const sec = reconstructSection(views, { dims, exponent: 2 });
  const hull3 = reconstructHull(views3, { dims });
  const ff = tightFrame(front);
  const sf = tightFrame(side);
  // Find the height row j where the front view has the most pieces.
  let bestJ = 0, bestRuns = 0;
  const frontRow = (j: number) => {
    const row = ff.y + revIndex(j, n, ff.h);
    return Array.from({ length: n }, (_, i) => pixelAt(front, ff.x + fwdIndex(i, n, ff.w), row));
  };
  for (let j = 0; j < n; j++) {
    let runs = 0, prev = false;
    for (const on of frontRow(j)) { if (on && !prev) runs++; prev = on; }
    if (runs > bestRuns) { bestRuns = runs; bestJ = j; }
  }
  const j = bestJ;
  const fr = frontRow(j);
  const sideRow = sf.y + revIndex(j, n, sf.h);
  const sr = Array.from({ length: n }, (_, k) => pixelAt(side, sf.x + revIndex(k, n, sf.w), sideRow));
  // True slice from the Blender model at the same height.
  const { half, zCenter } = BLENDER_HEAD.window;
  const px = (2 * half) / front.width;
  const x0 = -half + ff.x * px, xw = ff.w * px;
  const zTop = zCenter + half - ff.y * px, zh = ff.h * px;
  const y0 = -half + sf.x * px, yw = sf.w * px;
  const z = zTop - (n - 1 - j + 0.5) * (zh / n);
  const truth = (i: number, k: number) => blenderHeadInside(x0 + (i + 0.5) * (xw / n), y0 + (n - 1 - k + 0.5) * (yw / n), z);

  const cell = 4;
  const panel = n * cell;
  const gap = 40;
  const panels: Array<[string, (i: number, k: number) => boolean, string]> = [
    ['True head (Blender model)', truth, '#4a7f5a'],
    ['Strict hull, front + side', (i, k) => hull.occupancy[voxelIndex(i, j, k, dims)] === 1, '#3f7f96'],
    ['Round section, front + side', (i, k) => sec.occupancy[voxelIndex(i, j, k, dims)] === 1, '#b7791f'],
    ['Strict hull, front + side + top', (i, k) => hull3.occupancy[voxelIndex(i, j, k, dims)] === 1, '#6a4c93'],
  ];
  const W = 4 * panel + 5 * gap;
  const H = panel + 170;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial" font-size="18">`;
  svg += `<rect width="${W}" height="${H}" fill="#f4f1ea"/>`;
  svg += `<text x="${gap}" y="28" font-size="22" font-weight="700">One slice of the head, seen from above, at the height where the front view splits into ${bestRuns} pieces (128 grid, row ${j} of ${n})</text>`;
  panels.forEach(([title, fn, color], p) => {
    const ox = gap + p * (panel + gap);
    const oy = 70;
    svg += `<text x="${ox}" y="${oy - 10}" font-weight="700">${title}</text>`;
    svg += `<rect x="${ox}" y="${oy}" width="${panel}" height="${panel}" fill="#ffffff" stroke="#1d1b16" stroke-width="2"/>`;
    for (let k = 0; k < n; k++) {
      // Draw the face (+Z app, high k) at the bottom of the panel, like the app's top view.
      const yPix = oy + k * cell;
      let run = -1;
      for (let i = 0; i <= n; i++) {
        const on = i < n && fn(i, k);
        if (on && run < 0) run = i;
        if (!on && run >= 0) { svg += `<rect x="${ox + run * cell}" y="${yPix}" width="${(i - run) * cell}" height="${cell}" fill="${color}"/>`; run = -1; }
      }
    }
    // Front-view pieces along the top edge, side-view piece along the left edge.
    let run = -1;
    for (let i = 0; i <= n; i++) {
      const on = i < n && fr[i]!;
      if (on && run < 0) run = i;
      if (!on && run >= 0) { svg += `<rect x="${ox + run * cell}" y="${oy - 6}" width="${(i - run) * cell}" height="5" fill="#d62828"/>`; run = -1; }
    }
    for (let k = 0; k <= n; k++) {
      const on = k < n && sr[k]!;
      if (on && run < 0) run = k;
      if (!on && run >= 0) { svg += `<rect x="${ox - 6}" y="${oy + run * cell}" width="5" height="${(k - run) * cell}" fill="#1d4ed8"/>`; run = -1; }
    }
  });
  const ty = 70 + panel + 30;
  svg += `<text x="${gap}" y="${ty}">Red bars on top: the front view at this height (${bestRuns} pieces: ear, head, ear). Blue bar on the left: the side view at this height (one piece, the full depth of the head).</text>`;
  svg += `<text x="${gap}" y="${ty + 28}">Back of the head at the top of each square, face at the bottom. Width runs left to right.</text>`;
  svg += `<text x="${gap}" y="${ty + 56}">Front + side fills every cell under a red bar AND beside the blue bar. Adding the top view also requires the cell to be inside the top silhouette.</text>`;
  svg += `</svg>`;
  writeFileSync('docs/kiro-workflows/reconstruction-core/checkpoint-c/slice.svg', svg);
  writeFileSync('docs/kiro-workflows/reconstruction-core/checkpoint-c/slice.json', JSON.stringify({ grid: n, row: j, frontPieces: bestRuns }) + '\n');
}, 300_000);
