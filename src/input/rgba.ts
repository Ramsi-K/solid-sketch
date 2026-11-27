import { WORKING_SIZE_PX } from './limits';
export interface RgbaImage { width: number; height: number; data: Uint8ClampedArray; name: string; downscaledFrom?: { width: number; height: number } }
/** Scale so the long side is at most `max`, rounding, never below 1. No change when already within `max`. */
export function downscaleSize(width: number, height: number, max = WORKING_SIZE_PX): [number, number] {
  const ratio = Math.min(1, max / Math.max(width, height));
  if (ratio === 1) return [width, height];
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
}
