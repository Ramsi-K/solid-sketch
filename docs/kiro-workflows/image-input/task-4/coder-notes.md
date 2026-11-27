# Task 4: Frames, mirror, overlay grid, linked dimensions
Written by the coder subagent. No review yet.
## Done
- `src/alignment/frames.ts`: `clampFrame` (rounds, width and height 1 to 4 x long side, overlaps the image by 1 px, idempotent), `moveFrame`, `resizeFrame` (eight handles, opposite edge fixed, no flipping, optional aspect lock), `croppedShare` (1 for no inside pixel in the frame).
- `src/alignment/mirror.ts`: `mirrorFrame`. `src/alignment/grid.ts`: `gridLines` (indexed lines, strictly increasing, inside the frame), `pairedFraction` (depth pairs f with 1 - f). `src/alignment/dimensions.ts`: `linkedDimensions` over the core's `sizeFromFrames` and `topAspectWarning`.
- `src/ui/Studio.tsx`: frame edits and mirror go through `clampFrame` and `mirrorFrame`; a mask change re-clamps the frame (R8.7); cropped-share text; "frame contains nothing" warning (R8.8); grid from `gridLines` with paired colours and an Overlay grid switch (R9.5); Linked dimensions panel (R9.1, R9.3, R9.4) and the matching build warning is hidden from the result list.
- Tests: `frames.test.ts` and `views.test.ts`, 20 tests: valid frames over random edit sequences, idempotent clamp, opposite edge fixed, aspect lock bound, `croppedShare` against brute force, `mirrorFrame` twice, right-camera sampling against mirrored mask and frame, grid order, depth pairing against `sidePixel` and `topPixel`, W/H and D/H ratios, warning iff above 5%, purity of `src/alignment`.
## Checks
- `npx vitest run src/alignment src/ui src/input`: 72 passed. `npm run typecheck`, `npm run build`, `npm run check:kiro`, `npm run check:deps`: pass.
## Not done here
- No browser run. No drag handles or keyboard resize in the UI, no aspect-lock checkbox, no Match side height (Stretch). `resizeFrame` is tested but not yet used by the page.
- The depth pairing property test compares fractions with a tolerance of one pixel on each frame, as the spec states.

## Fix iteration (review blocking finding)
- `src/ui/Studio.tsx`: `depthValid` is now defined before `dims`, and `dims` passes the depth override only when `depthValid` is true. `Infinity` or `1e999` in Depth no longer reaches `sizeFromFrames`; the page shows the existing "Depth must be a positive number" message.
- Checks: `npx vitest run src/alignment src/ui src/input` and `npm run typecheck` pass. No browser run.
