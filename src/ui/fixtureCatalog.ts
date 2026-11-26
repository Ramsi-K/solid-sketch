import { reconstructHull, type HullResult } from '../reconstruction/hull';
import { cubeMasks, headMasks, steppedMasks } from '../reconstruction/fixtures';
import { validateViews, type ValidatedViews } from '../reconstruction/views';
import type { Dims } from '../reconstruction/convention';
import type { Mask } from '../reconstruction/mask';

export type FixtureId = 'head' | 'stepped-2' | 'stepped-3' | 'cube';

export interface LoadedFixture {
  readonly id: FixtureId;
  readonly label: string;
  readonly description: string;
  /** A limitation of this example that the page keeps visible. */
  readonly limitation?: string;
  readonly masks: { readonly front: Mask; readonly side: Mask; readonly top?: Mask };
  readonly result: HullResult;
  readonly views: ValidatedViews;
  readonly dims: Dims;
}

export const FIXTURES: ReadonlyArray<{ id: FixtureId; label: string; tip: string }> = [
  { id: 'head', label: 'Head', tip: 'Head: load the head from front and side drawings.' },
  { id: 'stepped-2', label: 'Steps, 2 views', tip: 'Steps, 2 views: front and side only.' },
  { id: 'stepped-3', label: 'Steps, 3 views', tip: 'Steps, 3 views: front, side and top.' },
  { id: 'cube', label: 'Cube', tip: 'Cube: a plain block from three full squares.' },
];

/** Grid sizes the pages offer for the head. The stepped fixture and the cube are fixed at 8. */
export const HEAD_RESOLUTIONS = [64, 96, 128] as const;
export type HeadResolution = (typeof HEAD_RESOLUTIONS)[number];

const SMALL_DIMS: Dims = { nx: 8, ny: 8, nz: 8 };

export function loadFixture(id: FixtureId, headResolution: HeadResolution = 64): LoadedFixture {
  switch (id) {
    case 'head': {
      const n = headResolution;
      const dims: Dims = { nx: n, ny: n, nz: n };
      const m = headMasks();
      const views = validateViews({ front: m.front, side: { camera: 'left', mask: m.side } });
      return {
        id,
        label: 'Head',
        description: 'A head from a front and a left-side silhouette. No top view.',
        limitation:
          'Known limit with front and side only: the nose is as wide as the head at nose height. ' +
          'The side view gives its depth and the front view gives its width, so the two combine into a wide ledge across the face.',
        masks: m,
        result: reconstructHull(views, { dims }),
        views,
        dims,
      };
    }
    case 'stepped-2':
    case 'stepped-3': {
      const m = steppedMasks();
      const three = id === 'stepped-3';
      const views = validateViews({
        front: m.front,
        side: { camera: 'left', mask: m.side },
        ...(three ? { top: m.top } : {}),
      });
      return {
        id,
        label: three ? 'Steps, 3 views' : 'Steps, 2 views',
        description: three
          ? 'A staircase with an L-shaped side step and a notched top. Three views.'
          : 'A staircase with an L-shaped side step. Front and side only.',
        masks: three ? m : { front: m.front, side: m.side },
        result: reconstructHull(views, { dims: SMALL_DIMS }),
        views,
        dims: SMALL_DIMS,
      };
    }
    case 'cube': {
      const m = cubeMasks();
      const views = validateViews({ front: m.front, side: { camera: 'left', mask: m.side }, top: m.top });
      return {
        id,
        label: 'Cube',
        description: 'Three full squares make a solid block.',
        masks: m,
        result: reconstructHull(views, { dims: SMALL_DIMS }),
        views,
        dims: SMALL_DIMS,
      };
    }
  }
}
