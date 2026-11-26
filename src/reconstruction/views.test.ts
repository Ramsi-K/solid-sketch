import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ReconstructionError } from './errors';
import { masksEqual, mirrorHorizontal, rect, renderShapes, validateMask, flipVertical } from './mask';
import {
  OPPOSITE_MISMATCH_THRESHOLD,
  parseViewList,
  sideMismatchFraction,
  validateViews,
  type RawMask,
  type ViewSetInput,
} from './views';
import { validateDims } from './validate';

const thrown = (fn: () => unknown): ReconstructionError => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ReconstructionError);
    return e as ReconstructionError;
  }
  throw new Error('expected an error but none was thrown');
};

// An asymmetric 8x8 mask: an L shape (left column plus bottom row).
const L = renderShapes(8, 8, [rect(0, 0, 3, 8), rect(0, 5, 8, 8)]);
const raw = (m: { width: number; height: number; data: Uint8Array }): RawMask => m;
const full = renderShapes(8, 8, [rect(0, 0, 8, 8)]);

describe('required views', () => {
  it('rejects a missing front view and names it', () => {
    const err = thrown(() => validateViews({ side: { camera: 'left', mask: raw(L) } }, { twoViewMode: true }));
    expect(err.field).toBe('front');
    expect(err.message).toMatch(/front/i);
  });

  it('rejects a missing side view and names it', () => {
    expect(thrown(() => validateViews({ front: raw(L) }, { twoViewMode: true })).field).toBe('side');
  });

  it('rejects a single view in any combination', () => {
    expect(thrown(() => validateViews({ front: raw(L) }, { twoViewMode: true })).code).toBe('missing-view');
    expect(thrown(() => validateViews({ top: raw(L) })).code).toBe('missing-view');
    expect(thrown(() => validateViews({ side: { camera: 'right', mask: raw(L) } }, { twoViewMode: true })).field).toBe('front');
    expect(thrown(() => validateViews({}, { twoViewMode: true })).code).toBe('missing-view');
  });

  it('rejects an invalid side camera', () => {
    const err = thrown(() => validateViews({ front: raw(L), side: { camera: 'up', mask: raw(L) } }, { twoViewMode: true }));
    expect(err.field).toBe('side.camera');
  });

  it('names the failing view when a mask is invalid', () => {
    const bad = { width: 2, height: 2, data: [0, 0, 0, 0] };
    expect(thrown(() => validateViews({ front: raw(L), side: { camera: 'left', mask: bad } }, { twoViewMode: true })).field).toBe('side');
    expect(thrown(() => validateViews({ front: bad, side: { camera: 'left', mask: raw(L) } }, { twoViewMode: true })).field).toBe('front');
    expect(thrown(() => validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) }, top: bad })).field).toBe('top');
  });

  it('accepts front + left side, front + right side, and optional top (R3.1)', () => {
    expect(validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) } }, { twoViewMode: true }).top).toBeUndefined();
    const withTop = validateViews({ front: raw(L), side: { camera: 'right', mask: raw(L) }, top: raw(full) });
    expect(withTop.top).toBeDefined();
  });
});

describe('the top view is required unless two-view mode is chosen (Checkpoint C, R3.1, R3.2, R3.5)', () => {
  it('front and side without a top view are rejected, naming the top view and pointing to two-view mode', () => {
    const err = thrown(() => validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) } }));
    expect(err.code).toBe('missing-view');
    expect(err.field).toBe('top');
    expect(err.message).toMatch(/two-view mode/);
  });

  it('two-view mode accepts front and side, and still uses a top view if one is given', () => {
    expect(validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) } }, { twoViewMode: true }).top).toBeUndefined();
    expect(validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) }, top: raw(full) }, { twoViewMode: true }).top).toBeDefined();
  });

  it('front, side and top are accepted without any option', () => {
    expect(validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) }, top: raw(full) }).top).toBeDefined();
  });

  it('a missing front or side is still reported first, even in two-view mode', () => {
    expect(thrown(() => validateViews({ side: { camera: 'left', mask: raw(L) }, top: raw(full) })).field).toBe('front');
    expect(thrown(() => validateViews({ front: raw(L), top: raw(full) }, { twoViewMode: true })).field).toBe('side');
  });

  it('property: without two-view mode, accepted exactly when front, side and top are all present', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), (hasFront, hasSide, hasTop, twoView) => {
        const input = {
          ...(hasFront ? { front: raw(L) } : {}),
          ...(hasSide ? { side: { camera: 'left' as const, mask: raw(L) } } : {}),
          ...(hasTop ? { top: raw(full) } : {}),
        };
        const ok = hasFront && hasSide && (hasTop || twoView);
        if (ok) expect(() => validateViews(input, { twoViewMode: twoView })).not.toThrow();
        else expect(() => validateViews(input, { twoViewMode: twoView })).toThrow(ReconstructionError);
      }),
    );
  });
});

describe('side camera canonicalization (R3.2)', () => {
  it('left-side view is kept; right-side view is mirrored to the canonical orientation', () => {
    const left = validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) } }, { twoViewMode: true });
    const right = validateViews({ front: raw(L), side: { camera: 'right', mask: raw(L) } }, { twoViewMode: true });
    expect(masksEqual(left.side, L)).toBe(true);
    expect(masksEqual(right.side, mirrorHorizontal(L))).toBe(true);
  });

  it('a left view and the mirrored right view of the same character give the same canonical side', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), (w) => {
        const m = renderShapes(8, 8, [rect(0, 0, w, 8), rect(0, 6, 8, 8)]);
        const a = validateViews({ front: raw(m), side: { camera: 'left', mask: raw(m) } }, { twoViewMode: true });
        const b = validateViews({ front: raw(m), side: { camera: 'right', mask: raw(mirrorHorizontal(m)) } }, { twoViewMode: true });
        expect(masksEqual(a.side, b.side)).toBe(true);
      }),
    );
  });
});

describe('opposite side is a consistency check only (R3.3)', () => {
  it('no warning when the opposite side mirrors the main side', () => {
    const v = validateViews({
      front: raw(L),
      side: { camera: 'left', mask: raw(L) },
      oppositeSide: raw(mirrorHorizontal(L)),
    }, { twoViewMode: true });
    expect(v.warnings).toEqual([]);
  });

  it('warns with the differing percentage when they disagree, and does not change the side mask', () => {
    const different = flipVertical(mirrorHorizontal(L));
    const withOpp = validateViews({
      front: raw(L),
      side: { camera: 'left', mask: raw(L) },
      oppositeSide: raw(different),
    }, { twoViewMode: true });
    const without = validateViews({ front: raw(L), side: { camera: 'left', mask: raw(L) } }, { twoViewMode: true });
    expect(withOpp.warnings).toHaveLength(1);
    expect(withOpp.warnings[0]).toMatch(/\d+\.\d%/);
    expect(masksEqual(withOpp.side, without.side)).toBe(true);
  });

  it('mismatch fraction is 0 for identical masks and symmetric; threshold is 2%', () => {
    expect(sideMismatchFraction(L, L)).toBe(0);
    const other = flipVertical(L);
    expect(sideMismatchFraction(L, other)).toBeCloseTo(sideMismatchFraction(other, L), 10);
    expect(OPPOSITE_MISMATCH_THRESHOLD).toBe(0.02);
  });

  it('compares masks of different pixel sizes after cropping to the silhouette', () => {
    const small = renderShapes(8, 8, [rect(0, 0, 3, 8), rect(0, 5, 8, 8)]);
    const big = renderShapes(16, 16, [rect(0, 0, 6, 16), rect(0, 10, 16, 16)]);
    expect(sideMismatchFraction(small, big)).toBe(0);
  });
});

describe('parseViewList (R3.8)', () => {
  const m = raw(L);
  it('rejects an unknown view name', () => {
    expect(thrown(() => parseViewList([{ view: 'back', mask: m }])).code).toBe('invalid-view');
  });

  it('rejects a duplicate view and names it', () => {
    const err = thrown(() =>
      parseViewList([{ view: 'front', mask: m }, { view: 'front', mask: m }, { view: 'left', mask: m }]),
    );
    expect(err.code).toBe('duplicate-view');
    expect(err.field).toBe('front');
  });

  it('left and right together need a stated main side', () => {
    const list = [{ view: 'front', mask: m }, { view: 'left', mask: m }, { view: 'right', mask: m }];
    expect(thrown(() => parseViewList(list)).code).toBe('ambiguous-side');
    const parsed = parseViewList(list, 'right');
    expect(parsed.side?.camera).toBe('right');
    expect(parsed.oppositeSide).toBeDefined();
  });

  it('the order of the list does not change the parsed result (property)', () => {
    const entries = [
      { view: 'front', mask: raw(L) },
      { view: 'top', mask: raw(full) },
      { view: 'left', mask: raw(flipVertical(L)) },
    ];
    fc.assert(
      fc.property(fc.shuffledSubarray(entries, { minLength: 3, maxLength: 3 }), (shuffled) => {
        const a: ViewSetInput = parseViewList(entries);
        const b: ViewSetInput = parseViewList(shuffled);
        expect(b).toEqual(a);
        const va = validateViews(a, { twoViewMode: true });
        const vb = validateViews(b, { twoViewMode: true });
        expect(masksEqual(va.side, vb.side)).toBe(true);
      }),
    );
  });

  it('a parsed front + one side validates', () => {
    const parsed = parseViewList([{ view: 'right', mask: m }, { view: 'front', mask: m }]);
    expect(validateMask(parsed.front!).width).toBe(8);
    expect(validateViews(parsed, { twoViewMode: true }).side.width).toBe(8);
  });

  it('a single view parses but is then rejected by validation', () => {
    expect(thrown(() => validateViews(parseViewList([{ view: 'front', mask: m }]))).field).toBe('side');
  });
});

describe('validateDims (R7.5)', () => {
  it('accepts positive integers', () => {
    expect(validateDims({ nx: 4, ny: 5, nz: 6 })).toEqual({ nx: 4, ny: 5, nz: 6 });
  });

  it('rejects zero, negative, fractional, non-finite and non-number values, naming the value (property)', () => {
    const bad: unknown[] = [0, -3, 2.5, NaN, Infinity, '4', null, undefined];
    fc.assert(
      fc.property(fc.constantFrom('nx', 'ny', 'nz'), fc.constantFrom(...bad), (which, value) => {
        const dims = { nx: 4, ny: 4, nz: 4, [which]: value };
        const err = thrown(() => validateDims(dims));
        expect(err.field).toBe(which);
      }),
    );
  });
});
