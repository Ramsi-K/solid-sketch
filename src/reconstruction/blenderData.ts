/**
 * Format and helpers for the Blender test shape data (tools/blender/make-shape-fixtures.py).
 * No data is imported here, so the app can load each shape's JSON only when it is picked.
 */
import { validateMask, type Mask } from './mask';

type Runs = ReadonlyArray<ReadonlyArray<readonly [number, number]>>;

export interface BlenderShapeData {
  readonly version: number;
  readonly shape: string;
  readonly imageSize: number;
  readonly window: { readonly cx: number; readonly cy: number; readonly zCenter: number; readonly half: number };
  readonly front: { readonly rows: Runs; readonly pixels: number };
  readonly side: { readonly rows: Runs; readonly pixels: number };
  readonly top: { readonly rows: Runs; readonly pixels: number };
}

/** The true shape, in a separate file (blender-<name>-truth.json) that only tests and experiments load. */
export interface BlenderTruthData {
  readonly version: number;
  readonly shape: string;
  readonly window: BlenderShapeData['window'];
  readonly groundTruth: { readonly columns: number; readonly rows: ReadonlyArray<ReadonlyArray<ReadonlyArray<readonly [number, number]>>> };
}

export const BLENDER_SHAPE_NAMES = ['head', 'torso', 'bottle', 'mug', 'crate', 'chair'] as const;
export type BlenderShapeName = (typeof BLENDER_SHAPE_NAMES)[number];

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

/** Front, canonical left-side and top masks at the given image size (the full size or a divisor of it). */
export function masksFromData(d: BlenderShapeData, size?: number): { front: Mask; side: Mask; top: Mask } {
  const n = d.imageSize;
  const front = fromRuns(d.front.rows, n);
  const side = fromRuns(d.side.rows, n);
  const top = fromRuns(d.top.rows, n);
  if (size === undefined || size === n) return { front, side, top };
  const f = n / size;
  return { front: downsample(front, f), side: downsample(side, f), top: downsample(top, f) };
}

/** True occupancy of the model at Blender world coordinates, from the nearest ground-truth column. */
export function insideFromData(d: BlenderTruthData, x: number, y: number, z: number): boolean {
  const gt = d.groundTruth;
  const { cx, zCenter, half } = d.window;
  const px = (2 * half) / gt.columns;
  const c = Math.floor((x - (cx - half)) / px);
  const r = Math.floor((zCenter + half - z) / px);
  if (r < 0 || c < 0 || r >= gt.columns || c >= gt.columns) return false;
  for (const [a, b] of gt.rows[r]![c]!) if (y >= a && y <= b) return true;
  return false;
}
