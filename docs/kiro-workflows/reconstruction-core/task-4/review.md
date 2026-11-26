# Task 4 review: Sizing and depth

Done by a separate reviewer agent after commit 635e779. It is not a self-review by the coder session. Scope: commit 635e779, plus the `validateMask` change and its new test from commit 495ac6e. No tracked source was edited. Mutations ran on a `git archive 635e779` copy in `scratch/rv4/`, which has been deleted.

**Verdict: approved.** No blockers. Two minor items and notes below.

## Reproduced myself
- `npm test`: 4 files, 60 tests passed. `npm run typecheck` passes. `npm run check:deps`: allowlist OK (13 packages).
- The test file has 12 `it` blocks, as the coder notes say.
- Hand arithmetic compared with `sizeFromFrames` (identical to the printed digits):

| H | front w x h | side w x h | D | W = H*fw/fh | D0 = H*sw/sh | depthScale |
|---|---|---|---|---|---|---|
| 1.7 | 333 x 777 | 211 x 787 | 0.9 | 0.72857142857 | 0.45578144853 | 1.97463061 |
| 0.37 | 1 x 3 | 7 x 11 | none | 0.12333333333 | 0.23545454545 (D = D0) | 1 |
| 123.456 | 640 x 480 | 97 x 1013 | 2.5 | 164.608 | 11.82155182 | 0.21147815 |

- Top warning by hand: top 300x300 against W=1, D=1.5. Aspect 1.00, wanted 0.6667, relative difference 50%. The message reads "(1.00) ... (0.67) by 50%". Correct. A narrower top (150x300) gives 0.50 vs 0.67, 25%, and also warns correctly.

## Requirements check
- R4.1 (H positive, finite, default 1): `assertPositiveFinite(H)` in `sizing.ts`. Rejects 0, negative, NaN, +/-Infinity, string, null (test "height"). The default of 1 is not set here. `H` is a required argument, so the default belongs to the caller. That fits the UI/pipeline tasks (12 and 14). Not a defect.
- R4.2: `W = H*front.w/front.h`, `D0 = H*side.w/side.h`. Covered by a hand-computed test and a property test on W/H and D0/H.
- R4.3: only the aspect of each frame is used. Offsets, absolute pixel size and the frames' pixel heights are ignored. Test "pixel offsets and absolute sizes ... do not matter". Both views are scaled to the same H by construction. Nothing in `sizing.ts` suggests the pixel heights must match. The tight bounds as the default frames and the alignment controls are outside this task (Task 2 frames, Spec 2 alignment).
- R4.4 (physical side): D must be positive and finite (test "depth": 0, -1, NaN, Infinity, '2', null). `depthScale = D/D0`. The property test shows x and y unchanged and z scaled by `D/D0` across a 3x4x5 grid. The wording "stretches or compresses the side profile horizontally; preserves the silhouette pattern, not the proportions" appears in the test title "keeps the silhouette pattern but not the proportions". The doc comment says "how much the side profile is stretched along Z". Nothing contradicts the wording. The code comment "Occupancy never depends on D (sampling is normalized)" is a design claim with no hull yet to test. See minor item 1.
- R4.4 occupancy unchanged: not covered here. The notes say so, and nothing in this commit claims otherwise. Expected in Task 5, but see minor item 1.
- R4.5: the 5% tolerance is a named constant. It warns beyond the tolerance and is silent within it. The "frame the top to W x D" half is not in this task. It belongs to the hull and its sampling (Task 5).
- R7.5 (invalid sizes name the field): `height`, `depth`, `front frame.w` and `side frame.h` are checked.

## Mutation table (on the copy; baseline 12/12 pass)
| Mutation | Result | Caught by |
|---|---|---|
| `D ?? D0` restored (null-depth fix reverted) | 1 failed | "depth" (R7.5) |
| W from side frame | 2 failed | hand-computed; W/H property |
| D0 with h and w swapped | 3 failed | hand-computed; property; "depthScale is D / D0" |
| depthScale inverted (D0 / D) | 2 failed | "depthScale is D / D0"; z-scale property |
| tolerance 0.5 | 1 failed | boundary property |
| tolerance 0 | 2 failed | "no warning within tolerance"; boundary property |
| `Math.abs` removed from relative difference | **0 failed (survives)** | nothing |
| wanted = D/W (inverted) | 3 failed | all three warning tests |
| returned `D` ignored (always D0) | 2 failed | z-scale property; "longer D stretches z only" |

## validateMask (495ac6e)
Checked with a probe on a 2x2 mask:
- Rejected as `invalid-mask-data`: `'0000'`, `{length:4}`, `4`. The test covers all three. The probe also showed these are rejected: `null`/`undefined` (existing test) and a DataView (`mask-length-mismatch`, because it has no `length`).
- Accepted: Uint8Array, plain boolean array, plain number array.
- Float32Array is accepted because it is a view. Values are coerced by truthiness, as for any other numeric data. This is fine.
- A sparse array of length 4 with no entries is rejected as `empty-mask`. One with entries at 0 and 3 is accepted, with holes read as false. That matches the Task 3 review's note and is harmless.
- This closes the Task 3 minor finding. Its other half, `['0','0','0','0']` becoming all-true, is still accepted because it is an array. That was only an observation and has no reachable caller.

## Findings
- **Minor 1, `tasks.md` Task 5 / coder-notes.** The notes say "the occupancy half is tested in Task 5". Task 5's test list in `tasks.md` (lines 41 to 45) does not mention "occupancy is unchanged for any D". Task 12 only checks a depth move in Playwright. The requirement could be dropped by accident. Add "occupancy identical for any positive D" to the Task 5 tests (the hull must take size and D, or show it ignores them).
- **Minor 2, `sizing.test.ts` lines 100 to 125.** The top-warning tests only use tops wider than W:D (plus +2%). Removing `Math.abs` from `topAspectWarning` passes all 12 tests, but a top view more than 5% narrower than W:D would then not warn. The current code is correct (probe: 150x300 against W:D 0.67 warns at 25%). Add one narrower case, for example `{w:100,h:300}`.
- **Note.** The default H = 1 is not applied in `sizing.ts` (callers pass it). The tight-bounds frames and the top-framing half of R4.5 are in other tasks.

## Coder-notes claims
- Function signature and formulas: true.
- "12 tests": true.
- "A bug the tests found" (null becomes D0): confirmed by mutation, reverting makes the "depth" test fail.
- "60 tests, typecheck": reproduced.
- Occupancy deferral: stated honestly.
