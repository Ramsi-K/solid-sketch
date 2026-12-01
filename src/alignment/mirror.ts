/** Mirroring a frame together with its mask (R3.9). Pure TypeScript. */
import type { Frame } from '../reconstruction/convention';
/** The frame that covers the same pixels after the image of the given width is flipped left to right. */
export function mirrorFrame(frame: Frame, width: number): Frame {
  return { x: width - (frame.x + frame.w), y: frame.y, w: frame.w, h: frame.h };
}
/** The frame after a source-side mirror toggle: an odd number of quarter turns turns the left-right mirror into an up-down flip of the output mask. */
export function mirrorFrameForTurns(frame: Frame, width: number, height: number, turns: number): Frame {
  if (turns % 2 === 0) return mirrorFrame(frame, width);
  return { x: frame.x, y: height - (frame.y + frame.h), w: frame.w, h: frame.h };
}
