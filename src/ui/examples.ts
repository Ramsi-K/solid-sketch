/**
 * Built-in examples for the preview pages, and the one function both pages use to reconstruct them.
 * Blender shapes are loaded with a dynamic import when picked, so their data is not in the first load.
 */
import { reconstructHull, type HullResult } from '../reconstruction/hull';
import { reconstructSection, type SectionResult } from '../reconstruction/section';
import { buildMesh, type Mesh } from '../reconstruction/mesh';
import { cubeMasks, steppedMasks } from '../reconstruction/fixtures';
import { validateViews } from '../reconstruction/views';
import { masksFromData, type BlenderShapeData, type BlenderShapeName } from '../reconstruction/blenderData';
import type { Dims } from '../reconstruction/convention';
import type { Mask } from '../reconstruction/mask';

export type ExampleId = BlenderShapeName | 'steps' | 'cube';

export interface ExampleInfo {
  readonly id: ExampleId;
  readonly label: string;
  readonly tip: string;
  readonly description: string;
  /** Grid sizes offered for this example. */
  readonly grids: readonly number[];
}

const BLENDER_GRIDS = [64, 96, 128] as const;

export const EXAMPLES: readonly ExampleInfo[] = [
  { id: 'head', label: 'Head', tip: 'Head: a simple head made in Blender.', description: 'A head made from overlapping shapes in Blender: skull, jaw, ears, nose and neck.', grids: BLENDER_GRIDS },
  { id: 'torso', label: 'Torso', tip: 'Torso: a body with arms beside it.', description: 'A torso with arms hanging beside the body, made in Blender.', grids: BLENDER_GRIDS },
  { id: 'bottle', label: 'Bottle', tip: 'Bottle: a round upright object.', description: 'A bottle: round slices from bottom to top, made in Blender.', grids: BLENDER_GRIDS },
  { id: 'mug', label: 'Mug', tip: 'Mug: a cup with a handle.', description: 'A mug with a handle. The side view shows the hole in the handle.', grids: BLENDER_GRIDS },
  { id: 'crate', label: 'Crate', tip: 'Crate: a plain box.', description: 'A box. The drawings describe it exactly.', grids: BLENDER_GRIDS },
  { id: 'chair', label: 'Chair', tip: 'Chair: a seat, a back and four legs.', description: 'A chair with legs at the corners, made in Blender.', grids: BLENDER_GRIDS },
  { id: 'steps', label: 'Steps', tip: 'Steps: a test staircase with a step and a notch.', description: 'A test staircase: a stair from the front, an L-step from the side, a notch from the top.', grids: [8] },
  { id: 'cube', label: 'Cube', tip: 'Cube: three full squares.', description: 'Three full squares make a solid block.', grids: [8] },
];

export interface ExampleMasks {
  readonly front: Mask;
  readonly side: Mask;
  readonly top: Mask;
}

const BLENDER_LOADERS: Record<BlenderShapeName, () => Promise<{ default: unknown }>> = {
  head: () => import('../reconstruction/fixtures-data/blender-head.json'),
  torso: () => import('../reconstruction/fixtures-data/blender-torso.json'),
  bottle: () => import('../reconstruction/fixtures-data/blender-bottle.json'),
  mug: () => import('../reconstruction/fixtures-data/blender-mug.json'),
  crate: () => import('../reconstruction/fixtures-data/blender-crate.json'),
  chair: () => import('../reconstruction/fixtures-data/blender-chair.json'),
};

/** Masks for an example. Blender shapes are loaded on demand. */
export async function loadExample(id: ExampleId): Promise<ExampleMasks> {
  if (id === 'steps') return steppedMasks();
  if (id === 'cube') return cubeMasks();
  const mod = await BLENDER_LOADERS[id]();
  return masksFromData(mod.default as BlenderShapeData);
}

export interface RunOptions {
  readonly grid: number;
  /** Use front and side only. Shows the two-view warning. */
  readonly twoViewMode: boolean;
  /** The Rounded shapes switch. */
  readonly rounded: boolean;
  readonly exponent?: number;
}

export interface RunResult {
  readonly result: HullResult | SectionResult;
  readonly mesh: Mesh;
  readonly dims: Dims;
}

/** Strict hull, or the assumed round section when the switch is on; then the mesh. */
export function runExample(masks: ExampleMasks, opts: RunOptions): RunResult {
  const views = validateViews(
    opts.twoViewMode
      ? { front: masks.front, side: { camera: 'left', mask: masks.side } }
      : { front: masks.front, side: { camera: 'left', mask: masks.side }, top: masks.top },
    { twoViewMode: opts.twoViewMode },
  );
  const dims: Dims = { nx: opts.grid, ny: opts.grid, nz: opts.grid };
  const result = opts.rounded
    ? reconstructSection(views, { dims, exponent: opts.exponent ?? ROUNDED_DEFAULT_EXPONENT })
    : reconstructHull(views, { dims });
  return { result, mesh: buildMesh(result.occupancy, result.dims, result.size), dims };
}

export const ROUNDED_DEFAULT_EXPONENT = 2;

export const ROUNDED_TIP =
  'Rounded shapes: round each slice into an oval. Helps characters and round objects; cuts away parts of boxy objects.';
export const TWO_VIEW_TIP = 'Two-view mode: use front and side only, without the top view.';
