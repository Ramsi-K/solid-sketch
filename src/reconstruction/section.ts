/**
 * EXPERIMENT (R10): an artist-chosen rounded cross-section applied on top of the strict hull.
 *
 * This is an assumption, not a recovered shape. It lives in its own file, the strict hull
 * (hull.ts) never calls it, and results are labeled ASSUMED_ROUND_LABEL wherever they appear.
 *
 * At each height row, the front view gives runs of filled cells along X and the side view gives
 * runs along Z. Inside the strict hull, a voxel that belongs to the front run (center cx, half
 * width a) and the side run (center cz, half depth b) is kept only when
 *     |(i - cx) / a|^n + |(k - cz) / b|^n <= 1
 * where n is the artist-chosen exponent: 2 is an ellipse, larger values approach the rectangle.
 * Every voxel kept here is also kept by the strict hull (subset), and raising n never removes any.
 */
import { assertPositiveFinite, ReconstructionError } from './errors';
import { reconstructHull, voxelIndex, type HullOptions, type HullResult } from './hull';
import { pixelAt, tightFrame } from './mask';
import { fwdIndex, revIndex } from './convention';
import type { ValidatedViews } from './views';

export const ASSUMED_ROUND_LABEL = 'assumed round section';

export interface SectionOptions extends HullOptions {
  /** Superellipse exponent, at least 1. 2 = ellipse. */
  readonly exponent: number;
}

export interface SectionResult extends HullResult {
  readonly assumption: typeof ASSUMED_ROUND_LABEL;
  readonly exponent: number;
}

export const SECTION_NOTE =
  'Assumed round section: each slice is rounded to an ellipse-like shape chosen by you. ' +
  'This is an assumption, not something the drawings show. The strict hull is the same input without it.';

/** Runs of true values: for each index, the [start, end] of its run, or null when the value is false. */
function runsOf(flags: Uint8Array): Array<readonly [number, number] | null> {
  const out: Array<readonly [number, number] | null> = new Array(flags.length).fill(null);
  let n = 0;
  while (n < flags.length) {
    if (!flags[n]) {
      n++;
      continue;
    }
    let m = n;
    while (m + 1 < flags.length && flags[m + 1]) m++;
    const run = [n, m] as const;
    for (let t = n; t <= m; t++) out[t] = run;
    n = m + 1;
  }
  return out;
}

export function reconstructSection(views: ValidatedViews, options: SectionOptions): SectionResult {
  assertPositiveFinite(options.exponent, 'exponent');
  if (options.exponent < 1) {
    throw new ReconstructionError('invalid-exponent', `exponent must be at least 1, got ${options.exponent}.`, 'exponent');
  }
  const n = options.exponent;
  const hull = reconstructHull(views, options);
  const { nx, ny, nz } = hull.dims;
  const frontFrame = options.frames?.front ?? tightFrame(views.front);
  const sideFrame = options.frames?.side ?? tightFrame(views.side);

  const occupancy = new Uint8Array(hull.occupancy.length);
  const frontFlags = new Uint8Array(nx);
  const sideFlags = new Uint8Array(nz);
  let count = 0;

  for (let j = 0; j < ny; j++) {
    const fRow = frontFrame.y + revIndex(j, ny, frontFrame.h);
    const sRow = sideFrame.y + revIndex(j, ny, sideFrame.h);
    for (let i = 0; i < nx; i++) {
      frontFlags[i] = pixelAt(views.front, frontFrame.x + fwdIndex(i, nx, frontFrame.w), fRow) ? 1 : 0;
    }
    for (let k = 0; k < nz; k++) {
      sideFlags[k] = pixelAt(views.side, sideFrame.x + revIndex(k, nz, sideFrame.w), sRow) ? 1 : 0;
    }
    const frontRuns = runsOf(frontFlags);
    const sideRuns = runsOf(sideFlags);
    for (let k = 0; k < nz; k++) {
      const sr = sideRuns[k];
      if (!sr) continue;
      const cz = (sr[0] + sr[1]) / 2;
      const b = (sr[1] - sr[0] + 1) / 2;
      const w = Math.abs((k - cz) / b) ** n;
      for (let i = 0; i < nx; i++) {
        const idx = voxelIndex(i, j, k, hull.dims);
        if (!hull.occupancy[idx]) continue; // strict hull first, including the top view
        const fr = frontRuns[i];
        if (!fr) continue;
        const cx = (fr[0] + fr[1]) / 2;
        const a = (fr[1] - fr[0] + 1) / 2;
        const u = Math.abs((i - cx) / a) ** n;
        // Tiny tolerance so exact boundary cases do not flip on floating point error.
        if (u + w <= 1 + 1e-9) {
          occupancy[idx] = 1;
          count++;
        }
      }
    }
  }

  return {
    ...hull,
    occupancy,
    count,
    status: count === 0 ? 'empty intersection' : 'ok',
    notes: [...hull.notes, SECTION_NOTE],
    assumption: ASSUMED_ROUND_LABEL,
    exponent: n,
  };
}
