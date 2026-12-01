import { reconstructHull } from '../reconstruction/hull';
import { reconstructSection } from '../reconstruction/section';
import { buildMesh, type Mesh } from '../reconstruction/mesh';
import { validateViews } from '../reconstruction/views';
import type { Mask } from '../reconstruction/mask';
import type { Frame, Size, ViewName } from '../reconstruction/convention';
import { reconstructSmooth } from '../reconstruction/distance';
import { smoothMesh } from '../reconstruction/smooth';
export interface BuildInput {
  masks: Partial<Record<ViewName, Mask>>; frames: Partial<Record<ViewName, Frame>>;
  resolution: number; twoView: boolean; rounded: boolean; depth?: number; smoothing: number;
  /** Default 'voxel' (voxel faces). 'smooth' is the distance surface; it ignores rounded and smoothing. */
  surface?: 'voxel' | 'smooth';
}
export interface BuildOutput { mesh: Mesh; size: Size; views: readonly ViewName[]; warnings: readonly string[]; count: number }
export function build(input: BuildInput): BuildOutput {
  if (![8,64,96,128].includes(input.resolution)) throw new Error('Unsupported resolution.');
  if (![0,3,8].includes(input.smoothing)) throw new Error('Unsupported smoothing level.');
  const views = validateViews({ front: input.masks.front, side: input.masks.side ? { camera: 'left', mask: input.masks.side } : undefined, ...(!input.twoView && input.masks.top ? { top: input.masks.top } : {}) }, { twoViewMode: input.twoView });
  const dims = { nx: input.resolution, ny: input.resolution, nz: input.resolution };
  const options = { dims, frames: input.frames, depth: input.depth };
  if (input.surface === 'smooth') {
    const smooth = reconstructSmooth(views, options);
    return { mesh: smooth.mesh, size: smooth.size, views: smooth.viewsUsed, warnings: smooth.warnings, count: smooth.count };
  }
  const hull = input.rounded ? reconstructSection(views, { ...options, exponent: 2 }) : reconstructHull(views, options);
  const raw = buildMesh(hull.occupancy, dims, hull.size);
  return { mesh: input.smoothing ? smoothMesh(raw, input.smoothing, hull.size, input.resolution) : raw, size: hull.size, views: hull.viewsUsed, warnings: hull.warnings, count: hull.count };
}

