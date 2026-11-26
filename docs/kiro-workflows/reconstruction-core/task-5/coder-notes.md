# Task 5: Strict visual hull and the cube and stepped fixtures

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file.

## Done
- `src/reconstruction/hull.ts`: `reconstructHull(views, { dims, height?, depth?, frames? })`. One pass over per-axis lookup tables built with `fwdIndex` and `revIndex`. Returns occupancy (`Uint8Array`, index `(j*nz + k)*nx + i`), size, `viewsUsed`, `constraint` (`two-view` or `three-view`), notes, warnings, status (`ok` or `empty intersection`) and count. The two-view ambiguity note is informational and never an error. Warnings from the opposite-side check and the top-view aspect check are passed through.
- `src/reconstruction/fixtures.ts`: cube and stepped masks, and the stepped expected-occupancy formulas written in voxel indices (`i`, `j`, `k`), not pixels.
- `src/reconstruction/hull.test.ts`: 24 tests (85 in the suite).

## What the tests cover
- Equality with an independent brute-force reference on 300 random cases (random masks, resolutions, optional top, random frames that may start outside the image). The reference finds each pixel by searching for the span that contains the cell center (`p*2n <= (2a+1)*extent < (p+1)*2n`), a different method from the production formula.
- Adding a top view never adds voxels; view order does not matter; left view equals the mirrored right view; identical inputs give identical results.
- Occupancy is identical for any positive depth D, and only the physical size changes (R4.4, deferred from Task 4).
- Cube: 512 voxels, size 1x1x1, extremes on every face. A 6x6 silhouette in an 8x8 image with whole-image frames gives the inner 6x6x6 block (R6.6).
- Stepped fixture: voxel-by-voxel match against the formulas, 248 voxels with two views and 218 with three. The four named transformations each match their own formula and differ from the original.
- Empty intersection returns status `empty intersection` and count 0, no throw.
- R1.2: fetch, XMLHttpRequest, WebSocket and EventSource are stubbed to throw and are never called across 50 random runs.

## A test I had to fix
A first version of the warnings test used an opposite-side mask that was the top half of a square. The comparison crops both masks to their tight box, so that looked identical to a full square and produced no warning. This is intended (it compares shape, not framing), so I changed the test to use a genuinely different shape (a triangle) and left a comment explaining why.

## Known gaps, on purpose
- No voxel cap yet. `reconstructHull` validates that resolution values are positive integers but does not limit the total size. The cap and memory budget are Task 8 (R7). Tests use small grids only.
- The "outside the mask image" rule is tested through explicit frames. With the default tight frames, projected centers always fall inside the image.

## Checks run
- `npx vitest run src/reconstruction`: 5 files, 85 tests passed.
- `npm run typecheck`: passes.

## After the review
- Verdict: approved by a separate reviewer agent, run after the commit. No blockers, 1 minor finding, 2 notes.
- The reviewer re-derived the stepped masks from the design text (not from `fixtures.ts`) and got 248 and 218 by hand. All 10 mutations were caught (wrong axis directions, OR instead of AND, top view ignored, out-of-bounds returning true, whole-image frame, count not incremented, status never empty, depth leaking into occupancy). Adding a `fetch` call to `hull.ts` made the R1.2 test fail.
- Measured by the reviewer: 128^3 ran in 38 ms; 256^3 in 299 ms with a 16.8 MB occupancy array (process RSS 76 MB).
- Minor finding taken: the R1.2 test title mentioned `sendBeacon`, which was never stubbed. The title now lists what is actually stubbed.
- Notes: the view-order property permutes three-view input only (two-view order is covered by the left/right mirror property). The voxel cap is still Task 8.
