/** Physical size from overall height and view frames (R4). */
import { assertPositiveFinite } from './errors';
import { assertFrame } from './convention';
import type { Frame, Size } from './convention';

export interface Sizing {
  readonly size: Size;
  /** Default depth from the side frame aspect. */
  readonly D0: number;
  /** D / D0: how much the side profile is stretched along Z. */
  readonly depthScale: number;
}

/**
 * W = H * frontW / frontH. Default depth D0 = H * sideW / sideH. D defaults to D0.
 * Occupancy never depends on D (sampling is normalized); only physical z does.
 */
export function sizeFromFrames(
  H: number,
  front: Frame,
  side: Frame,
  D?: number,
): Sizing {
  assertPositiveFinite(H, 'height');
  assertFrame(front, 'front frame');
  assertFrame(side, 'side frame');
  const W = (H * front.w) / front.h;
  const D0 = (H * side.w) / side.h;
  const depth = D === undefined ? D0 : D;
  assertPositiveFinite(depth, 'depth');
  return { size: { W, H, D: depth }, D0, depthScale: depth / D0 };
}

export const TOP_ASPECT_TOLERANCE = 0.05;

/** Returns a warning when the top frame aspect differs from W : D by more than the tolerance. */
export function topAspectWarning(top: Frame, size: Size, tol = TOP_ASPECT_TOLERANCE): string | null {
  const topAspect = top.w / top.h;
  const wanted = size.W / size.D;
  const rel = Math.abs(topAspect - wanted) / wanted;
  if (rel <= tol) return null;
  return (
    `The top view's width-to-depth ratio (${topAspect.toFixed(2)}) differs from the front and side ` +
    `ratio (${wanted.toFixed(2)}) by ${(rel * 100).toFixed(0)}%. The top view is stretched to fit.`
  );
}
