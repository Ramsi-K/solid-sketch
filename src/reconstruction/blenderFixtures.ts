/**
 * Blender test shapes with all data imported up front, for tests and experiments.
 * The app pages do not import this file; they load one shape at a time (src/ui/examples.ts).
 */
import head from './fixtures-data/blender-head.json';
import crate from './fixtures-data/blender-crate.json';
import bottle from './fixtures-data/blender-bottle.json';
import torso from './fixtures-data/blender-torso.json';
import chair from './fixtures-data/blender-chair.json';
import mug from './fixtures-data/blender-mug.json';
import { insideFromData, masksFromData, type BlenderShapeData, type BlenderShapeName } from './blenderData';
import type { Mask } from './mask';

export { downsample, BLENDER_SHAPE_NAMES, type BlenderShapeData, type BlenderShapeName } from './blenderData';

export const BLENDER_SHAPES: Record<BlenderShapeName, BlenderShapeData> = {
  head: head as unknown as BlenderShapeData,
  torso: torso as unknown as BlenderShapeData,
  bottle: bottle as unknown as BlenderShapeData,
  mug: mug as unknown as BlenderShapeData,
  crate: crate as unknown as BlenderShapeData,
  chair: chair as unknown as BlenderShapeData,
};

export function blenderMasks(name: BlenderShapeName, size?: number): { front: Mask; side: Mask; top: Mask } {
  return masksFromData(BLENDER_SHAPES[name], size);
}

export function blenderInside(name: BlenderShapeName, x: number, y: number, z: number): boolean {
  return insideFromData(BLENDER_SHAPES[name], x, y, z);
}
