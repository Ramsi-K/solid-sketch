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
