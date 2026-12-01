/**
 * The candidates of the baseline run (spec 6, Q1), built from the existing pure functions exactly as
 * src/workers/build.ts builds them, but keeping the occupancy or field so the volume can be scored.
 *   s0     Rounded shapes on (exponent 2) + Smoothing Medium (8 Taubin passes): the baseline to beat.
 *   blocks the strict hull with the voxel-face mesher, Rounded shapes off, no smoothing.
 *   smooth the Smooth (distance) surface.
 */
import { reconstructHull } from '../../src/reconstruction/hull';
import { reconstructSection } from '../../src/reconstruction/section';
import { extractSurfaceNets, reconstructSmooth } from '../../src/reconstruction/distance';
import { extractMarchingCubes } from '../../src/reconstruction/marchingCubes';
import { COMBINED_SMOOTHING, reconstructRound } from '../../src/reconstruction/roundField';
import { smoothedField, type FieldSmoothing } from '../../src/reconstruction/field';
import { buildMesh, type Mesh } from '../../src/reconstruction/mesh';
import { smoothMesh } from '../../src/reconstruction/smooth';
import { validateViews, type ValidatedViews } from '../../src/reconstruction/views';
import type { Mask } from '../../src/reconstruction/mask';
import type { Dims, Size } from '../../src/reconstruction/convention';

export type CandidateName = 's0' | 'blocks' | 'smooth';
export const CANDIDATE_LABEL: Record<CandidateName, string> = {
  s0: 'S0 Rounded shapes + Smoothing Medium',
  blocks: 'Blocks (strict hull)',
  smooth: 'Smooth (distance)',
};
export interface CandidateResult {
  readonly name: CandidateName;
  readonly mesh: Mesh;
  readonly size: Size;
  /** 1 where the candidate's volume contains the voxel center, index (j * nz + k) * nx + i. For the smooth surface, where its field is negative. */
  readonly occupancy: Uint8Array;
  readonly wallMs: number;
  readonly typedArrayBytes: number;
}
export function validatedViews(masks: { front: Mask; side: Mask; top: Mask }): ValidatedViews {
  return validateViews({ front: masks.front, side: { camera: 'left', mask: masks.side }, top: masks.top });
}
/**
 * Typed-array accounting. Counted: the occupancy or field, the mesh arrays, and the large working arrays of the
 * path (smoothMesh: offsets, neighbors, two position copies; distance: three per-view tables and the cell index).
 * Not counted: temporaries inside buildMesh. A lower bound on the peak, listed so a reader can check it.
 */
function smoothingBytes(mesh: Mesh): number {
  return 4 * (mesh.vertexCount + 1) * 2 + 4 * mesh.indices.length * 2 + 4 * mesh.positions.length * 2;
}
export function runCandidate(name: CandidateName, views: ValidatedViews, resolution: number): CandidateResult {
  const dims: Dims = { nx: resolution, ny: resolution, nz: resolution };
  const t0 = performance.now();
  if (name === 'smooth') {
    const r = reconstructSmooth(views, { dims });
    const wallMs = performance.now() - t0;
    const sx = resolution + 2;
    const occupancy = new Uint8Array(resolution ** 3);
    for (let j = 0; j < resolution; j++) for (let k = 0; k < resolution; k++) for (let i = 0; i < resolution; i++) {
      occupancy[(j * resolution + k) * resolution + i] = r.field[((k + 1) * sx + (j + 1)) * sx + (i + 1)]! < 0 ? 1 : 0;
    }
    const bytes = r.field.byteLength + 3 * 4 * sx * sx + 4 * (resolution + 1) ** 3 + r.mesh.positions.byteLength + r.mesh.indices.byteLength + occupancy.byteLength;
    return { name, mesh: r.mesh, size: r.size, occupancy, wallMs, typedArrayBytes: bytes };
  }
  const hull = name === 's0' ? reconstructSection(views, { dims, exponent: 2 }) : reconstructHull(views, { dims });
  const raw = buildMesh(hull.occupancy, dims, hull.size);
  const mesh = name === 's0' ? smoothMesh(raw, 8, hull.size, resolution) : raw;
  const wallMs = performance.now() - t0;
  const bytes = hull.occupancy.byteLength + raw.positions.byteLength + raw.indices.byteLength + (name === 's0' ? mesh.positions.byteLength + smoothingBytes(raw) : 0);
  return { name, mesh, size: hull.size, occupancy: hull.occupancy, wallMs, typedArrayBytes: bytes };
}

/**
 * S2 (spec 6, Q3): Rounded shapes on (exponent 2), rounded occupancy to a signed distance field, Gaussian field
 * smoothing, then the existing surface nets from distance.ts. Occupancy is where the smoothed field is negative.
 * Typed-array accounting adds the padded field, the 1 byte inside flags and the squared-distance working array
 * of signedDistance3D (both released before extraction), and the surface nets cell index.
 */
export interface S2Result extends Omit<CandidateResult, 'name'> {
  readonly name: 's2';
  readonly smoothing: FieldSmoothing;
  readonly sigmas: { readonly x: number; readonly y: number; readonly z: number };
}
export function runS2(views: ValidatedViews, resolution: number, smoothing: FieldSmoothing): S2Result {
  const dims: Dims = { nx: resolution, ny: resolution, nz: resolution };
  const t0 = performance.now();
  const hull = reconstructSection(views, { dims, exponent: 2 });
  const { field, sigmas } = smoothedField(hull.occupancy, dims, hull.size, smoothing);
  const mesh = extractSurfaceNets(field, dims, hull.size);
  const wallMs = performance.now() - t0;
  const sx = resolution + 2;
  const occupancy = new Uint8Array(resolution ** 3);
  for (let j = 0; j < resolution; j++) for (let k = 0; k < resolution; k++) for (let i = 0; i < resolution; i++) {
    occupancy[(j * resolution + k) * resolution + i] = field[((k + 1) * sx + (j + 1)) * sx + (i + 1)]! < 0 ? 1 : 0;
  }
  const padded = sx ** 3;
  const bytes = hull.occupancy.byteLength + field.byteLength + 4 * padded /* toOutside, transient */ + padded /* inside flags, transient */
    + 4 * (resolution + 1) ** 3 /* cell index */ + mesh.positions.byteLength + mesh.indices.byteLength + occupancy.byteLength;
  return { name: 's2', mesh, size: hull.size, occupancy, wallMs, typedArrayBytes: bytes, smoothing, sigmas };
}
/**
 * S1 (spec 6, Q3b): the same field as S2 (same rounded occupancy, same smoothing), extracted with marching cubes.
 * Occupancy is the same as S2's (where the field is negative). Typed-array accounting replaces the surface nets cell
 * index with the marching cubes case bytes and edge vertex table (3 Int32 per padded sample).
 */
export interface S1Result extends Omit<S2Result, 'name'> { readonly name: 's1' }
export function runS1(views: ValidatedViews, resolution: number, smoothing: FieldSmoothing): S1Result {
  const dims: Dims = { nx: resolution, ny: resolution, nz: resolution };
  const t0 = performance.now();
  const hull = reconstructSection(views, { dims, exponent: 2 });
  const { field, sigmas } = smoothedField(hull.occupancy, dims, hull.size, smoothing);
  const mesh = extractMarchingCubes(field, dims, hull.size);
  const wallMs = performance.now() - t0;
  const sx = resolution + 2;
  const occupancy = new Uint8Array(resolution ** 3);
  for (let j = 0; j < resolution; j++) for (let k = 0; k < resolution; k++) for (let i = 0; i < resolution; i++) {
    occupancy[(j * resolution + k) * resolution + i] = field[((k + 1) * sx + (j + 1)) * sx + (i + 1)]! < 0 ? 1 : 0;
  }
  const padded = sx ** 3;
  const bytes = hull.occupancy.byteLength + field.byteLength + 4 * padded /* toOutside, transient */ + padded /* inside flags, transient */
    + (resolution + 1) ** 3 /* case bytes */ + 12 * padded /* edge vertex table */ + mesh.positions.byteLength + mesh.indices.byteLength + occupancy.byteLength;
  return { name: 's1', mesh, size: hull.size, occupancy, wallMs, typedArrayBytes: bytes, smoothing, sigmas };
}
/**
 * S3 (spec 6, Q4): the continuous rounded field (roundField.ts) intersected with the strict hull field, optional light
 * field smoothing, then the existing surface nets. Occupancy is where the field is negative. Typed-array accounting:
 * the padded field and the three small per-view tables (counted as the table sizes), the working array of the
 * smoothing (none: the kernel pass is in place), and the surface nets cell index.
 */
export interface S3Result extends Omit<S2Result, 'name' | 'smoothing' | 'sigmas'> {
  readonly name: 's3';
  readonly smoothing: FieldSmoothing | null;
  readonly sigmas: { readonly x: number; readonly y: number; readonly z: number } | null;
}
export function runS3(views: ValidatedViews, resolution: number, smoothing: FieldSmoothing | null): S3Result {
  const dims: Dims = { nx: resolution, ny: resolution, nz: resolution };
  const t0 = performance.now();
  const r = reconstructRound(views, { dims, exponent: 2, ...(smoothing ? { smoothing } : {}) });
  const wallMs = performance.now() - t0;
  const sx = resolution + 2;
  const occupancy = new Uint8Array(resolution ** 3);
  for (let j = 0; j < resolution; j++) for (let k = 0; k < resolution; k++) for (let i = 0; i < resolution; i++) {
    occupancy[(j * resolution + k) * resolution + i] = r.field[((k + 1) * sx + (j + 1)) * sx + (i + 1)]! < 0 ? 1 : 0;
  }
  const bytes = r.field.byteLength + 3 * 4 * sx * sx + 4 * (resolution + 1) ** 3 + r.mesh.positions.byteLength + r.mesh.indices.byteLength + occupancy.byteLength;
  return { name: 's3', mesh: r.mesh, size: r.size, occupancy, wallMs, typedArrayBytes: bytes, smoothing, sigmas: r.sigmas };
}
/**
 * S4 (spec 6, Q5): the combined rounded pipeline as the app runs it: roundField (S3 continuous rounded field, strict hull
 * intersection), physical Gaussian smoothing 0.016, marching cubes, and optionally local depth (separated runs only).
 * Typed-array accounting: the padded field, the three small per-view tables, the marching cubes case bytes and its
 * edge vertex table (Int32, three per padded sample), and the mesh. The occupancy array is for scoring only and is
 * not counted in `appTypedArrayBytes`; `typedArrayBytes` adds it.
 */
export interface S4Result extends Omit<S3Result, 'name'> {
  readonly name: 's4';
  readonly localDepth: boolean;
  readonly appTypedArrayBytes: number;
}
export function runS4(views: ValidatedViews, resolution: number, localDepth: boolean): S4Result {
  const dims: Dims = { nx: resolution, ny: resolution, nz: resolution };
  const t0 = performance.now();
  const r = reconstructRound(views, { dims, exponent: 2, smoothing: COMBINED_SMOOTHING, extractor: 'mc', localDepth });
  const wallMs = performance.now() - t0;
  const sx = resolution + 2;
  const occupancy = new Uint8Array(resolution ** 3);
  for (let j = 0; j < resolution; j++) for (let k = 0; k < resolution; k++) for (let i = 0; i < resolution; i++) {
    occupancy[(j * resolution + k) * resolution + i] = r.field[((k + 1) * sx + (j + 1)) * sx + (i + 1)]! < 0 ? 1 : 0;
  }
  const app = r.field.byteLength + 3 * 4 * sx * sx + (resolution + 1) ** 3 + 12 * sx ** 3 + r.mesh.positions.byteLength + r.mesh.indices.byteLength;
  return { name: 's4', mesh: r.mesh, size: r.size, occupancy, wallMs, typedArrayBytes: app + occupancy.byteLength, appTypedArrayBytes: app, smoothing: COMBINED_SMOOTHING, sigmas: r.sigmas, localDepth };
}
