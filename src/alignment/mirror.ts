/** Mirroring a frame together with its mask (R3.9). Pure TypeScript. */
import type { Frame } from '../reconstruction/convention';
/** The frame that covers the same pixels after the image of the given width is flipped left to right. */
export function mirrorFrame(frame: Frame, width: number): Frame {
  return { x: width - (frame.x + frame.w), y: frame.y, w: frame.w, h: frame.h };
}
