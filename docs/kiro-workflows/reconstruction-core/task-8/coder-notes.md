# Task 8: Limits and measured memory

Written by the orchestrator session. The independent review is `review-round-1.md` and `review-round-1.json` (first pass) and `review-round-2.md` and `review-round-2.json` (follow-up) next to this file.

## Done
- `src/reconstruction/limits.ts`: `LIMITS` (`maxVoxels` 2^24 = 256^3, `maxTriangles` 1,200,000, lowered from 1,500,000 after the review, see below), `PEAK_BUDGET_BYTES` (512 MiB), `LimitError` (code `voxel-cap` or `triangle-cap`, with `limit` and `requested`), `assertVoxelBudget`, `countExposedFaces` (one pass, no allocation), `triangleCountFor`, `assertTriangleBudget`. Messages state the limit and the requested size, with thousands separators.
- `hull.ts` now calls `assertVoxelBudget` right after `validateDims` and before any allocation (new optional `limits` option, so tests can use small caps). `section.ts` inherits it through the hull.
- `src/reconstruction/limits.test.ts`: 14 tests (134 in the suite).
- `tools/measure-limits.test.ts` with `tools/vitest.measure.config.ts` and `npm run measure:limits`. It is not part of `npm test`. Output: `measurements.json`.
- Design section 9 now has the measured table and the decision about the triangle cap.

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
- Synthetic worst case at the first cap (1,500,000 triangles, 2 vertices per triangle): 424.5 MB above baseline. See the review section: that bound was too optimistic.

## Limits of these measurements
- The mesh and OBJ numbers use synthetic buffers of the worst-case size. The real mesher and OBJ writer do not exist yet. Tasks 9 and 10 re-measure with real code, and the margin (83%) may force a lower triangle cap or a `Blob`-parts OBJ writer.
- `process.resourceUsage().maxRSS` is a peak for the whole process, so the numbers are cumulative within one run, and the vitest worker's own overhead (about 56 MB at baseline) is included in the absolute values. The increase over baseline is the figure used.
- One machine. 15.7 GB, Windows, Node 22.14. Not tested on a phone or a smaller laptop.

## Checks run
- (Before the review) `npm test`: 10 files, 134 tests passed. `npm run typecheck` passes. `npm run measure:limits`: passes and writes the file.

## After the review (commit `42d897e`)
Verdict: **approved**, by a separate reviewer agent, run after the commit. No blockers, 3 minor findings, 4 notes. The reviewer re-ran `npm run measure:limits` itself: counts identical, times about 2x slower than mine, synthetic peak 411.4 MB against my 424.5 MB.

Follow-up (this commit):
1. **Finding: the synthetic worst case was too optimistic.** I called 2 vertices per triangle the "unwelded upper bound". That only holds for one separate quad per face; a mesh with unshared triangles needs 3 per triangle. I re-ran at 3: peak **527.5 MB above baseline, over the 512 MB budget**. So **I lowered the triangle cap from 1,500,000 to 1,200,000.** At 1,200,000 and 3 vertices per triangle the peak is 429.9 MB (84% of the budget). Real shapes are unaffected: the plain 256^3 box needs 786,432 triangles and the head at 256^3 needs 628,560.
2. **Finding: tasks 9 and 10 did not carry the follow-ups.** `tasks.md` now lists, under Task 9, wiring `assertTriangleBudget` before any mesh buffer and re-measuring with the real mesher, and under Task 10, re-measuring with the real OBJ writer (`Blob` parts if the join peak is too close). R7.1, R7.4 and R7.6 are in their requirement lines and the traceability row.
3. **Finding: the no-allocation spy watched only `Uint8Array`.** It now spies on `Uint8Array`, `Int32Array`, `Float32Array` and `Uint32Array`, and there is a new test for a 1e9 single axis (which would otherwise try a 4 GB lookup table). I re-ran the mutation myself: moving the budget check after the lookup tables now fails both tests. My first version of the new spy test failed because I built the test inputs after installing the spy, so the spy saw the test's own 16-element masks; I now build them first.
4. A comment on `HullOptions.limits` now says never to forward it from page input or from a worker message.
5. Notes left as they are: the j-direction boundary guards in `countExposedFaces` are redundant (typed-array reads past the end are `undefined`), so three mutations of them survive as equivalent mutants. `maxRSS` is a per-process high-water mark, so only the final synthetic row is attributable.

One more thing the re-measurement showed: building the synthetic OBJ text for 4.5 million vertices took 12.5 s in the measurement harness at the old cap (3.9 s at the new one). That is a harness loop, not the real writer, but it is a warning that Task 10 must time the real OBJ writer, because a slow export would be a user-facing problem.

## Checks run after the follow-up
- `npm test`, `npm run typecheck`, `npm run check:deps`, `npm run measure:limits`.

## After review round 2 (commit `f12dd1c`)
Verdict: **approved**, by a separate reviewer agent, run after the commit. No blockers; round 1 is closed.
- The reviewer ran the measurement itself at the new cap: 442.5 MB over baseline (86% of 512 MB) against my recorded 429.9 MB. Still inside the budget. The design now says the margin is about 14 to 16%, not a precise figure.
- The reviewer confirmed the harness uses 3 vertices per triangle, that nothing stale mentions 1,500,000 outside labelled history, and that moving the budget check after the lookup tables fails both new tests.
- Minor, left as is: the 1e9 single-axis test fails only through the 5 s test timeout when the order is broken (the allocation took 13.5 s, no crash, no RangeError). It still guards the order, and the spy test fails fast with a clear message.
- Notes: `npm run measure:limits` overwrites the tracked `measurements.json`, so a re-run changes the file (the reviewer restored it). The post-follow-up check list above omits `npm run build`, which also passes.
