import { ENLARGE_TO_PX, WORKING_SIZE_PX } from './limits';
export interface RgbaImage { width: number; height: number; data: Uint8ClampedArray; name: string; downscaledFrom?: { width: number; height: number } }
/** Scale so the long side is at most `max`, rounding, never below 1. No change when already within `max`. */
export function downscaleSize(width: number, height: number, max = WORKING_SIZE_PX): [number, number] {
  const ratio = Math.min(1, max / Math.max(width, height));
  if (ratio === 1) return [width, height];
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
}
/** Size after enlarging a small image so its long side is `target`. Images already at or above `target` keep their size. */
export function enlargeSize(width: number, height: number, target = ENLARGE_TO_PX): [number, number] {
  const long = Math.max(width, height);
  if (long >= target) return [width, height];
  const ratio = target / long;
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
}
/** Bilinear enlargement with pixel-centre alignment and clamped edges. Deterministic, no DOM. */
export function enlargeBilinear(src: { width: number; height: number; data: Uint8ClampedArray }, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4), sw = src.width, sh = src.height;
  for (let y = 0; y < height; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) * sh / height - 0.5)), y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) * sw / width - 0.5)), x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
      for (let c = 0; c < 4; c++) {
        const a = src.data[(y0 * sw + x0) * 4 + c]!, b = src.data[(y0 * sw + x1) * 4 + c]!;
        const d = src.data[(y1 * sw + x0) * 4 + c]!, e = src.data[(y1 * sw + x1) * 4 + c]!;
        out[(y * width + x) * 4 + c] = Math.round((a + (b - a) * tx) * (1 - ty) + (d + (e - d) * tx) * ty);
      }
    }
  }
  return out;
}
