import { reconstructHull } from '../reconstruction/hull';
import { reconstructSection } from '../reconstruction/section';
import { buildMesh, type Mesh } from '../reconstruction/mesh';
import { validateViews } from '../reconstruction/views';
import type { Mask } from '../reconstruction/mask';
import type { Frame, Size, ViewName } from '../reconstruction/convention';
import { reconstructSmooth } from '../reconstruction/distance';
import { smoothMesh } from '../reconstruction/smooth';
import { COMBINED_SMOOTHING, reconstructRound } from '../reconstruction/roundField';
export interface BuildInput {
  masks: Partial<Record<ViewName, Mask>>; frames: Partial<Record<ViewName, Frame>>;
  resolution: number; twoView: boolean; rounded: boolean; depth?: number; smoothing: number;
  /** Default 'voxel' (voxel faces). 'smooth' is the distance surface; it ignores rounded and smoothing. */
  surface?: 'voxel' | 'smooth';
  /** With surface 'smooth' and rounded on: the rounded field path (continuous rounded field, physical smoothing 0.016, marching cubes). */
  localDepth?: boolean;
}
/** 'blocks' voxel faces, 'smooth' distance surface, 'rounded-field' the assumed rounded field surface. */
export type BuildPath = 'blocks' | 'smooth' | 'rounded-field';
export interface BuildOutput { mesh: Mesh; size: Size; views: readonly ViewName[]; warnings: readonly string[]; count: number; path: BuildPath; notes: readonly string[];
  /** What actually ran, for the result label. shape and smoothing apply to blocks, localDepth to rounded-field. */
  shape?: 'strict' | 'rounded'; smoothing?: number; localDepth?: boolean }
export function build(input: BuildInput): BuildOutput {
  if (![8,64,96,128].includes(input.resolution)) throw new Error('Unsupported resolution.');
  if (![0,3,8].includes(input.smoothing)) throw new Error('Unsupported smoothing level.');
  const views = validateViews({ front: input.masks.front, side: input.masks.side ? { camera: 'left', mask: input.masks.side } : undefined, ...(!input.twoView && input.masks.top ? { top: input.masks.top } : {}) }, { twoViewMode: input.twoView });
  const dims = { nx: input.resolution, ny: input.resolution, nz: input.resolution };
  const options = { dims, frames: input.frames, depth: input.depth };
  if (input.surface === 'smooth' && input.rounded) {
    const r = reconstructRound(views, { ...options, extractor: 'mc', smoothing: COMBINED_SMOOTHING, localDepth: !!input.localDepth });
    return { mesh: r.mesh, size: r.size, views: r.viewsUsed, warnings: r.warnings, count: r.count, path: 'rounded-field', notes: r.notes, localDepth: !!input.localDepth };
  }
  if (input.surface === 'smooth') {
    const smooth = reconstructSmooth(views, options);
    return { mesh: smooth.mesh, size: smooth.size, views: smooth.viewsUsed, warnings: smooth.warnings, count: smooth.count, path: 'smooth', notes: [] };
  }
  const hull = input.rounded ? reconstructSection(views, { ...options, exponent: 2 }) : reconstructHull(views, options);
  const raw = buildMesh(hull.occupancy, dims, hull.size);
  return { mesh: input.smoothing ? smoothMesh(raw, input.smoothing, hull.size, input.resolution) : raw, size: hull.size, views: hull.viewsUsed, warnings: hull.warnings, count: hull.count, path: 'blocks', notes: [], shape: input.rounded ? 'rounded' : 'strict', smoothing: input.smoothing };
}

const INVALID_REQUEST = 'The build request was not valid.';
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isMaskShape = (v: unknown): boolean => {
  if (!isObject(v)) return false;
  const { width, height, data } = v;
  return Number.isInteger(width) && Number.isInteger(height) && (width as number) > 0 && (height as number) > 0
    && (Array.isArray(data) || ArrayBuffer.isView(data)) && (data as ArrayLike<unknown>).length === (width as number) * (height as number);
};
/** Check an untrusted build request (from the worker message). Throws a named error; unknown extra fields are ignored. */
export function validateBuildInput(data: unknown): BuildInput {
  if (!isObject(data)) throw new Error(INVALID_REQUEST);
  const { masks, frames, resolution, smoothing, rounded, twoView, depth, surface } = data;
  if (!isObject(masks) || !isObject(frames)) throw new Error(INVALID_REQUEST);
  if (Object.values(masks).some((m) => m !== undefined && !isMaskShape(m))) throw new Error(INVALID_REQUEST);
  if (!Number.isInteger(resolution) || !Number.isInteger(smoothing)) throw new Error(INVALID_REQUEST);
  if (typeof rounded !== 'boolean' || typeof twoView !== 'boolean') throw new Error(INVALID_REQUEST);
  if (depth !== undefined && (typeof depth !== 'number' || !Number.isFinite(depth) || depth <= 0)) throw new Error(INVALID_REQUEST);
  if (surface !== undefined && surface !== 'voxel' && surface !== 'smooth') throw new Error(INVALID_REQUEST);
  return data as unknown as BuildInput;
}
