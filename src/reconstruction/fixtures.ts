/**
 * Fixtures with independently known answers (R6).
 * The expected-occupancy formulas are written in voxel indices (i, j, k), not in pixels,
 * so they do not share code with the projection under test.
 * Indices: i along X from -X, j from the bottom, k along Z from the back (-Z).
 */
import { ellipse, polygon, rect, renderShapes, scaleShapes, validateMask, type Mask, type Shape } from './mask';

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

// ---------------------------------------------------------------------------------------------
// Head fixture (R11). Fixed and versioned. Front and side only (no top view).
// Shapes are fractions of a 256 x 256 image; v is measured from the top. The expected inputs are
// recorded here as data. Do not edit them to make an algorithm look better: see
// docs/fixtures/head-fixture-log.md for the revision rule and history.
// v1 is kept so before-and-after comparisons stay possible. v2 is the current version.
// ---------------------------------------------------------------------------------------------
export const HEAD_FIXTURE_VERSION = 2;
export const HEAD_IMAGE_SIZE = 256;

/** Front shapes, the same in v1 and v2. */
export const HEAD_FRONT_SHAPES: readonly Shape[] = [
  ellipse(0.5, 0.38, 0.3, 0.34), // head
  ellipse(0.5, 0.62, 0.2, 0.22), // jaw
  rect(0.42, 0.78, 0.58, 0.95), // neck
  ellipse(0.19, 0.42, 0.04, 0.08), // left ear (image left)
  ellipse(0.81, 0.42, 0.04, 0.08), // right ear (image right)
];

const HEAD_SIDE_COMMON: readonly Shape[] = [
  ellipse(0.52, 0.38, 0.34, 0.34), // cranium
  ellipse(0.42, 0.62, 0.18, 0.18), // jaw
  ellipse(0.24, 0.74, 0.08, 0.06), // chin bump
  rect(0.44, 0.78, 0.66, 0.95), // neck
];

/** v1 side shapes (canonical left-side view, camera at +X: the face (+Z) is on the image left). */
export const HEAD_SIDE_SHAPES_V1: readonly Shape[] = [
  ...HEAD_SIDE_COMMON,
  polygon([[0.12, 0.45], [0.04, 0.55], [0.16, 0.58]]), // nose wedge: floats in front of the face (defect)
];

/** v2 side shapes: the nose wedge's back edge now sits inside the face, so the nose is attached. */
export const HEAD_SIDE_SHAPES_V2: readonly Shape[] = [
  ...HEAD_SIDE_COMMON,
  polygon([[0.22, 0.45], [0.04, 0.55], [0.27, 0.58]]), // nose wedge overlapping the face edge
];

export type HeadVersion = 1 | 2;

export function headMasks(version: HeadVersion = HEAD_FIXTURE_VERSION as HeadVersion): { front: Mask; side: Mask } {
  const n = HEAD_IMAGE_SIZE;
  const side = version === 1 ? HEAD_SIDE_SHAPES_V1 : HEAD_SIDE_SHAPES_V2;
  return {
    front: renderShapes(n, n, scaleShapes(HEAD_FRONT_SHAPES, n, n)),
    side: renderShapes(n, n, scaleShapes(side, n, n)),
  };
}

/** FNV-1a 32-bit hash over the bytes of the given masks, in order. */
export function hashMasks(masks: readonly Mask[]): string {
  let h = 0x811c9dc5;
  for (const m of masks) {
    for (let i = 0; i < m.data.length; i++) {
      h ^= m.data[i]!;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  }
  return h.toString(16).padStart(8, '0');
}

/** Hash of the front mask followed by the side mask, per version. */
export const HEAD_FIXTURE_MASK_HASHES: Record<HeadVersion, string> = {
  1: '4bf5bfb0',
  2: '4faaf036',
};
export const HEAD_FIXTURE_MASK_HASH = HEAD_FIXTURE_MASK_HASHES[HEAD_FIXTURE_VERSION as HeadVersion];
