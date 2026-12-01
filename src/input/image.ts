import { flipVertical, rotateClockwise, type Mask } from '../reconstruction/mask';
import { removeSpecks } from './cleanup';
import { InputError } from './errors';
import { readImageSize, readJpegOrientation, sniffFormat } from './imageHeader';
import { checkFile, checkSize } from './limits';
import { downscaleSize, enlargeBilinear, enlargeSize } from './rgba';
export interface Pixels { width: number; height: number; data: Uint8ClampedArray }
export interface MaskSettings { mode: 'alpha' | 'background'; threshold: number; invert: boolean; mirror: boolean; /** Flip upside down, applied after mirror. */ flip?: boolean; /** Clockwise quarter turns 0 to 3, applied last. */ turns?: number; fill?: boolean; /** Remove inside regions smaller than this many pixels (0 = off). */ speckSize?: number; background?: [number, number, number] }
export function defaultSettings(p: Pixels): MaskSettings {
  let transparent = 0;
  for (let i = 3; i < p.data.length; i += 4) if (p.data[i]! < 128) transparent++;
  return { mode: transparent * 100 >= p.width * p.height ? 'alpha' : 'background', threshold: 128, invert: false, mirror: false };
}
/** Pixels used for the mask. Upscale off: the source as is (no interpolation). On: small images enlarged smoothly (R12.1, R12.6). */
export function workingPixels(source: Pixels, upscale: boolean): Pixels {
  if (!upscale) return source;
  const [w, h] = enlargeSize(source.width, source.height);
  return w === source.width && h === source.height ? source : { width: w, height: h, data: enlargeBilinear(source, w, h) };
}
export function extractMask(p: Pixels, s: MaskSettings): Mask {
  if (!Number.isInteger(p.width) || !Number.isInteger(p.height) || p.width < 1 || p.height < 1 ||
      p.width * p.height > 2048 ** 2 || p.data.length !== p.width * p.height * 4) throw new Error('Invalid image pixels.');
  if (!Number.isFinite(s.threshold) || s.threshold < 0 || s.threshold > 255) throw new Error('Invalid threshold.');
  const corners = [0, p.width - 1, (p.height - 1) * p.width, p.width * p.height - 1];
  const bg = s.background ?? [0, 1, 2].map(c => corners.reduce((v, i) => v + p.data[i * 4 + c]!, 0) / 4);
  const data = new Uint8Array(p.width * p.height);
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const i = (y * p.width + x) * 4;
    const distance = Math.max(Math.abs(p.data[i]! - bg[0]!), Math.abs(p.data[i + 1]! - bg[1]!), Math.abs(p.data[i + 2]! - bg[2]!));
    const on = s.mode === 'alpha' ? p.data[i + 3]! >= s.threshold
      : p.data[i + 3]! > 0 && distance > s.threshold;
    data[y * p.width + (s.mirror ? p.width - 1 - x : x)] = Number(s.invert ? !on : on);
  }
  if (s.fill) fillEnclosed(data, p.width, p.height);
  removeSpecks(data, p.width, p.height, s.speckSize ?? 0);
  let out: Mask = { width: p.width, height: p.height, data };
  if (s.flip) out = flipVertical(out);
  for (let k = 0; k < (s.turns ?? 0) % 4; k++) out = rotateClockwise(out);
  return out;
}
/** Map a point of the transformed mask back to the pixel it came from (inverse of mirror, flip and turns). */
export function sourcePoint(w: number, h: number, s: MaskSettings, x: number, y: number): [number, number] {
  const turns = (s.turns ?? 0) % 4, heights = [h];
  for (let k = 0; k < turns; k++) heights.push(k % 2 === 0 ? w : h);
  for (let k = turns; k > 0; k--) [x, y] = [y, heights[k - 1]! - 1 - x];
  if (s.flip) y = h - 1 - y;
  return [s.mirror ? w - 1 - x : x, y];
}

/** Flood border-connected background; enclosed areas become foreground only on request. */
function fillEnclosed(data: Uint8Array, width: number, height: number) {
  const outside = new Uint8Array(data.length), queue = new Uint32Array(data.length);
  let read = 0, write = 0;
  const visit = (i: number) => { if (!data[i] && !outside[i]) { outside[i] = 1; queue[write++] = i; } };
  for (let x = 0; x < width; x++) { visit(x); visit((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { visit(y * width); visit(y * width + width - 1); }
  while (read < write) {
    const i = queue[read++]!, x = i % width;
    if (x > 0) visit(i - 1); if (x + 1 < width) visit(i + 1);
    if (i >= width) visit(i - width); if (i + width < data.length) visit(i + width);
  }
  for (let i = 0; i < data.length; i++) if (!outside[i]) data[i] = 1;
}

/** Check dimensions before asking a browser decoder to allocate the full image. */
export function imageSize(bytes: Uint8Array): [number, number] { return readImageSize(bytes); }
export async function decodeImage(file: File): Promise<Pixels> {
  checkFile(file.size);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const [w, h] = readImageSize(bytes);
  checkSize(w, h);
  // Orientations 5 to 8 turn the image a quarter turn, so the upright size swaps the sides.
  const turned = sniffFormat(bytes) === 'jpeg' && readJpegOrientation(bytes) >= 5;
  const [width, height] = downscaleSize(turned ? h : w, turned ? w : h);
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
    try {
      const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('No 2D canvas.');
      ctx.drawImage(bitmap, 0, 0);
      return { width: canvas.width, height: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
    } finally { bitmap.close(); }
  } catch (cause) {
    console.error(cause);
    throw new InputError('decode-failed', 'Could not read this image. Try saving it again as PNG.');
  }
}
