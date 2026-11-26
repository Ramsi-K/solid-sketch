/**
 * Wavefront OBJ export (R9). Pure: no DOM, no network.
 *
 * The file is produced as a list of text chunks ("parts") so the browser can hand them straight to
 * `new Blob(parts)` without first joining one large string (design section 9: the join would hold the
 * text twice). Axes are the app's convention: +X right, +Y up, +Z toward the viewer. No conversion is
 * applied; the Blender importer's default axis settings (Forward -Z, Up Y) map it to Blender's Z-up.
 */
import type { Mesh } from '../reconstruction/mesh';

export interface ObjMeta {
  /** Overall height H in model units (the scale of the export). */
  readonly height: number;
  /** Short description of what was reconstructed, for example "strict hull, front + side". */
  readonly source?: string;
}

/** Lines per chunk. Large enough to keep the part count small, small enough to keep each part short. */
export const LINES_PER_PART = 20_000;

/**
 * Fixed-point number with at most 6 decimals, no exponent, no trailing zeros, and no "-0".
 * Values at or above 1e15 in size are rejected.
 * OBJ readers all accept this form.
 */
export function formatNumber(x: number): string {
  if (!Number.isFinite(x)) throw new RangeError(`cannot write a non-finite coordinate (${x}) to OBJ`);
  // toFixed switches to exponent notation at 1e21; real coordinates are tiny compared with this.
  if (Math.abs(x) >= 1e15) throw new RangeError(`coordinate ${x} is too large to write to OBJ`);
  let s = x.toFixed(6);
  if (s.indexOf('.') >= 0) {
    let end = s.length;
    while (s.charCodeAt(end - 1) === 48) end--; // '0'
    if (s.charCodeAt(end - 1) === 46) end--; // '.'
    s = s.slice(0, end);
  }
  return s === '-0' ? '0' : s;
}

/**
 * Make text safe for one OBJ comment line: every line or paragraph separator (CR, LF, NEL, VT, FF,
 * U+2028, U+2029) and every other control character becomes a space.
 */
export function sanitizeComment(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim();
}

export function objHeader(mesh: Mesh, meta: ObjMeta): string {
  const lines = [
    '# Solid Sketch OBJ export',
    '# Axes: +X right, +Y up, +Z toward the viewer (the front of the model faces +Z). Y-up.',
    `# Units: model units with no physical unit. Overall height = ${formatNumber(meta.height)}.`,
    '# Blender: File > Import > Wavefront (.obj) with Forward -Z and Up Y (the defaults) gives Z-up with the front facing -Y.',
    ...(meta.source ? [`# Source: ${sanitizeComment(meta.source)}`] : []),
    `# Vertices: ${mesh.vertexCount}. Triangles: ${mesh.triangleCount}.`,
    'o solid_sketch',
    's off',
  ];
  return lines.join('\n') + '\n';
}

/** OBJ text as chunks. Deterministic: the same mesh and meta give identical parts. */
export function objParts(mesh: Mesh, meta: ObjMeta): string[] {
  const parts: string[] = [objHeader(mesh, meta)];
  const p = mesh.positions;
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) parts.push(buf.join(''));
    buf = [];
  };
  for (let v = 0; v < mesh.vertexCount; v++) {
    const o = 3 * v;
    buf.push(`v ${formatNumber(p[o]!)} ${formatNumber(p[o + 1]!)} ${formatNumber(p[o + 2]!)}\n`);
    if (buf.length === LINES_PER_PART) flush();
  }
  flush();
  const idx = mesh.indices;
  for (let t = 0; t < mesh.triangleCount; t++) {
    const o = 3 * t;
    buf.push(`f ${idx[o]! + 1} ${idx[o + 1]! + 1} ${idx[o + 2]! + 1}\n`);
    if (buf.length === LINES_PER_PART) flush();
  }
  flush();
  return parts;
}

/** Whole OBJ text as one string. For tests and small meshes; the app uses objParts. */
export function objText(mesh: Mesh, meta: ObjMeta): string {
  return objParts(mesh, meta).join('');
}

export const OBJ_MIME = 'model/obj';
