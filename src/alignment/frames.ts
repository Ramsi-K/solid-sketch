/**
 * Frame editing (R8): clamping, moving, resizing and the cropped share.
 * Pure TypeScript, no React or DOM. Every function returns a frame that passes the core's assertFrame.
 */
import type { Frame } from '../reconstruction/convention';
import type { Mask } from '../reconstruction/mask';
export interface ImageSize {
  readonly width: number;
  readonly height: number;
}
/** The eight resize handles: n, s, e, w and the four corners. */
export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/**
 * Round all four values, keep width and height in 1..4 * the image's long side,
 * and keep the frame overlapping the image by at least one pixel. Idempotent.
 */
export function clampFrame(frame: Frame, image: ImageSize): Frame {
  const limit = 4 * Math.max(image.width, image.height);
  const w = clamp(Math.round(frame.w), 1, limit);
  const h = clamp(Math.round(frame.h), 1, limit);
  const x = clamp(Math.round(frame.x), -(w - 1), image.width - 1);
  const y = clamp(Math.round(frame.y), -(h - 1), image.height - 1);
  return { x, y, w, h };
}
export function moveFrame(frame: Frame, dx: number, dy: number, image: ImageSize): Frame {
  return clampFrame({ ...frame, x: frame.x + dx, y: frame.y + dy }, image);
}
/**
 * Drag one handle by (dx, dy) image pixels. The opposite edge or corner stays fixed.
 * Dragging past the opposite edge stops at 1 pixel (no flipping). With lockAspect the axis that
 * changed more (relative to its size) leads and the other follows: |w' * h0 - h' * w0| <= max(w0, h0)
 * before clamping.
 */
export function resizeFrame(
  frame: Frame,
  handle: Handle,
  dx: number,
  dy: number,
  lockAspect: boolean,
  image: ImageSize,
): Frame {
  let left = frame.x;
  let right = frame.x + frame.w;
  let top = frame.y;
  let bottom = frame.y + frame.h;
  if (handle.includes('e')) right = Math.max(right + dx, left + 1);
  if (handle.includes('w')) left = Math.min(left + dx, right - 1);
  if (handle.includes('s')) bottom = Math.max(bottom + dy, top + 1);
  if (handle.includes('n')) top = Math.min(top + dy, bottom - 1);
  if (lockAspect) {
    const w0 = frame.w;
    const h0 = frame.h;
    const w1 = right - left;
    const h1 = bottom - top;
    const horizontal = handle.includes('e') || handle.includes('w');
    const vertical = handle.includes('n') || handle.includes('s');
    const widthLeads = horizontal && (!vertical || Math.abs(w1 / w0 - 1) >= Math.abs(h1 / h0 - 1));
    if (widthLeads) {
      const h = Math.max(1, Math.round((w1 * h0) / w0));
      if (handle.includes('n')) top = bottom - h;
      else bottom = top + h;
    } else {
      const w = Math.max(1, Math.round((h1 * w0) / h0));
      if (handle.includes('w')) left = right - w;
      else right = left + w;
    }
  }
  return clampFrame({ x: left, y: top, w: right - left, h: bottom - top }, image);
}
/**
 * Type a width or height into the numeric frame fields. With lockAspect the other size follows so the
 * ratio is kept (rounded, at least 1 pixel); without it only the typed field changes. x and y are kept.
 */
export function setFrameSize(frame: Frame, key: 'w' | 'h', value: number, lockAspect: boolean): Frame {
  if (!lockAspect) return { ...frame, [key]: value };
  return key === 'w'
    ? { ...frame, w: value, h: Math.max(1, Math.round((value * frame.h) / frame.w)) }
    : { ...frame, h: value, w: Math.max(1, Math.round((value * frame.w) / frame.h)) };
}
/**
 * Set the side frame's y and h so the side silhouette's top and bottom rows sit at the same
 * fractions of the side frame as the front silhouette's do of the front frame (R9.6).
 * x and w are kept. A mask with no inside pixel, or a front silhouette that spans no height
 * within its frame, leaves the side frame unchanged.
 */
export function matchHeight(frontMask: Mask, frontFrame: Frame, sideMask: Mask, sideFrame: Frame): Frame {
  const rows = (m: Mask): [number, number] | null => {
    let top = -1;
    let bottom = -1;
    for (let r = 0; r < m.height && top < 0; r++) for (let c = 0; c < m.width; c++) if (m.data[r * m.width + c]) { top = r; break; }
    if (top < 0) return null;
    for (let r = m.height - 1; r >= top && bottom < 0; r--) for (let c = 0; c < m.width; c++) if (m.data[r * m.width + c]) { bottom = r + 1; break; }
    return [top, bottom];
  };
  const f = rows(frontMask);
  const s = rows(sideMask);
  if (!f || !s) return sideFrame;
  const a = (f[0] - frontFrame.y) / frontFrame.h;
  const b = (f[1] - frontFrame.y) / frontFrame.h;
  if (!(b > a)) return sideFrame;
  const h = (s[1] - s[0]) / (b - a);
  return clampFrame({ x: sideFrame.x, y: s[0] - a * h, w: sideFrame.w, h }, sideMask);
}
/**
 * Inside pixels outside the frame divided by all inside pixels (0..1).
 * Exactly 1 means the frame holds no inside pixel, so the view adds no volume.
 * A mask with no inside pixel returns 1.
 */
export function croppedShare(mask: Mask, frame: Frame): number {
  let total = 0;
  let outside = 0;
  for (let r = 0; r < mask.height; r++) {
    const rowIn = r >= frame.y && r < frame.y + frame.h;
    for (let c = 0; c < mask.width; c++) {
      if (!mask.data[r * mask.width + c]) continue;
      total++;
      if (!(rowIn && c >= frame.x && c < frame.x + frame.w)) outside++;
    }
  }
  return total === 0 ? 1 : outside / total;
}
