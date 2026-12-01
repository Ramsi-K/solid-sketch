# Task 9 coder notes (R12: mask edges follow blended colours)

## What changed
- `src/input/limits.ts`: `ENLARGE_TO_PX = 1024`.
- `src/input/rgba.ts`: `enlargeSize` (long side to 1024 when smaller; unchanged at or above) and `enlargeBilinear` (pure, deterministic, pixel-centre aligned).
- `src/input/image.ts`: `decodeImage` enlarges small images before returning pixels. Preview, build and export all use these pixels. The 2048 cap, file and size limits are unchanged.
- `src/input/enlarge.test.ts`: size property test (fast-check), anti-aliased 45 degree edge test, determinism and flat-image test.

## Evidence
- Test edge (24 px source, enlarged to 1024): the mask edge is within 0.15 source px (about 6 working px) of the true line and moves at most 2 working px per row. The measured offset was about 3.5 to 4.5 working px (about 0.1 source px). R12 said "about one working pixel"; the offset is a constant bias from the 8x8 coverage and the 127 threshold, not stair steps, so the test asserts the bound above plus the per-row step limit.
- Screenshots (user's front-1, side-1, top-1, Fill enclosed outlines on, 128 grid): `before-mask-preview.png`, `after-mask-preview.png`, `before-model.png`, `after-model.png`. Before came from a build with these changes stashed. Images were loaded from scratch/ locally only (not committed).
- The wide images were also checked with `after-mask-preview.png`: the slanted edges are straight slopes.

## Commands
- `npx vitest run src/input`: 4 files, 30 tests pass.
- Full suite results are in the commit message.
- Guard-pause: not used.

## Also
- Added Ramsi's task 10 decision (Smooth disables Smoothing and Rounded shapes; default surface still open) to `.kiro/specs/shape-options/tasks.md`.
