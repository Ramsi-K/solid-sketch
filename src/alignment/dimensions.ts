/** Linked dimensions of the three frames (R9.3, R9.4). Pure TypeScript; uses the core's sizing unchanged. */
import type { Frame, Size } from '../reconstruction/convention';
import { sizeFromFrames, topAspectWarning } from '../reconstruction/sizing';
export interface LinkedDimensions {
  readonly size: Size;
  /** Top frame width / height. */
  readonly topAspect: number;
  /** W / D, the ratio the top frame should have. */
  readonly wantedAspect: number;
  /** |topAspect - wantedAspect| / wantedAspect. */
  readonly relativeDifference: number;
  /** The core's top-aspect warning text, or null when within tolerance. */
  readonly warning: string | null;
}
export function linkedDimensions(
  frames: { readonly front: Frame; readonly side: Frame; readonly top?: Frame },
  H = 1,
  depth?: number,
): LinkedDimensions {
  const { size } = sizeFromFrames(H, frames.front, frames.side, depth);
  const wantedAspect = size.W / size.D;
  if (!frames.top) {
    return { size, topAspect: NaN, wantedAspect, relativeDifference: NaN, warning: null };
  }
  const topAspect = frames.top.w / frames.top.h;
  return {
    size,
    topAspect,
    wantedAspect,
    relativeDifference: Math.abs(topAspect - wantedAspect) / wantedAspect,
    warning: topAspectWarning(frames.top, size),
  };
}
