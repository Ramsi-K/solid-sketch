import { tightFrame, validateMask, type Mask } from '../reconstruction/mask';
import type { Frame } from '../reconstruction/convention';
import { extractMask, type MaskSettings, type Pixels } from './image';
import { ALMOST_FULL_SHARE, SMALL_DRAWING_PX } from './limits';
export interface MaskResult {
  /** `null` when no pixel is inside, so the core never sees an empty mask. */
  mask: Mask | null;
  inside: number;
  share: number;
  status: 'ok' | 'empty';
  /** Tight frame of the mask; `null` when empty. */
  tight: Frame | null;
  /** True iff the longer side of the tight frame is under SMALL_DRAWING_PX. Only drives a warning. */
  small: boolean;
}
/** Extract (with invert, mirror and the optional outline fill) and describe the mask. */
export function buildMask(image: Pixels, settings: MaskSettings): MaskResult {
  const raw = extractMask(image, settings);
  let inside = 0;
  for (let i = 0; i < raw.data.length; i++) inside += raw.data[i]!;
  const share = inside / raw.data.length;
  if (inside === 0) return { mask: null, inside, share, status: 'empty', tight: null, small: false };
  const mask = validateMask(raw);
  const tight = tightFrame(mask);
  return { mask, inside, share, status: 'ok', tight, small: Math.max(tight.w, tight.h) < SMALL_DRAWING_PX };
}

/** Inside pixel count, share of the whole image and the almost-full flag for a mask (R6.5, R6.6). */
export function maskStats(mask: Mask): { inside: number; total: number; share: number; almostFull: boolean } {
  let inside = 0;
  for (let i = 0; i < mask.data.length; i++) inside += mask.data[i]!;
  const total = mask.data.length;
  const share = total ? inside / total : 0;
  return { inside, total, share, almostFull: share >= ALMOST_FULL_SHARE };
}
