import { InputError } from './errors';
export const MAX_FILE_BYTES = 20 * 1024 ** 2;
export const MAX_LONG_SIDE_PX = 8192;
export const MIN_SHORT_SIDE_PX = 16;
export const WORKING_SIZE_PX = 2048;
export const SMALL_DRAWING_PX = 64;
export function checkFile(size: number): void {
  if (!Number.isFinite(size) || size <= 0) throw new InputError('empty-file', 'This file is empty.');
  if (size > MAX_FILE_BYTES) throw new InputError('file-too-large', 'Image exceeds 20 MiB.');
}
export function checkSize(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new InputError('corrupt-header', 'This image header is damaged.');
  if (Math.max(width, height) > MAX_LONG_SIDE_PX) throw new InputError('image-too-large', `The long side must be at most ${MAX_LONG_SIDE_PX} pixels.`);
  if (Math.min(width, height) < MIN_SHORT_SIDE_PX) throw new InputError('image-too-small', `The short side must be at least ${MIN_SHORT_SIDE_PX} pixels.`);
}
/** Images with a shorter long side are enlarged (smooth interpolation) to this before thresholding. */
export const ENLARGE_TO_PX = 1024;
/** A mask covering at least this share of the image gets the almost-full warning (R6.5). */
export const ALMOST_FULL_SHARE = 0.95;
