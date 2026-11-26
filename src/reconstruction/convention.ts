/**
 * The single source of truth for axes, view mapping and sampling (R2).
 * Mirrors .kiro/steering/reconstruction.md. Pure TypeScript, no imports from other folders.
 *
 * Axes: right-handed, +X right, +Y up, +Z toward the viewer. The character faces +Z.
 * Voxel indices: i along X from -X, j along Y from the bottom, k along Z from -Z (the back).
 * Image pixels: col grows to the right, row grows downward.
 */
import { assertPositiveInteger } from './errors';

export type ViewName = 'front' | 'side' | 'top';

/** Voxel counts along X, Y, Z. */
export interface Dims {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
}

/** Physical box size along X (width), Y (height), Z (depth). */
export interface Size {
  readonly W: number;
  readonly H: number;
  readonly D: number;
}

/** Pixel rectangle of a mask that maps to a view's physical extents. May exceed the image. */
export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export function assertFrame(frame: Frame, name: string): void {
  assertPositiveInteger(frame.w, `${name}.w`);
  assertPositiveInteger(frame.h, `${name}.h`);
  if (!Number.isInteger(frame.x) || !Number.isInteger(frame.y)) {
    throw new Error(`${name}.x and ${name}.y must be integers.`);
  }
}

/**
 * Index (0..extent-1) of the pixel that contains the center of cell `a` out of `n`,
 * when cells increase in the same direction as pixels.
 * Integer arithmetic: floor(((2a+1) * extent) / (2n)). No float rounding at boundaries.
 */
export function fwdIndex(a: number, n: number, extent: number): number {
  return Math.floor(((2 * a + 1) * extent) / (2 * n));
}

/** Same as fwdIndex, but cells increase opposite to the pixel direction. */
export function revIndex(a: number, n: number, extent: number): number {
  return fwdIndex(n - 1 - a, n, extent);
}

export interface Pixel {
  readonly col: number;
  readonly row: number;
}

/** Front view (camera at +Z): u -> +X, v -> -Y. */
export function frontPixel(i: number, j: number, dims: Dims, frame: Frame): Pixel {
  return {
    col: frame.x + fwdIndex(i, dims.nx, frame.w),
    row: frame.y + revIndex(j, dims.ny, frame.h),
  };
}

/** Canonical side view (the character's left side, camera at +X): u -> -Z, v -> -Y. */
export function sidePixel(j: number, k: number, dims: Dims, frame: Frame): Pixel {
  return {
    col: frame.x + revIndex(k, dims.nz, frame.w),
    row: frame.y + revIndex(j, dims.ny, frame.h),
  };
}

/** Top view (camera at +Y, image top is -Z): u -> +X, v -> +Z. */
export function topPixel(i: number, k: number, dims: Dims, frame: Frame): Pixel {
  return {
    col: frame.x + fwdIndex(i, dims.nx, frame.w),
    row: frame.y + fwdIndex(k, dims.nz, frame.h),
  };
}

export function projectVoxel(
  view: ViewName,
  i: number,
  j: number,
  k: number,
  dims: Dims,
  frame: Frame,
): Pixel {
  switch (view) {
    case 'front':
      return frontPixel(i, j, dims, frame);
    case 'side':
      return sidePixel(j, k, dims, frame);
    case 'top':
      return topPixel(i, k, dims, frame);
  }
}

/** Physical center of voxel (i, j, k) in a box of the given size centered on the origin. */
export function voxelCenter(
  i: number,
  j: number,
  k: number,
  dims: Dims,
  size: Size,
): readonly [number, number, number] {
  return [
    -size.W / 2 + ((i + 0.5) * size.W) / dims.nx,
    -size.H / 2 + ((j + 0.5) * size.H) / dims.ny,
    -size.D / 2 + ((k + 0.5) * size.D) / dims.nz,
  ];
}
