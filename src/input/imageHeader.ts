import { InputError } from './errors';
export type ImageFormat = 'png' | 'jpeg';
const PNG = [137, 80, 78, 71, 13, 10, 26, 10];
const corrupt = () => new InputError('corrupt-header', 'This image header is damaged.');
export function sniffFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length >= 8 && PNG.every((b, i) => bytes[i] === b)) return 'png';
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpeg';
  return null;
}
/** Read [width, height] from the header only. Throws InputError and nothing else. */
export function readImageSize(bytes: Uint8Array): [number, number] {
  const format = sniffFormat(bytes);
  if (!format) throw new InputError('unsupported-type', 'Use a PNG or JPEG file.');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (format === 'png') {
    if (bytes.length < 24 || bytes[12] !== 73 || bytes[13] !== 72 || bytes[14] !== 68 || bytes[15] !== 82) throw corrupt();
    return [v.getUint32(16), v.getUint32(20)];
  }
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i++] !== 255) throw corrupt();
    while (bytes[i] === 255) i++;
    const marker = bytes[i++];
    if (marker === undefined || marker === 218 || marker === 217) break;
    if (marker === 1 || (marker >= 208 && marker <= 216)) continue;
    if (i + 2 > bytes.length) break;
    const length = v.getUint16(i);
    if (length < 2 || i + length > bytes.length) break;
    if (marker >= 192 && marker <= 207 && marker !== 196 && marker !== 200 && marker !== 204) {
      if (length < 8) break;
      return [v.getUint16(i + 5), v.getUint16(i + 3)];
    }
    i += length;
  }
  throw corrupt();
}

/** EXIF orientation (1 to 8) of a JPEG, or 1 when absent or unreadable. Never throws. */
export function readJpegOrientation(bytes: Uint8Array): number {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 <= bytes.length && bytes[i] === 0xff) {
    const marker = bytes[i + 1]!;
    if (marker === 0xda || marker === 0xd9) break;
    const len = (bytes[i + 2]! << 8) | bytes[i + 3]!;
    if (len < 2) break;
    if (marker === 0xe1 && len >= 16 && i + 4 + 14 <= bytes.length && String.fromCharCode(...bytes.subarray(i + 4, i + 8)) === 'Exif') {
      const t = i + 10;
      const little = bytes[t] === 0x49;
      const u16 = (p: number) => (p + 2 <= bytes.length ? (little ? bytes[p]! | (bytes[p + 1]! << 8) : (bytes[p]! << 8) | bytes[p + 1]!) : -1);
      const u32 = (p: number) => (p + 4 <= bytes.length ? (u16(little ? p + 2 : p) * 65536 + u16(little ? p : p + 2)) : -1);
      const ifd = t + u32(t + 4);
      const count = u16(ifd);
      for (let k = 0; k < count; k++) {
        const e = ifd + 2 + k * 12;
        if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 1; }
      }
      return 1;
    }
    i += 2 + len;
  }
  return 1;
}
