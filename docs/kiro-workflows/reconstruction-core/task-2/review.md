# Task 2 review: Convention module (commit d33c08b)

Done by a separate reviewer agent after the commit, not by the coder session. I reproduced every result below myself. I ran the checks in the repo root, where the tree was clean at d33c08b. I ran the mutation and sweep checks on a `git archive d33c08b` copy in scratch/rv2, which I deleted afterwards.

**Verdict: approved.** There are no blockers.

## Evidence
1. **Hand arithmetic (my own sizes, run against the functions; all matched).** I used nx=3, ny=5, nz=3 (nz=5 for the top view) and frame {x:10, y:20, w:7, h:4}.
   - Front i=2, j=0: col = 10 + floor(5*7/6) = 10 + 5 = 15. row = 20 + fwd(4 of 5, 4) = 20 + floor(9*4/10) = 23. Result: (15, 23).
   - Front i=1, j=4: col = 10 + floor(3*7/6) = 13. row = 20 + fwd(0, 5, 4) = 20 + floor(4/10) = 20. Result: (13, 20).
   - Side j=1, k=0: col = 10 + fwd(2, 3, 7) = 10 + 5 = 15. row = 20 + fwd(3, 5, 4) = 20 + floor(28/10) = 22. Result: (15, 22).
   - Side j=1, k=2: col = 10 + fwd(0, 3, 7) = 11. Result: (11, 22).
   - Top i=1, k=3 (nz=5): col = 13, row = 20 + floor(7*4/10) = 22. Result: (13, 22).
   - Top i=1, k=4 (nz=5): row = 20 + floor(9*4/10) = 23. Result: (13, 23).
2. **Signs match `.kiro/steering/reconstruction.md`.**
   - Front: u maps to +X (`fwdIndex` on i) and v maps to -Y (`revIndex` on j). convention.ts:63-68.
   - Canonical side: u maps to -Z (`revIndex` on k) and v maps to -Y. convention.ts:71-76. With k=0 the column is 7, so the back is on the image right and the face (+Z) is on the left.
   - Top: u maps to +X and v maps to +Z (`fwdIndex` on k). convention.ts:79-84.
   - `voxelCenter` (convention.ts:100-108) matches the steering text. Voxel indices run i from -X, j from the bottom and k from -Z (the back).
3. **Index bounds.** I brute-forced n and extent from 1 to 40 and every a in [0, n). That is 22,140 combinations. Every `fwdIndex` result was an integer inside [0, extent). The bound holds because (2a+1) <= 2n-1, so the result is at most floor(extent - extent/(2n)), which is below extent.
4. **Mutation checks on the copy (failures show the tests have teeth).**
   - Side `revIndex` swapped for `fwdIndex` in the column: the hand-computed side test fails. The footprint test still passes (3 of 3). This is expected, because reversing an axis keeps the block shape. Direction is guarded by the hand-computed tests only, and they do catch it.
   - Front row `rev` swapped for `fwd`: the hand-computed front and offset tests fail.
   - Front column made to depend on k (k===3 shifts i): the `projectVoxel` test and the front footprint property both fail. So the footprint property catches depth dependence.
5. **Commands (timeouts applied).**
   - `npm test`: 10 of 10 pass.
   - `npm run typecheck`: clean.
   - `npm run check:deps`: allowlist OK, 13 packages.
   - `npm run build`: succeeds with `import.meta.dirname` in vite.config.ts. It produced main and compare bundles. `dist` is git-ignored.
6. **errors.ts** is pure. It has no imports, no network and no AI. It only defines `ReconstructionError` and two numeric assertions. R1 is not violated. convention.ts imports only `./errors`, which fits the structure rule.
7. **Coder notes are accurate.** There are 10 tests. The smoke test was removed. No steering change was needed, and I found none. The `vite.config.ts` note is confirmed by the build above. The block-not-ray claim is true: at nx=8 over 2 pixels, four voxels share a pixel along X, and the test asserts a rectangle times the full depth.

## Findings
- **[minor] .kiro/specs/reconstruction-core/requirements.md R2 property (b).** It says the footprint is "exactly one ray". It is a block: a rectangle of voxels in the two view axes times the full depth ray. Reword to "a rectangle of voxels in the two in-view axes, each extended along the full depth axis". The code and tests are right. Only the requirement text lags. This is not a blocker.
- **[note] convention.test.ts:109-110.** `g.count === pairs.size * depth` always holds, because each (a, b, depth) triple maps to exactly one pixel. The informative assertion is the rectangle check on line 109, together with the frame-bounds checks. The test still fails under a depth-dependent mapping (mutation 3). No change needed.
- **[note]** Frames may exceed the image. Handling of that is deferred to the hull task, as the coder notes say.

No other problems found.
