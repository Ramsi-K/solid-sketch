/** View-set validation, side-view canonicalization and the opposite-side check (R3). */
import { ReconstructionError } from './errors';
import { mirrorHorizontal, tightFrame, validateMask } from './mask';
import type { Mask } from './mask';

/** The character's left side is seen from +X (canonical); the right side from -X. */
export type SideCamera = 'left' | 'right';

export interface RawMask {
  width: unknown;
  height: unknown;
  data: unknown;
}

export interface ViewSetInput {
  front?: RawMask;
  side?: { camera: unknown; mask: RawMask };
  top?: RawMask;
  oppositeSide?: RawMask;
}

export interface ValidatedViews {
  readonly front: Mask;
  /** Side mask in canonical orientation (left-side view, camera at +X). */
  readonly side: Mask;
  readonly top?: Mask;
  readonly warnings: readonly string[];
}

export const OPPOSITE_MISMATCH_THRESHOLD = 0.02;

export function toCanonicalSide(mask: Mask, camera: SideCamera): Mask {
  return camera === 'left' ? mask : mirrorHorizontal(mask);
}

/** Crop to the tight box and resample to n x n (nearest), for comparing masks of different sizes. */
function normalized(mask: Mask, n: number): Uint8Array {
  const f = tightFrame(mask);
  const out = new Uint8Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const sc = f.x + Math.floor(((2 * c + 1) * f.w) / (2 * n));
      const sr = f.y + Math.floor(((2 * r + 1) * f.h) / (2 * n));
      out[r * n + c] = mask.data[sr * mask.width + sc]!;
    }
  }
  return out;
}

/** Fraction of differing pixels between two side masks after both are in canonical orientation. */
export function sideMismatchFraction(a: Mask, b: Mask, n = 64): number {
  const na = normalized(a, n);
  const nb = normalized(b, n);
  let diff = 0;
  for (let i = 0; i < na.length; i++) if (na[i] !== nb[i]) diff++;
  return diff / na.length;
}

export interface ViewOptions {
  /**
   * Accept front and side without a top view. Off by default: the normal path needs all three
   * views, because front and side alone overestimate the shape (Checkpoint C).
   */
  readonly twoViewMode?: boolean;
}

export function validateViews(input: ViewSetInput, options: ViewOptions = {}): ValidatedViews {
  if (!input.front) {
    throw new ReconstructionError(
      'missing-view',
      'A front view is required. Supply a front silhouette.',
      'front',
    );
  }
  if (!input.side) {
    throw new ReconstructionError(
      'missing-view',
      'A side view is required. Supply a left-side or right-side silhouette.',
      'side',
    );
  }
  if (!input.top && !options.twoViewMode) {
    throw new ReconstructionError(
      'missing-view',
      'A top view is required. Supply a top silhouette, or turn on two-view mode to use front and side only ' +
        '(the result will be too big, and narrow parts become strips).',
      'top',
    );
  }
  const camera = input.side.camera;
  if (camera !== 'left' && camera !== 'right') {
    throw new ReconstructionError(
      'invalid-view',
      `side.camera must be 'left' or 'right', got ${String(camera)}.`,
      'side.camera',
    );
  }
  const front = validateMask(input.front, 'front');
  const side = toCanonicalSide(validateMask(input.side.mask, 'side'), camera);
  const top = input.top ? validateMask(input.top, 'top') : undefined;
  const warnings: string[] = [];
  if (input.oppositeSide) {
    const opposite = validateMask(input.oppositeSide, 'oppositeSide');
    // The opposite side faces the other way. Mirror it into canonical orientation first.
    const frac = sideMismatchFraction(side, mirrorHorizontal(opposite));
    if (frac > OPPOSITE_MISMATCH_THRESHOLD) {
      warnings.push(
        `The opposite side view differs from the main side view in ${(frac * 100).toFixed(1)}% of pixels. ` +
          'Only the main side view is used.',
      );
    }
  }
  return { front, side, ...(top ? { top } : {}), warnings };
}

export type ViewListName = 'front' | 'top' | 'left' | 'right';

/**
 * Convert a flat list of named views to a ViewSetInput. Rejects unknown names and duplicates.
 * When both left and right are supplied, `main` must say which one drives the shape.
 */
export function parseViewList(
  list: ReadonlyArray<{ view: string; mask: RawMask }>,
  main?: SideCamera,
): ViewSetInput {
  const seen = new Map<string, RawMask>();
  for (const { view, mask } of list) {
    if (
      view !== 'front' &&
      view !== 'top' &&
      view !== 'left' &&
      view !== 'right'
    ) {
      throw new ReconstructionError(
        'invalid-view',
        `Unknown view name '${view}'.`,
        view,
      );
    }
    if (seen.has(view)) {
      throw new ReconstructionError(
        'duplicate-view',
        `The view '${view}' was supplied more than once.`,
        view,
      );
    }
    seen.set(view, mask);
  }
  const out: ViewSetInput = {};
  const front = seen.get('front');
  const top = seen.get('top');
  if (front) out.front = front;
  if (top) out.top = top;
  const left = seen.get('left');
  const right = seen.get('right');
  if (left && right) {
    if (main !== 'left' && main !== 'right') {
      throw new ReconstructionError(
        'ambiguous-side',
        "Both 'left' and 'right' views were supplied. Say which one is the main side view.",
        'side',
      );
    }
    out.side = { camera: main, mask: main === 'left' ? left : right };
    out.oppositeSide = main === 'left' ? right : left;
  } else if (left) {
    out.side = { camera: 'left', mask: left };
  } else if (right) {
    out.side = { camera: 'right', mask: right };
  }
  return out;
}
