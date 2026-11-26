# Task 4: Sizing and depth

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file.

## Done
- `src/reconstruction/sizing.ts`: `sizeFromFrames(H, frontFrame, sideFrame, D?)` returns `{ size: {W, H, D}, D0, depthScale }`. `W = H * frontW / frontH`, `D0 = H * sideW / sideH`, `D` defaults to `D0`. `topAspectWarning` warns when the top frame's width-to-depth ratio differs from `W : D` by more than 5%, and the message carries both ratios and the percentage.
- `src/reconstruction/sizing.test.ts`: 12 tests.

## A bug the tests found
The first version used `D ?? D0`, so `null` as a depth silently became the default depth. The invalid-depth test failed on it. Fixed to `D === undefined ? D0 : D`, so only `undefined` means "use the default".

## What this task does not prove
R4.4 says changing D leaves voxel occupancy unchanged. This task only proves the physical side: voxel centers scale in z by `D / D0` while x and y stay the same. The occupancy half is tested in Task 5 with the hull, because the hull does not exist yet.

## Scope for the reviewer
- Commit of this task, plus the small `validateMask` change from the Task 3 review (array or typed array only, commit `495ac6e`), which the Task 3 notes said would be covered here.

## Checks run
- `npx vitest run src/reconstruction`: 4 files, 60 tests passed.
- `npm run typecheck`: passes.

## After the review
- Verdict: approved by a separate reviewer agent, run after the commit. No blockers, 2 minor findings, 1 note.
- Minor finding taken: no test used a top view narrower than `W : D`, so removing `Math.abs` in `topAspectWarning` survived all 12 tests. Added a narrower-top test (13 tests). I re-ran the mutation myself: with `Math.abs` removed the new test fails; the source is restored.
- Minor finding taken: `.kiro/specs/reconstruction-core/tasks.md` Task 5 now lists "occupancy is identical for any positive depth D" so R4.4 is not dropped.
- The reviewer confirmed nothing in `sizing.ts` contradicts the depth wording, and that `validateMask` now rejects strings and `{length: 4}` objects while accepting typed arrays. A Float32Array is accepted (values coerced by truthiness) and a sparse array reads holes as false. Both were judged fine.
- The reviewer's mutation checks restored `D ?? D0` and other changes on a copy; the null-depth fix is covered by a test.
