# Task 7: Rounded-section experiment and voxel comparison

Written by the orchestrator session. The independent review is `review-round-1.md` and `review-round-1.json` (first pass) and `review-round-2.md` and `review-round-2.json` (follow-up) next to this file. **Checkpoint B** (diagnostic only) follows the review. Adoption is not decided here (R10.6); that is Checkpoint C, from surfaced meshes.

## Done
- `src/reconstruction/section.ts`: `reconstructSection(views, { dims, exponent, ... })`. It calls the strict hull first, then keeps a voxel only if it is inside the superellipse of its front run and side run at that height: `|(i - cx)/a|^n + |(k - cz)/b|^n <= 1`. Runs are the maximal stretches of filled cells in one height row, so a row with two ears and a head gets separate roundings. The result is labeled `assumed round section` and carries a note. `hull.ts` is untouched and never imports `section.ts`.
- `src/reconstruction/section.test.ts`: 13 tests.
- `/compare.html` (`src/ui/Compare.tsx`): strict hull on the left, assumed round section on the right (dashed amber border, labeled "Your assumption, exponent N. Not recovered shape."). Exponent slider (1 to 12, step 0.5) with preset buttons, camera buttons, and linked orbit between the two views (`Pose` and `onPose` in `VoxelView.tsx`). Head, Steps with 2 views, Steps with 3 views. The head's wide-nose limitation stays visible. The voxel page links to it.

## What the tests prove
- Hand-computed: a 4x4 slice at exponent 2 loses exactly its four corners (12 of 16); a row with two separate front runs rounds each separately (32 to 24); a one-cell run is kept.
- At exponent 2 on single-run slices, occupancy equals an independently written ellipse test `u^2 + w^2 <= 1` with `u = (2i - (nx-1))/nx` (80 random sizes).
- Subset of the strict hull (150 random inputs, with and without a top view, random exponents).
- A larger exponent never removes voxels (100 random inputs).
- At exponent 1000 it equals the strict hull on 100 random small inputs and on the head at 64^3. At exponent 2 on the head it is smaller (88,140 against 111,904 voxels).
- Invalid exponents (0, -1, NaN, Infinity, 0.5, '2', null) are rejected naming `exponent`. Deterministic.

## What I saw in the browser (Chromium, 1500x1100, Playwright MCP)
Screenshots in `screenshots/`.
- Head, exponent 2: 88,140 voxels against 111,904. From above the strict hull is a rounded rectangle and the assumed section is a round skull. The nose, which is a full-width ledge in the strict hull, becomes a narrower lens at the front. From the side the two profiles look almost the same, because rounding only changes the plan section.
- Steps, 2 views, exponent 2: 196 voxels against 248. Rounding eats the corners of every slice, so the staircase is visibly damaged. This is expected for a shape that is not round and is useful evidence for Checkpoint C.
- Linked cameras: clicking a camera preset moves both panels together.

## Limits
- I did not check the linked orbit by dragging. Only the preset path was exercised in the browser.
- Voxels only. The surfaced comparison (task 11) is where the decision is made.
- Exponent values below 1 are rejected on purpose (they make star shapes).
- The `1e-9` tolerance on the inequality keeps exact boundary cases from flipping on floating point error.

## Checks run
- `npm test`: 9 files, 119 tests passed. `npm run typecheck`, `npm run build`, `npm run check:deps` pass.

## After review round 1 (commit `afffa99`)
Verdict: **changes-requested**, by a separate reviewer agent, run after the commit. One blocker, two minor findings, one note.

The reviewer also did things I had not: it dragged the mouse on each canvas and confirmed the other follows (no feedback loop), checked all counts on the page by arithmetic (Head 111,904 vs 88,140; Steps 2 views 248 vs 196; Steps 3 views 218 vs 179; squircle 104,124; near box 110,976), and timed `reconstructSection` including the hull on the head: 22 ms at 64^3, 91 ms at 128^3, 366 ms at 256^3.

Follow-up (this commit):
1. **Blocker fixed: moving the exponent reset both cameras to the starting angle.** The voxel-rebuild effect in `VoxelView.tsx` ended with `applyPreset('iso')`. The slider recomputes the assumed result on every step, so the camera snapped back every time. It is now a separate effect keyed on a `resetKey` prop (the example id), so the camera resets only when the example changes. I checked in the browser: Top view, then the Squircle preset, and the view stays on Top (`screenshots/compare-top-after-exponent.png`). An earlier attempt at this check ran its steps out of order and proved nothing, so I redid it one step at a time.
2. **Minor fixed: no test sat exactly on the boundary.** Added a hand-computed test: exponent 1 on a 4 x 4 slice keeps 12 of 16, with the voxel `(i = 0, k = 1)` exactly on the boundary (0.75 + 0.25 = 1) kept. I re-ran the mutation myself: changing `<= 1` to `< 1` now fails it.
3. **Minor fixed: the wide-nose note was below the canvases.** It now sits under the example buttons, above the slider.
4. **Left as is, on purpose: the `1e-9` tolerance.** The reviewer's mutation that removes it survives. I searched run lengths 2 to 12 on both axes at exponent 1 for a case where the float sum would exceed 1 while the exact sum is 1, and found none, so no test can reach it. It is defensive code for floating point error. Kept, and noted here.
5. **Note, not changed:** runs are computed in voxel cells, so a coarse grid can merge two runs separated by a gap narrower than one cell. Faithful to the design on the sampled grid. No size cap until Task 8.

Also covered by this follow-up: the two small post-review edits from Task 6 (log wording, wide-nose note move) were confirmed by the reviewer in round 1.

## Checks run
- `npm test`: 9 files, 120 tests passed. `npm run typecheck` passes.

## After review round 2 (commit `c9caa36`)
Verdict: **approved**, by a separate reviewer agent, run after the commit. No blockers; round 1 is closed.
- The reviewer tested the camera in real Chrome (Playwright library, not the MCP): the view stays put through the slider, the presets and an odd dragged angle, and resets on every example switch, including between the two stepped examples.
- The `1e-9` tolerance: the reviewer searched exactly (BigInt) over integer exponents 1 to 12 and run lengths 1 to 40 and found 1,568 voxels exactly on the boundary, with the float sum exactly 1 in every case. The tolerance is dead but harmless. **Decision: kept.** The slider also allows half-step exponents, which that search did not cover, and removing it gains nothing.
- Notes taken: effect order was verified by reading, React strict mode was not run in a browser; the follow-up "Checks run" above lists tests and typecheck, and the build and the dependency check also passed.
- The coarse-grid run merge and the missing resolution cap remain documented limits. The cap is Task 8.
