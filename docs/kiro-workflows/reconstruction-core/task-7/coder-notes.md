# Task 7: Rounded-section experiment and voxel comparison

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file. **Checkpoint B** (diagnostic only) follows the review. Adoption is not decided here (R10.6); that is Checkpoint C, from surfaced meshes.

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
