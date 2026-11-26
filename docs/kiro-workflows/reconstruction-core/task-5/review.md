# Task 5 review: strict visual hull, cube and stepped fixtures

Done by a separate reviewer agent after commit 3c5e423. It is not a self-review by the coder. I edited no tracked source. Mutations ran on a `git archive 3c5e423` copy in `scratch/rv5/`, which I deleted afterwards.

**Verdict: approved. No blockers.**

## 1. Stepped fixture re-derived from design.md section 6 (before reading fixtures.ts)
Indices are i along X, j from the bottom and k from the back. Image row r = 7-j, and the side column is u = 7-k.
- Front is true when j <= i.
- Side is true when j < 4, or when j >= 4 and u <= 3 (so k >= 4).
- Top is true except where c >= 6 and r >= 6.

Two-view count by hand:
- Rows j = 0..3: the number of i with i >= j is 8-j, which gives 8+7+6+5 = 26. Times 8 values of k, that is 208.
- Rows j = 4..7: 4+3+2+1 = 10, times 4 values of k (k >= 4), that is 40.
- Total 248, which matches.

Three-view count by hand: remove the voxels with i in {6,7} and k in {6,7}.
- j < 4: 4 values of j times 2 times 2 gives 16.
- j >= 4: i=6 allows j 4..6, which is 3. i=7 allows j 4..7, which is 4. That is 7, times 2 values of k, giving 14.
- Removed 30, so 248-30 = 218, which matches.

`fixtures.ts` L36-38 builds the same masks. Front is `7-r <= c`, side is `7-r < 4 || u <= 3`, top is `!(c>=6 && r>=6)`. The formulas at L43-50 equal my derivation. I did not run a separate script. The hand arithmetic is simple enough, and the tests compare voxel by voxel as well.

## 2. Independence of the reference (hull.test.ts L29-74)
- From production code it imports only `voxelIndex` (hull.ts L91), plus the mask validators and `mirrorHorizontal`/`flipVertical` as inputs. It does not import `convention.ts` pixel functions, `fwdIndex`/`revIndex`, `tightFrame` or `pixelAt`.
- The frame is recomputed by its own `refBox`. Inside-ness is recomputed by `refInside`.
- The pixel is found by searching for the span that contains the cell center (`refPixel`, L33-38). That differs from the production `floor(((2a+1)*extent)/(2n))`. Both use the same centre-in-span definition, which is the intended one.
- The axis signs are written a second time at L64-69. The front pixel uses i forward and j reversed. The side pixel uses k reversed and j reversed. The top pixel uses i forward and k forward. I checked these by hand against `.kiro/steering/reconstruction.md`: front u->+X, v->-Y; canonical side u->-Z, v->-Y; top u->+X, v->+Z. All three match.
- Shared risk: the reference and production were written by the same author from the same text. The independent anchor for the signs is the stepped formulas in voxel indices and my hand derivation above, and the production code satisfies both.
- `voxelIndex` is shared, but hull.ts writes the index inline and does not call `voxelIndex`. A wrong layout in either place would fail the tests, so this is fine.

## 3. Named transformations, checked by hand
- Swap: the new front is the old side, so it is true when j<4 or i<=3. The new side is the old front, true when j <= u = 7-k. The test at L328 matches.
- Mirror front: u' = 7-c, so j <= 7-i. L334 matches.
- Mirror side: the mirrored mask is true at u>=4, which means k<=3. L340 matches.
- Flip top: the notch rows r>=6 become r<=1, and the top row is k. So the notch moves to i>=6, k<=1. L346 matches.

Each test also asserts that the result differs from the base, so none can pass vacuously.

## 4. Mutations on the copy
All ran against `hull.test.ts`, 24 tests.

| Mutation | Caught | First failing tests |
|---|---|---|
| a. side column uses fwdIndex | yes (7 fail) | reference property, stepped 248 and 218, four named transformations |
| b. front row uses fwdIndex | yes (8 fail) | stepped 248 and 218, named transformations, empty intersection |
| c. top row uses revIndex | yes (3 fail) | reference property, stepped 218, flip-top |
| d. views ORed (front and side tests combined with OR, an approximation of the described mutation) | yes (9 fail) | stepped, transformations, empty intersection |
| e. top ignored | yes (3 fail) | reference property, stepped 218, flip-top |
| f. pixelAt out of bounds returns true | yes (2 fail) | reference property, "frame extends outside the image" |
| g. whole image replaces the tight frame for the front | yes (1 fail) | only the reference property (random frames). The fixtures use 8x8 full-frame masks, so they cannot catch it. |
| h. count skipped for some voxels | yes (6 fail) | cube, stepped, reference property |
| i. status never 'empty intersection' | yes (1 fail) | empty intersection test |
| j. depth changes occupancy (side width scaled by D) | yes (1 fail) | occupancy identical for any D |

No mutation survived.

## 5. R5 bullets
- R5.1 (iff): the hull keeps a voxel when the front, side and optional top pixel are all true and nothing else (hull.ts L131-136). The reference property compares 300 random cases voxel by voxel, so the empty-volume and keep-everything degenerate implementations fail.
- R5.2 (outside the image is outside): `pixelAt` returns false out of bounds. Mutation f proves the test covers it.
- R5.3 (views used and constraint): `viewsUsed` and `constraint` are returned (L142-148) and tested at L196-210.
- R5.4 (note only for two-view, informational): `notes` holds `TWO_VIEW_NOTE` only for two-view (L149). `status` stays `ok`, and a property over 50 random two-view inputs checks that it never throws. The note text says "front width times the side depth", which is the same as the requirement's "product of the extents".
- R5.5 (identical results in any view order): `reconstructHull` is deterministic, with no randomness or time dependence. The order test uses 3 views through `parseViewList`. It does not permute two-view input. This is minor, because two-view input has only two orders, and a mirror property covers the left/right case.

## 6. R1.2 network stub
I added `void fetch("http://x")` at the top of `reconstructHull` in the copy. The R1.2 test failed, so it does detect a fetch call. The test title mentions `sendBeacon`, but the test stubs `fetch`, `XMLHttpRequest`, `WebSocket` and `EventSource` only. This is minor and cosmetic.

## 7. Real-bug search
- Timing on the copy (full 256x256 masks, three views):
  - 64^3: 12 ms.
  - 128^3 (2.1 M voxels): 38 ms.
  - 256^3 (16.8 M voxels): 299 ms.
  - At 256^3 the occupancy array is 16.8 MB. Process RSS was 76 MB, and array buffers totalled about 20 MB.
- Indexing: `(j*nz+k)*nx+i` is computed in doubles, so there is no overflow below 2^53. The lookup tables are `Int32Array` and hold pixel coordinates only.
- Inputs are not mutated (checked: the mask bytes are unchanged after a run).
- There is no voxel cap. An absurd resolution would reach `new Uint8Array(n)` and throw a raw `RangeError`. `coder-notes.md` L23 says plainly that the cap is deferred to Task 8 (R7), and nothing in hull.ts or the notes claims otherwise. This is fine for this task.
- Typed arrays: the tests pass `Uint8Array` masks from `validateMask`. `pixelAt` uses `=== 1`, and `validateMask` (Task 2/3) enforces 0/1, so there is no edge case.

## 8. Commands I ran myself
- `npm test`: 5 files, 85 tests passed.
- `npm run typecheck`: clean.
- `npm run check:deps`: "Dependency allowlist OK (13 packages)".
- The mutation runs and the timing run on the exported copy, which I removed afterwards.

## 9. Coder-notes claims
- "24 tests, 85 in the suite": true.
- "Reference uses a different pixel-picking method": true (see section 2).
- The "test I had to fix": the committed warnings test (L223-235) uses a triangle with a comment explaining that the comparison crops to the tight box. That matches the notes. I cannot see the earlier version in the single commit.
- The notes say the hull equals the reference on 300 cases. The test uses numRuns 300, so that is true.

## Findings
No blockers. Two minor notes: the test title names `sendBeacon` without stubbing it, and the order-permutation test covers three-view input only.
