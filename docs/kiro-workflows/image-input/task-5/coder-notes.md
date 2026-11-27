# Task 5: Compatibility check
Written by the coder subagent. No review yet: when `review.json` and `review.md` appear next to this file, findings are fixed and listed below.
## Done
- `src/alignment/consistency.ts` (new, pure TypeScript, imports only core types): `lineProfiles(mask, frame, n = 64)` (rows and columns that hold an inside pixel; pixels outside the image or frame count as outside), `compareViews(views)` returning a `CompatReport` (`pairs`, `ok`, `findings`), and the constants `PROFILE_LINES` = 64 and `MAX_DISAGREEING_LINES` = 3.
- Pairs: height (front rows against side rows), width (front columns against top columns), depth (side columns reversed against top rows). A pair exists only when both its views are given, so two-view mode (no top) gives height only.
- Each pair holds `count`, `share`, `lines` (height: row from the top; width: column from the left; depth: top row from the back), `onlyFirst`, `onlySecond`, `ok` and a plain-language `message`, for the Task 11 panel. `findings` is the messages of failing pairs, or "The views agree."
- `compareViews` takes a list of `{ view, mask, frame }`, so the order of the list is free and tested. The side mask and frame are canonical.
- `src/alignment/consistency.test.ts` (19 tests, 8 of them property tests): identical views agree; a random voxel solid rendered by an independent copy of the convention gives 0 in every pair; the same with the core's `projectVoxel`; a shift of s lines gives 2s lines (listed exactly); a taller view gives the extra lines; erasing one line lists that line; order independence and symmetric count; two-view gives height only; depth pairing direction; the exact warning text and the 3-line threshold; all eight examples with tight frames have `count <= 3` in every pair (head and chair among them).
## Checks
- `npx vitest run src/alignment`: 19 passed.
- `npm run typecheck`: clean. `npm run build`: built (the usual chunk-size notice). `npm run check:deps`: allowlist OK (13 packages).
## Problems and notes
- No failures. All tests passed on the first run, so I read two assertions that could not fail (a tautology in the `lineProfiles` crop test, an unused report in the solid test) and removed them rather than keep them.
- The shell guard did not block anything; `scratch/guard-pause` and `reap-shells` were not needed.
- The tight-frame solid test uses full frames: three tight frames of one solid can differ in extent, so the equal-line comparison only holds for full frames.
## Not done here
- The purity test for `src/alignment` (Task 4 owns it; the folder did not exist before this task). No UI, no `Studio.tsx` change, no DEVLOG or tasks.md edit.
