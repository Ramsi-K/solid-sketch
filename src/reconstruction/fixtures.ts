/**
 * Fixtures with independently known answers (R6).
 * The expected-occupancy formulas are written in voxel indices (i, j, k), not in pixels,
 * so they do not share code with the projection under test.
 * Indices: i along X from -X, j from the bottom, k along Z from the back (-Z).
 */
import { validateMask, type Mask } from './mask';

function maskFromFn(width: number, height: number, inside: (col: number, row: number) => boolean): Mask {
  const data = new Uint8Array(width * height);
  for (let r = 0; r < height; r++) for (let c = 0; c < width; c++) data[r * width + c] = inside(c, r) ? 1 : 0;
  return validateMask({ width, height, data });
}

export interface FixtureMasks {
  readonly front: Mask;
  /** Canonical side (left-side view, camera at +X). */
  readonly side: Mask;
  readonly top: Mask;
}

/** 8x8 masks, all fully inside. Reconstructed at 8x8x8, it is an 8x8x8 solid block. */
export function cubeMasks(): FixtureMasks {
  const full = () => maskFromFn(8, 8, () => true);
  return { front: full(), side: full(), top: full() };
}

/**
 * Asymmetric stepped shape, 8x8 pixel masks, one pixel per voxel at resolution 8.
 * Front (c, r): with j = 7 - r, inside when j <= c   (staircase rising to the right)
 * Side  (u, r): with j = 7 - r, inside when j < 4 or u <= 3   (L step; u = 7 - k)
 * Top   (c, r): inside except c >= 6 and r >= 6   (notch at +X, +Z)
 */
export function steppedMasks(): FixtureMasks {
  return {
    front: maskFromFn(8, 8, (c, r) => 7 - r <= c),
    side: maskFromFn(8, 8, (u, r) => 7 - r < 4 || u <= 3),
    top: maskFromFn(8, 8, (c, r) => !(c >= 6 && r >= 6)),
  };
}

/** Expected occupancy of the stepped fixture, two views (front and side). */
export function steppedExpectedTwoView(i: number, j: number, k: number): boolean {
  return j <= i && (j < 4 || 7 - k <= 3);
}

/** Expected occupancy of the stepped fixture, three views (front, side and top). */
export function steppedExpectedThreeView(i: number, j: number, k: number): boolean {
  return steppedExpectedTwoView(i, j, k) && !(i >= 6 && k >= 6);
}

export const STEPPED_COUNT_TWO_VIEW = 248;
export const STEPPED_COUNT_THREE_VIEW = 218;
