# Task 6 review, round 2 (commit 41c26c5)

Done by a separate reviewer agent after the commit, not by the coder. Scope: follow-up commit `41c26c5` only. Verdict: **approved**. No blockers. Nothing from round 1 remains open.

## Evidence
1. **Round 1 blocker (screenshots): fixed.** `screenshots/cube-iso.png` shows a solid cube with "Views used front, side, top", 8x8x8, 512 filled. `stepped3-iso.png` shows the staircase with the L-shaped side step and the three thumbnails (the top mask has its notch in the lower right). `stepped3-top.png` also exists. They match the coder's description.
2. **Round 1 minor (dispose): fixed.** `VoxelView.tsx` `clearGroup` (end of file) disposes `InstancedMesh`, and geometry and material(s) of every `Mesh` or `Line`. `Line` covers the ArrowHelper line, and its cone is a `Mesh`. It runs on rebuild and in the unmount cleanup, before `renderer.dispose()`. Browser check with real Chrome: I counted live WebGL buffers (createBuffer minus deleteBuffer) over 16 fixture switches (4 rounds of Head, Steps 2, Steps 3, Cube). The count was 12 after every switch, so there is no growth. No page errors.
3. **Tooltips: fixed.** In the browser, button text and tooltip start with the same names ("Steps, 2 views | Steps, 2 views: front and side only.", and so on).
4. **Fixture v2 honesty: confirmed.**
   - The `fixtures.ts` diff changes only one polygon's data, the nose wedge. The front shapes and four common side shapes are the same data as v1. They were renamed or reordered, which does not affect a union.
   - `headMasks(1)` hashes to `4bf5bfb0` and `headMasks(2)` to `4faaf036`. Both are asserted in `head.test.ts`, which also checks that the v1 and v2 front masks are identical.
   - I reproduced the log table with a throwaway script in `scratch/` (deleted afterwards), run against an export of the commit:

     | | v1 | v2 |
     |---|---|---|
     | Side pixels | 29,311 | 29,491 |
     | Side pieces (4-connected) | 28,836 + 475 | 29,491 |
     | Voxels at 64^3 | 110,734 | 111,904 |
     | Voxel pieces (6-connected) | 108,678 + 2,056 | 111,904 |
     | Size | W 0.7725, H 1, D 0.9013 | W 0.7725, H 1, D 0.8970 |

   - The first proposal `(0.17,0.45),(0.04,0.55),(0.20,0.58)`, rendered on the v1 side shapes, still gives two side pieces (28,836 + 652) and two voxel pieces (109,118 + 2,878). The log's claim that it would not have connected is true, and the log says so openly.
   - The v2 change is justified by the fixture defect (nose floating, R11.7). The only checks that picked it were the geometry of the face edge and a 2D mask connectivity test. The reconstruction outcome was reported as a consequence, not used as a target. I see no tuning. One wording point is not a blocker: "caught before anything was committed" is true for the fixture, but the wrong example was in the committed `db325d2` log as a proposal. The log now marks it wrong.
5. **No algorithm change: confirmed.** `git diff db325d2 41c26c5 -- src/reconstruction` touches only `connectivity.ts` (new), `connectivity.test.ts`, `fixtures.ts` and `head.test.ts`. `hull.ts`, `mask.ts`, `views.ts`, `convention.ts`, `sizing.ts` and `validate.ts` are untouched. There is no gap-filling or hole-filling. `connectivity.ts` is only used by tests. The test "reconstruction is not changed" shows v1 still gives two pieces.
6. **Wide-nose limit: confirmed.** The Head page shows an amber note ("Known limit with front and side only: the nose is as wide as the head at nose height..."). `fixtureCatalog.test.ts` covers it, and Cube has none. In the iso view of the Head in Chrome, a wide stepped ledge crosses the face at nose height. It sits in the side panel, below the two-view note, so at 1400x900 it needs a small scroll. That is acceptable.
7. **connectivity.ts: correct.** The index `(j*nz+k)*nx+i` matches the decode (`i = c % nx`, `k = floor(c/nx) % nz`, `j = floor(c/(nx*nz))`). With nz = 1 it is 4-neighbour, otherwise 6-neighbour. My own cases on a 4x3x2 grid gave the expected results: x-, y- and z-neighbours join (one piece of 2), and an edge-diagonal pair or a far pair is `[1,1]`. Mutation on an exported copy: adding diagonal neighbours made 2 of 3 `connectivity.test.ts` tests fail.
8. **Checks run now (on a tree equal to the commit):** `npm test` 8 files, 106 tests passed. `npm run typecheck`, `npm run build` and `npm run check:deps` (13 packages) all pass.
9. **Coder-notes claims** under "After review round 1" and "Mistakes" are true as far as I can check: the 106-test count, the two v1 pieces and one v2 piece, the hashes, and the depth change 0.9013 to 0.8970 (consistent with a one-pixel change in tight width). The screenshots and tests exist as stated. The regex mistake had no effect on committed code.
10. **Open from round 1:** nothing.

## Notes (not blocking)
- The limitation note sits below the fold on a 900 px high window.
- Round 1's "v1 still reproducible and tested" is covered by `head.test.ts`.
