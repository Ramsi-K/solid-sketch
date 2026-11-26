# Task 8: Limits and measured memory

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file.

## Done
- `src/reconstruction/limits.ts`: `LIMITS` (`maxVoxels` 2^24 = 256^3, `maxTriangles` 1,500,000), `PEAK_BUDGET_BYTES` (512 MiB), `LimitError` (code `voxel-cap` or `triangle-cap`, with `limit` and `requested`), `assertVoxelBudget`, `countExposedFaces` (one pass, no allocation), `triangleCountFor`, `assertTriangleBudget`. Messages state the limit and the requested size, with thousands separators.
- `hull.ts` now calls `assertVoxelBudget` right after `validateDims` and before any allocation (new optional `limits` option, so tests can use small caps). `section.ts` inherits it through the hull.
- `src/reconstruction/limits.test.ts`: 14 tests (134 in the suite).
- `tools/measure-limits.test.ts` with `tools/vitest.measure.config.ts` and `npm run measure:limits`. It is not part of `npm test`. Output: `measurements.json`.
- Design section 9 now has the measured table. The starting caps are kept as final.

## What the tests prove
- The cap is exactly 256^3. A request at the cap is allowed; 257 x 256 x 256 is rejected with `16,777,216` and `16,842,752` in the message. A request whose product overflows to a non-finite number (1e200 each) is rejected.
- Property: with a small cap, resolutions above it are rejected and resolutions at or below pass.
- Before allocation (R7.3): with `Uint8Array` replaced by a spy class, a rejected hull request constructs no typed array as large as the volume.
- At the real cap, a 256^3 full box still reconstructs.
- Exposed faces: hand counts (1 voxel 6, two neighbours 10, 2x2x2 block 24, empty 0), a full n^3 box 6 n^2 faces, and equality with an independent per-voxel, per-direction reference on random non-cubic occupancy (150 runs). A checkerboard of side n exposes 3 n^3 faces.
- A 256^3 checkerboard is rejected by the triangle cap (100,663,296 triangles) with the limit and count in the message. A shape exactly at the cap passes and one triangle less is rejected.

## A mistake in my own test
My first "full box" test expected 12 triangles for any size. A culled-face mesh has one quad per exposed voxel face, so an n^3 box has 6 n^2 faces and 12 n^2 triangles. The code was right and the expectation was wrong. Fixed, with a comment saying why.

## Measurements (see `measurements.json` and design section 9)
- Head at 256^3: 628,560 triangles (strict hull), 596,248 (assumed round section). Both are under the cap.
- 256^3 full box hull: 157 ms. Checkerboard rejection at 256^3: 63 ms.
- Synthetic worst case at the triangle cap: peak 424.5 MB above the process baseline, inside the 512 MB budget but at 83% of it.

## Limits of these measurements
- The mesh and OBJ numbers use synthetic buffers of the worst-case size. The real mesher and OBJ writer do not exist yet. Tasks 9 and 10 re-measure with real code, and the margin (83%) may force a lower triangle cap or a `Blob`-parts OBJ writer.
- `process.resourceUsage().maxRSS` is a peak for the whole process, so the numbers are cumulative within one run, and the vitest worker's own overhead (about 56 MB at baseline) is included in the absolute values. The increase over baseline is the figure used.
- One machine. 15.7 GB, Windows, Node 22.14. Not tested on a phone or a smaller laptop.

## Checks run
- `npm test`: 10 files, 134 tests passed. `npm run typecheck` passes. `npm run measure:limits`: passes and writes the file.
