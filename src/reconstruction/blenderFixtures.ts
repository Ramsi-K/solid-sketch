/**
 * Blender test shapes with all data imported up front, for tests and experiments, including the true
 * shapes. The app pages do not import this file; they load one shape's views at a time (src/ui/examples.ts).
 */
import head from './fixtures-data/blender-head.json';
import crate from './fixtures-data/blender-crate.json';
import bottle from './fixtures-data/blender-bottle.json';
import torso from './fixtures-data/blender-torso.json';
import chair from './fixtures-data/blender-chair.json';
import mug from './fixtures-data/blender-mug.json';
import headTruth from './fixtures-data/blender-head-truth.json';
import crateTruth from './fixtures-data/blender-crate-truth.json';
import bottleTruth from './fixtures-data/blender-bottle-truth.json';
import torsoTruth from './fixtures-data/blender-torso-truth.json';
import chairTruth from './fixtures-data/blender-chair-truth.json';
import mugTruth from './fixtures-data/blender-mug-truth.json';
import { insideFromData, masksFromData, type BlenderShapeData, type BlenderShapeName, type BlenderTruthData } from './blenderData';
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

export const BLENDER_TRUTH: Record<BlenderShapeName, BlenderTruthData> = {
  head: headTruth as unknown as BlenderTruthData,
  torso: torsoTruth as unknown as BlenderTruthData,
  bottle: bottleTruth as unknown as BlenderTruthData,
  mug: mugTruth as unknown as BlenderTruthData,
  crate: crateTruth as unknown as BlenderTruthData,
  chair: chairTruth as unknown as BlenderTruthData,
};

export function blenderMasks(name: BlenderShapeName, size?: number): { front: Mask; side: Mask; top: Mask } {
  return masksFromData(BLENDER_SHAPES[name], size);
}

export function blenderInside(name: BlenderShapeName, x: number, y: number, z: number): boolean {
  return insideFromData(BLENDER_TRUTH[name], x, y, z);
}
