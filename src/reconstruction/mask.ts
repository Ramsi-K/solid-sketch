/** Boolean silhouette masks, validation, transforms and procedural generators (R3). */
import { ReconstructionError } from './errors';
import type { Frame } from './convention';

export interface Mask {
  readonly width: number;
  readonly height: number;
  /** width * height values, row-major from the top-left. Nonzero means inside. */
  readonly data: Uint8Array;
}

/** Validate untrusted input and return a normalized mask. Throws a ReconstructionError that names the field. */
export function validateMask(raw: { width: unknown; height: unknown; data: unknown }, name = 'mask'): Mask {
  for (const field of ['width', 'height'] as const) {
    const v = raw[field];
    if (typeof v !== 'number' || !Number.isFinite(v) || !Number.isInteger(v) || v <= 0) {
      throw new ReconstructionError(
        'invalid-mask-size',
        `${name}.${field} must be a positive integer, got ${String(v)}.`,
        `${name}.${field}`,
      );
    }
  }
  const width = raw.width as number;
  const height = raw.height as number;
  const data = raw.data as ArrayLike<unknown>;
  if (!Array.isArray(data) && !ArrayBuffer.isView(data)) {
    throw new ReconstructionError('invalid-mask-data', `${name}.data must be an array or a typed array.`, `${name}.data`);
  }
  if (data.length !== width * height) {
    throw new ReconstructionError(
      'mask-length-mismatch',
      `${name}.data has ${data.length} values but width ${width} x height ${height} = ${width * height}.`,
      `${name}.data`,
    );
  }
  const out = new Uint8Array(width * height);
  let any = false;
  for (let n = 0; n < out.length; n++) {
    const on = Boolean(data[n]);
    out[n] = on ? 1 : 0;
    if (on) any = true;
  }
  if (!any) {
    throw new ReconstructionError('empty-mask', `${name} has no pixels inside the silhouette.`, name);
  }
  return { width, height, data: out };
}

export function pixelAt(mask: Mask, col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= mask.width || row >= mask.height) return false;
  return mask.data[row * mask.width + col] === 1;
}

export function countPixels(mask: Mask): number {
  let n = 0;
  for (let i = 0; i < mask.data.length; i++) n += mask.data[i]!;
  return n;
}

/** Tight bounding box of the true pixels, as a Frame. */
export function tightFrame(mask: Mask): Frame {
  let x0 = mask.width;
  let y0 = mask.height;
  let x1 = -1;
  let y1 = -1;
  for (let r = 0; r < mask.height; r++) {
    for (let c = 0; c < mask.width; c++) {
      if (mask.data[r * mask.width + c] === 1) {
        if (c < x0) x0 = c;
        if (c > x1) x1 = c;
        if (r < y0) y0 = r;
        if (r > y1) y1 = r;
      }
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function mirrorHorizontal(mask: Mask): Mask {
  const data = new Uint8Array(mask.data.length);
  for (let r = 0; r < mask.height; r++) {
    for (let c = 0; c < mask.width; c++) {
      data[r * mask.width + c] = mask.data[r * mask.width + (mask.width - 1 - c)]!;
    }
  }
  return { width: mask.width, height: mask.height, data };
}

export function flipVertical(mask: Mask): Mask {
  const data = new Uint8Array(mask.data.length);
  for (let r = 0; r < mask.height; r++) {
    for (let c = 0; c < mask.width; c++) {
      data[r * mask.width + c] = mask.data[(mask.height - 1 - r) * mask.width + c]!;
    }
  }
  return { width: mask.width, height: mask.height, data };
}

/** Turn a mask 90 degrees clockwise; width and height swap. */
export function rotateClockwise(mask: Mask): Mask {
  const data = new Uint8Array(mask.data.length);
  for (let r = 0; r < mask.height; r++) {
    for (let c = 0; c < mask.width; c++) {
      data[c * mask.height + (mask.height - 1 - r)] = mask.data[r * mask.width + c]!;
    }
  }
  return { width: mask.height, height: mask.width, data };
}
export function masksEqual(a: Mask, b: Mask): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) return false;
  return true;
}

// ---- Procedural generators. Shapes use pixel units; a pixel is inside when its center is inside.

export type Shape =
  | { readonly kind: 'rect'; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }
  | { readonly kind: 'ellipse'; readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }
  | { readonly kind: 'polygon'; readonly points: ReadonlyArray<readonly [number, number]> };

export const rect = (x0: number, y0: number, x1: number, y1: number): Shape => ({ kind: 'rect', x0, y0, x1, y1 });
export const ellipse = (cx: number, cy: number, rx: number, ry: number): Shape => ({ kind: 'ellipse', cx, cy, rx, ry });
export const polygon = (points: ReadonlyArray<readonly [number, number]>): Shape => ({ kind: 'polygon', points });

function inside(shape: Shape, px: number, py: number): boolean {
  switch (shape.kind) {
    case 'rect':
      return px >= shape.x0 && px < shape.x1 && py >= shape.y0 && py < shape.y1;
    case 'ellipse': {
      const dx = (px - shape.cx) / shape.rx;
      const dy = (py - shape.cy) / shape.ry;
      return dx * dx + dy * dy <= 1;
    }
    case 'polygon': {
      let on = false;
      const p = shape.points;
      for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
        const [xa, ya] = p[a]!;
        const [xb, yb] = p[b]!;
        if (ya > py !== yb > py && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) on = !on;
      }
      return on;
    }
  }
}

/** Union of shapes rendered into a width x height mask. */
export function renderShapes(width: number, height: number, shapes: readonly Shape[]): Mask {
  const data = new Uint8Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const px = c + 0.5;
      const py = r + 0.5;
      if (shapes.some((s) => inside(s, px, py))) data[r * width + c] = 1;
    }
  }
  return validateMask({ width, height, data }, 'generated mask');
}

/** Scale a list of shapes defined in 0..1 fractions of the image to pixel units. */
export function scaleShapes(shapes: readonly Shape[], width: number, height: number): Shape[] {
  return shapes.map((s) => {
    switch (s.kind) {
      case 'rect':
        return rect(s.x0 * width, s.y0 * height, s.x1 * width, s.y1 * height);
      case 'ellipse':
        return ellipse(s.cx * width, s.cy * height, s.rx * width, s.ry * height);
      case 'polygon':
        return polygon(s.points.map(([x, y]) => [x * width, y * height] as const));
    }
  });
}
