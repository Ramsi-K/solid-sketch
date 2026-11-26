# Task 2: Convention module

Written by the orchestrator session (not a separate reviewer). The independent review is saved next to this file as `review.md` and `review.json`.

## Done
- `src/reconstruction/convention.ts`: types (`Dims`, `Size`, `Frame`, `Pixel`), `fwdIndex` and `revIndex` (integer arithmetic, no float rounding), `frontPixel`, `sidePixel` (canonical left-side view, camera at +X), `topPixel`, `projectVoxel`, `voxelCenter`, `assertFrame`.
- `src/reconstruction/errors.ts`: `ReconstructionError` with a code and field, plus positive integer and positive finite assertions (used by later tasks).
- `src/reconstruction/convention.test.ts`: 10 tests. Removed the Task 1 smoke test, which the real tests replace.
- `vite.config.ts` was changed in the post-review commit of Task 1 (`import.meta.dirname`). The reviewer is asked to confirm it here.

## Choices
- Pixel indices use `floor(((2a + 1) * extent) / (2n))`. Cell centers on exact pixel boundaries are therefore decided by integer math, not floats.
- A frame may start outside the image and may exceed it. Pixels outside the mask are handled by later code (the hull treats them as outside).
- The footprint property says "a rectangle of voxels in the two in-view axes times the full ray along the depth axis". At resolutions higher than the frame, one pixel covers several voxels, so it is a block, not a single ray. Requirement R2 wording ("exactly one ray") is tighter than this; the design says "pixel footprint". The tests assert the block form.

## Checks run
- `npx vitest run src/reconstruction/convention.test.ts`: 10 passed.
- `npm run typecheck`: passes.

## Not done in this task
- No steering file change: the convention matches `.kiro/steering/reconstruction.md` as written.

## After the review
- Verdict: approved by a separate reviewer agent. No blockers.
- Minor finding taken: requirement R2 property (b) now says the footprint is a rectangle in the two view axes times the full depth ray, matching the tests.
- Note: the `count === pairs * depth` assertion always holds; the rectangle and bounds checks carry the test (a depth-dependent mutation fails them). No change made.
