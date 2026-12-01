# Task 10 coder notes (R13, smooth distance surface)

## What changed
- `src/reconstruction/distance.ts` (new, pure TS): exact 2D distance transform per mask (pixel edge = zero, negative inside, 1 px empty border), bilinear sampling at voxel centers plus one padded layer, scaled to model units, combined by maximum, then naive surface nets with vertices at the mean of the linearly interpolated zero crossings. The outermost layer is forced outside so the mesh always closes. Voxel cap checked first; the triangle cap is checked from the crossing-edge count before the mesh buffers are allocated.
- `src/workers/build.ts`: optional `surface: 'voxel' | 'smooth'` (default voxel). Same worker; OBJ export and the voxel path are untouched.
- `src/ui/Studio.tsx`: "Surface" select in the build settings, result labelled "Surface: ...", note about approximation. `viewControls.tsx`: Switch gets an optional `disabled`.
- Tests: `src/reconstruction/distance.test.ts`, one in `src/workers/build.test.ts`, one e2e. `tools/blender-shapes-smooth-experiment.test.ts` (in the experiment config) wrote `smooth-fixtures.json`.
- Fixed 4 stale pixel thresholds in the e2e "mask controls" test (Task A enlarges a 64 px image to 1024 px, so widths are 16x larger). Not related to this task's code.

## Commands and results
- `npx vitest run src/reconstruction/distance.test.ts`: 7 passed.
- `npm test`: 23 files, 270 passed. `npm run typecheck`: clean. `npm run check:deps`: OK. `npm run e2e`: 8 passed (builds first).
- Experiment: `vitest run --config tools/vitest.experiment.config.ts tools/blender-shapes-smooth-experiment.test.ts`.

## Fixture measurements (`smooth-fixtures.json`, three views, IoU vs true shape at voxel centers; hull = strict hull)
| shape | image px | grid | hull IoU | smooth IoU |
|---|---|---|---|---|
| head | 1024 | 64 / 128 | 0.869 / 0.875 | 0.869 / 0.875 |
| torso | 1024 | 64 / 128 | 0.856 / 0.850 | 0.855 / 0.850 |
| bottle | 1024 | 64 / 128 | 0.953 / 0.957 | 0.952 / 0.957 |
| mug | 1024 | 64 / 128 | 0.984 / 0.985 | 0.985 / 0.985 |
| crate | 1024 | 64 / 128 | 1.000 / 1.000 | 1.000 / 1.000 |
| chair | 1024 | 64 / 128 | 1.000 / 0.930 | 1.000 / 0.930 |
Other rows (128 px images) are in the JSON. Smooth is within 0.004 IoU of the hull except 128 px images, where it is up to 0.006 better (mug 64: 0.976 to 0.983). All 24 meshes are closed and manifold. Largest mesh 200,588 triangles (cap 1,200,000).
- Box: all eight corners within one voxel. 45 degree wedge at 32 grid: sloped-face vertices lie within 0.1 voxel of the plane; voxel faces deviate more than 0.25 voxel.

## Screenshots
`before-voxel-faces.png` (177,096 triangles) and `after-smooth-distance.png` (177,088 triangles): the user's three images, Fill enclosed outlines on, 128 grid. The after image shows flat slopes. (Taken from scratch/ locally; scratch/ not committed.)

## Open points
- Default surface: Ramsi decided Blocks (voxel faces) is the default (matches R13.1). The code default is voxel; the select label reads "Blocks (voxel faces)".
- Rounded shapes and Smoothing: disabled when Surface = Smooth, with a visible note (Ramsi chose this). Neither is applied to the smooth surface.
- Guard-pause: not used.
