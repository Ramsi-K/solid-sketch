/**
 * The Blender head fixture: front and side silhouettes rendered from one model in Blender
 * (tools/blender/make-head-fixture.py), plus the model's true inside intervals for measuring.
 * Data: src/reconstruction/fixtures-data/blender-head.json. Do not edit the data by hand.
 */
import data from './fixtures-data/blender-head.json';
import { validateMask, type Mask } from './mask';

type Runs = ReadonlyArray<ReadonlyArray<readonly [number, number]>>;

export interface BlenderHeadData {
  readonly version: number;
  readonly imageSize: number;
  readonly window: { readonly half: number; readonly zCenter: number };
  readonly front: { readonly rows: Runs; readonly pixels: number };
  readonly side: { readonly rows: Runs; readonly pixels: number };
  readonly top: { readonly rows: Runs; readonly pixels: number };
  readonly groundTruth: { readonly columns: number; readonly rows: ReadonlyArray<ReadonlyArray<ReadonlyArray<readonly [number, number]>>> };
}

export const BLENDER_HEAD = data as unknown as BlenderHeadData;

function fromRuns(rows: Runs, n: number): Mask {
  const out = new Uint8Array(n * n);
  rows.forEach((row, r) => {
    for (const [start, len] of row) out.fill(1, r * n + start, r * n + start + len);
  });
  return validateMask({ width: n, height: n, data: out });
}

/**
 * Shrink a square mask by an integer factor, the way a smaller image file would look: each output
 * pixel is inside when at least half of the source pixels it covers are inside.
 */
export function downsample(mask: Mask, factor: number): Mask {
  if (!Number.isInteger(factor) || factor < 1 || mask.width % factor || mask.height % factor) {
    throw new RangeError(`cannot shrink ${mask.width} x ${mask.height} by ${factor}`);
  }
  const w = mask.width / factor;
  const h = mask.height / factor;
  const out = new Uint8Array(w * h);
  const half = (factor * factor) / 2;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      let n = 0;
      for (let y = 0; y < factor; y++) {
        const base = (r * factor + y) * mask.width + c * factor;
        for (let x = 0; x < factor; x++) n += mask.data[base + x]!;
      }
      out[r * w + c] = n >= half ? 1 : 0;
    }
  }
  return validateMask({ width: w, height: h, data: out });
}

/** Front, canonical left-side and top masks at the given image size (1024 or a divisor of it). */
export function blenderHeadMasks(size = BLENDER_HEAD.imageSize): { front: Mask; side: Mask; top: Mask } {
  const n = BLENDER_HEAD.imageSize;
  const front = fromRuns(BLENDER_HEAD.front.rows, n);
  const side = fromRuns(BLENDER_HEAD.side.rows, n);
  const top = fromRuns(BLENDER_HEAD.top.rows, n);
  if (size === n) return { front, side, top };
  const f = n / size;
  return { front: downsample(front, f), side: downsample(side, f), top: downsample(top, f) };
}

/**
 * True occupancy from the Blender model, at Blender world coordinates (x, y, z), Z up, face toward -Y.
 * Uses the nearest of the 256 x 256 sample columns, so it is exact to within half a column.
 */
export function blenderHeadInside(x: number, y: number, z: number): boolean {
  const gt = BLENDER_HEAD.groundTruth;
  const { half, zCenter } = BLENDER_HEAD.window;
  const px = (2 * half) / gt.columns;
  const c = Math.floor((x + half) / px);
  const r = Math.floor((zCenter + half - z) / px);
  if (r < 0 || c < 0 || r >= gt.columns || c >= gt.columns) return false;
  for (const [a, b] of gt.rows[r]![c]!) if (y >= a && y <= b) return true;
  return false;
}
