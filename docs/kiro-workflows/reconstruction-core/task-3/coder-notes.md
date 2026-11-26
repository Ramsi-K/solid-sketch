# Task 3: Masks, generators and view validation

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file.

## Honest note on order
The source files (`mask.ts`, `views.ts`) were drafted before the review process was corrected, then parked in `scratch/ahead/` and restored for this task. The tests were written afterwards, and they passed on the first run. Because a first-run pass proves little, the reviewer was asked to run mutation checks.

## Done
- `src/reconstruction/mask.ts`: `Mask` type, `validateMask` (positive integer size, finite, data length, at least one inside pixel, names the field), `pixelAt`, `countPixels`, `tightFrame`, `mirrorHorizontal`, `flipVertical`, `masksEqual`, and generators `rect`, `ellipse`, `polygon`, `renderShapes` (union), `scaleShapes` (0..1 fractions to pixels). A pixel is inside when its center is inside the shape.
- `src/reconstruction/views.ts`: `validateViews` (front and one side required, top and opposite side optional, camera must be `left` or `right`), `toCanonicalSide` (right-side view is mirrored), `sideMismatchFraction` and a warning above 2%, `parseViewList` (unknown name, duplicate view, and left plus right needing an explicit main side).
- `src/reconstruction/validate.ts`: `validateDims` for resolution values (R7.5).
- Tests: `mask.test.ts`, `views.test.ts` (37 new tests, 47 in total).

## Choices
- Duplicate views cannot occur in the object form of `ViewSetInput`, so R3.8 duplicates are enforced by `parseViewList`, the flat-list entry point.
- When both left and right are given, the caller must say which is main. Occupancy therefore never depends on list order.
- The opposite-side comparison crops both masks to their tight box and resamples to 64x64, so masks of different pixel sizes compare.
- A polygon with fractional bounds is used for the exact count test. A diagonal-edged polygon is avoided because its centers can fall exactly on the edge.

## Checks run
- `npx vitest run src/reconstruction`: 3 files, 47 tests passed.
- `npm run typecheck`: passes.

## Not done here
- Sizing and depth are Task 4; the hull is Task 5.
