/** The Blender head (kept for the earlier Checkpoint C experiments). See blenderFixtures.ts. */
import { BLENDER_SHAPES, blenderInside, blenderMasks, downsample } from './blenderFixtures';
import type { Mask } from './mask';

export { downsample };
export const BLENDER_HEAD = BLENDER_SHAPES.head;

export function blenderHeadMasks(size?: number): { front: Mask; side: Mask; top: Mask } {
  return blenderMasks('head', size);
}

export function blenderHeadInside(x: number, y: number, z: number): boolean {
  return blenderInside('head', x, y, z);
}
