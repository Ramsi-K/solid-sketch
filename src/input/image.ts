import type { Mask } from '../reconstruction/mask';
export interface Pixels { width: number; height: number; data: Uint8ClampedArray }
export interface MaskSettings { mode: 'alpha' | 'background'; threshold: number; invert: boolean; mirror: boolean; fill?: boolean }
export function defaultSettings(p: Pixels): MaskSettings {
  let transparent = 0;
  for (let i = 3; i < p.data.length; i += 4) if (p.data[i]! < 128) transparent++;
  return { mode: transparent * 100 >= p.width * p.height ? 'alpha' : 'background', threshold: 128, invert: false, mirror: false };
}
export function extractMask(p: Pixels, s: MaskSettings): Mask {
  if (!Number.isInteger(p.width) || !Number.isInteger(p.height) || p.width < 1 || p.height < 1 ||
      p.width * p.height > 2048 ** 2 || p.data.length !== p.width * p.height * 4) throw new Error('Invalid image pixels.');
  if (!Number.isFinite(s.threshold) || s.threshold < 0 || s.threshold > 255) throw new Error('Invalid threshold.');
  const corners = [0, p.width - 1, (p.height - 1) * p.width, p.width * p.height - 1];
  const bg = [0, 1, 2].map(c => corners.reduce((v, i) => v + p.data[i * 4 + c]!, 0) / 4);
  const data = new Uint8Array(p.width * p.height);
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const i = (y * p.width + x) * 4;
    const distance = Math.max(Math.abs(p.data[i]! - bg[0]!), Math.abs(p.data[i + 1]! - bg[1]!), Math.abs(p.data[i + 2]! - bg[2]!));
    const on = s.mode === 'alpha' ? p.data[i + 3]! >= s.threshold
      : p.data[i + 3]! > 0 && distance > s.threshold;
    data[y * p.width + (s.mirror ? p.width - 1 - x : x)] = Number(s.invert ? !on : on);
  }
  if (s.fill) fillEnclosed(data, p.width, p.height);
  return { width: p.width, height: p.height, data };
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
export function imageSize(bytes: Uint8Array): [number, number] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && [137,80,78,71,13,10,26,10].every((b,i) => bytes[i] === b) &&
      String.fromCharCode(...bytes.slice(12,16)) === 'IHDR') return [v.getUint32(16), v.getUint32(20)];
  if (bytes[0] === 255 && bytes[1] === 216) {
    let i = 2;
    while (i < bytes.length) {
      if (bytes[i++] !== 255) throw new Error('Invalid JPEG header.');
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === 217 || marker === 218 || marker === undefined) break;
      if (marker === 1 || (marker >= 208 && marker <= 215)) continue;
      if (i + 2 > bytes.length) break;
      const length = v.getUint16(i);
      if (length < 2 || i + length > bytes.length) break;
      if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)) {
        if (length < 8) break;
        return [v.getUint16(i + 5), v.getUint16(i + 3)];
      }
      i += length;
    }
  }
  throw new Error('Choose a valid PNG or JPEG image.');
}
export async function decodeImage(file: File): Promise<Pixels> {
  if (file.size > 20 * 1024 ** 2) throw new Error('Image exceeds 20 MiB.');
  const [w, h] = imageSize(new Uint8Array(await file.arrayBuffer()));
  if (w < 1 || h < 1 || w > 8192 || h > 8192) throw new Error('Image dimensions must be between 1 and 8192 pixels.');
  const ratio = Math.min(1, 2048 / Math.max(w, h));
  const width = Math.max(1, Math.round(w * ratio)), height = Math.max(1, Math.round(h * ratio));
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
  try {
    const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Cannot read this image in your browser.');
    ctx.drawImage(bitmap, 0, 0);
    return { width: canvas.width, height: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
  } finally { bitmap.close(); }
}

