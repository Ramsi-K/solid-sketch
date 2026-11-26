# Task 8 review: limits and measured memory

Reviewer: a separate reviewer agent, run after commit `42d897e` (not the coder, not a self-review). Only that commit was reviewed. No tracked file was edited. Mutations ran on a `git archive` copy (since deleted, see "Cleanup").

**Verdict: approved.** No blocker. Three minor findings and four notes below. The main one: tasks 9 and 10 in `tasks.md` do not carry the follow-up work that the design and notes promise.

## Commands (all mine, all bounded by `timeout`)

| Command | Result |
|---|---|
| `npm test` | 10 files, 134 tests passed (reproduced) |
| `npm run typecheck` | clean (reproduced) |
| `npm run build` | built, only the existing chunk-size warning (reproduced) |
| `npm run check:deps` | allowlist OK, 13 packages (reproduced) |
| `npm run measure:limits`, once, on the copy | passed; counts identical, times differ (below) |
| Mutation set, hand probes, input probes on the copy | below |

## R7, one by one

| Req | Verdict | Evidence |
|---|---|---|
| R7.1 budget measured on this machine, covering occupancy, extraction buffers, mesh buffers, OBJ text | **Partly met** | Budget 512 MB defined (`limits.ts:25`, design §9). Occupancy (16 MB at 256^3), the hull time and the face count are measured on real code. Mesh vertex/index buffers and OBJ text are synthetic (`tools/measure-limits.test.ts:89-125`). No extraction buffers exist yet, so none are measured. |
| R7.2 enforce voxel cap and triangle cap derived from the budget | **Partly met** | Voxel cap enforced in `hull.ts:47` (and so in `section.ts:60`). Triangle cap exists as `assertTriangleBudget` but nothing calls it yet (grep of `src/`: only `limits.ts` and tests). Caps come from the measurements (design §9). |
| R7.3 above the voxel cap: error with limit and size, no volume allocated | **Met** | `hull.ts:46-47`: `validateDims`, then `assertVoxelBudget`, before all of the lookup tables (`:62-76`) and the volume (`:78`). Probe: 300^3 gives `Resolution 300 x 300 x 300 is 27,000,000 voxels. The limit is 16,777,216 voxels. Lower the resolution.` |
| R7.4 above the triangle cap: stop before mesh buffers, error with cap and count | **Partly met** | `countExposedFaces` allocates nothing (read: scalars only) and the error states cap and count. No mesh code exists to stop. Wiring is Task 9. |
| R7.5 non-positive-integer resolution rejected naming the value; non-positive-finite dimension rejected | **Met for resolution** | `validateDims` runs first. Probed through `reconstructHull`: 1.5, -3, 0, NaN, Infinity and the string `'8'` all give `nx must be a positive integer, got <value>.` with `field` `nx`. Volume-dimension validation is Task 3 code, not in this diff. |
| R7.6 temporary extraction buffers allowed within budget | **Not testable yet** | No extraction method exists. Nothing in this commit contradicts it. |

## Is the synthetic mesh/OBJ measurement an honest way to close Task 8?

Yes, with one tracking gap. The synthetic nature is stated in four places: `measure-limits.test.ts:3-4`, the `note` field in `measurements.json`, the last row of the design §9 table ("uses synthetic buffers, because the real mesher and OBJ writer do not exist yet. It is repeated with real code in tasks 9 and 10") and the coder notes ("Limits of these measurements"). The checkerboard at the cap cannot be meshed by design (that is the point of the cap), so a synthetic worst case is the only way to put a number on the upper end. The task acceptance (measure at the caps on a full box and a checkerboard, record, set caps) is met.

The gap: `tasks.md` Tasks 9 and 10 do not list "wire `assertTriangleBudget` before mesh buffers", "re-measure with real code" or R7 in their requirement lines (Task 9 lists R8 only, Task 10 lists R9.1/9.2/9.4; the traceability row is `R7 | 3, 8`). The promise lives only in design §9 and the coder notes. If it is not added, R7.1 and R7.4 can be left half-done without any task failing. See finding 1.

## Hand checks of `countExposedFaces` (my own probe on the copy, all passed)

Index layout `(j*nz + k)*nx + i`, strides: i = 1, k = nx, j = nx*nz (`limits.ts:65,69`). Matches `voxelIndex` in `hull.ts:41-43`.

| Configuration | Expected | Got |
|---|---|---|
| L of 3 voxels in 3x3x3 (18 - 2*2) | 14 | 14 |
| 4 voxels meeting along i, k and j in 5x2x3 (24 - 6) | 18 | 18 |
| Hollow 3x3x3 shell, centre removed (54 outer + 6 cavity) | 60 | 60 |
| Edge-diagonal pair; corner-diagonal pair | 12; 12 | 12; 12 |
| 8 corners of 5x2x3 (j=0 and j=1 voxels at a corner are neighbours, so 4 stacked pairs of 10) | 40 | 40 |
| Row-end wrap: (4,0,0) and (0,0,1) in 5x2x3 are not neighbours | 12 | 12 |
| Layer wrap: (2,0,2) and (2,1,0) in 5x2x3 are not neighbours | 12 | 12 |
| Full 5x2x3 box, 2(10+15+6) | 62 | 62 |

(My first expectation for the corners case was 48. That was my arithmetic error, not the code's: with ny = 2 the two j layers touch.)

## Mutations (on the exported copy; run against all of `src/reconstruction`, 130 tests plus)

| Mutation | Result |
|---|---|
| Drop each of the six face checks (6 runs) | all 6 caught |
| `i === nx` instead of `nx - 1` | caught |
| `k === nz` instead of `nz - 1` | caught |
| Swap k and j strides | caught |
| Remove grid-boundary test for -i, +i, -k, +k (4 runs) | all caught |
| Remove grid-boundary test for -j and +j; `j === ny` instead of `ny - 1` | **survive, equivalent**: `occupancy[c - strideJ]` below 0 or `occupancy[c + strideJ]` past the end reads `undefined` on a typed array, so `!undefined` is true and the face is still counted. The j guards are redundant, not under-tested. k and i guards are needed because they wrap into the neighbouring row or layer. |
| `2 * countExposedFaces` to `countExposedFaces` | caught |
| `>` to `>=` in `assertTriangleBudget` | caught (cap test: `maxTriangles: 192` passes, `191` fails) |
| `<=` to `<` in `assertVoxelBudget` | caught (256^3 at the cap) |
| `!(requested <= max)` to `requested > max` | survives. Reachable only for a NaN product (e.g. `0 * Infinity`), which `validateDims` rejects first. Equivalent for every caller in `src/`. |
| Hull: remove the budget call; ignore `options.limits` | both caught |
| **Move `assertVoxelBudget` to just after `new Uint8Array(nx*ny*nz)`** | **caught**: `expected 1331 to be less than 1331` in "hull: errors with a LimitError and constructs no typed array as large as the volume". The Uint8Array spy works. |
| Move `assertVoxelBudget` to after the lookup tables, before the volume | survives. The spy watches only `Uint8Array`, and the tables are `Int32Array`. R7.3 as worded ("not allocate the volume") is still met by that order, but the real code is stricter (check first) and the test does not pin it. See finding 3. |

## Numbers

Claims in design §9 against `measurements.json`: 786,432 = 12 * 256^2 (json `fullBox[3].triangles` 786432) ✓. Checkerboard 100,663,296 = 6 * 256^3 ✓ (message string matches). Head strict 38,120 / 156,544 / 352,460 / 628,560 ✓; round section 596,248 and 247 ms ✓; full box hull 157 ms ✓ (156.5); reject 63 ms ✓; synthetic 34 / 17 / 122 MB ✓; 424.5 MB ✓; Node 22.14, 15.7 GB ✓.

My single re-run: triangle counts, voxel counts and the checkerboard message are identical. Times differ (full-box 256 hull 156.5 ms recorded vs 370.8 ms mine; reject 63.4 vs 97.8 ms), so the ms figures are noisy and should not be quoted as specs. **Synthetic worst case peak increase over baseline: 411.4 MB in my run (recorded 424.5 MB), about 80% of 512 MB.**

Fairness of "inside the 512 MB budget but at 83% of it": the sentence is accurate and it states the percentage, and the design adds the mitigation (Blob parts or a lower cap). Three caveats to read it with:
- The 424.5 figure is `maxRSS` minus the baseline `maxRSS`, taken at the end of a single process that earlier built ~70 MB of arrays (`arrayBuffersMB: 71` before the synthetic phase). So it over-counts the phase, but a real pipeline also holds the 16 MB occupancy, so the over-count is partly offset.
- The OBJ text is built in 20,000-line chunks and joined, so it exists twice for a moment (heap 349.5 MB). A download that copies the text into a `Blob` adds ~122 MB more and would pass the budget. The design says to use `Blob` parts for that reason. Task 10 must do it.
- The vertex bound `V = 2T` is the count for one separate quad per exposed face. A fully unwelded triangle mesh needs `3T` vertices, ~17 MB more positions and ~40 MB more OBJ text. The design table calls 2T "the unwelded upper bound", which is not right for triangles in general. It is right for option A (culled quads) only. See finding 2.

Does the margin justify keeping 1.5M triangles? For this task, yes: the head at 256^3 is 628,560 triangles (42% of the cap), so the cap only bites on unusual shapes, and the design says the cap may fall when Tasks 9 and 10 measure real code. It is a provisional "final" value, and design §9 says "kept as the final caps" and "may drop" in the same section. Acceptable, but wording it as provisional would be cleaner.

`process.resourceUsage().maxRSS` is a per-process high-water mark, so each `peakRssMB` in the file includes earlier rows. The only rows whose memory the design quotes are the synthetic row (the final, largest phase, so the max is attributable to it) and the occupancy size. No quoted row is misleading. The head rows' `peakRssMB` (e.g. 124.2 at n=256 against `rssMB` 110.1) carry earlier phases and should not be read as per-case cost.

## LimitError (R7.3 wording)

`limits.ts:29-39`: code `voxel-cap` / `triangle-cap`, `field` `resolution` / `triangles`, `limit` and `requested` as numbers, `name` `LimitError`, extends `ReconstructionError`. Messages use `toLocaleString('en-US')` (thousands separators). 1e200^3 gives `requested: Infinity` and is rejected (tested). Minor cosmetic: the message prints each 1e200 side as a 200-digit string.

## Other checks

- The `limits` option on `HullOptions` is not read by anything in `src/ui` (grep: `limits`/`LIMITS` appear only in `hull.ts`, `limits.ts` and tests). `Compare.tsx` and `fixtureCatalog.ts` use the default. It is a TypeScript option, not a URL, query or message field, so the page cannot raise the cap. A future worker boundary must not forward it from a message (note 3).
- The pages still work at their resolutions: the 134 tests include `fixtureCatalog.test.ts` (head at 64^3) and the build is clean.
- R1: `limits.ts` has no imports besides local modules; no `fetch`, `XMLHttpRequest`, `WebSocket` or URL. `tools/measure-limits.test.ts` imports `node:fs` and `node:os`, is outside `npm test` and outside the app bundle. No new dependency (`check:deps` OK, `package.json` change is one script).
- Coder notes against the commit: 14 tests in `limits.test.ts` ✓, 134 total ✓, 150 property runs ✓, `16,777,216` and `16,842,752` in the message ✓, spy test ✓, `section.ts` inherits the cap ✓ (`section.ts:60` calls the hull; the 11^3 test passes). "A mistake in my own test": consistent with the final test, whose comment explains one quad per voxel face (`limits.test.ts:123`), but the history is not in this single commit, so I could not check the first version. Nothing in the notes claims the triangle cap is wired, and nothing claims a real mesh was measured.

## Findings

1. **Minor, `.kiro/specs/reconstruction-core/tasks.md` (Tasks 9, 10, traceability row 116).** The follow-ups that close R7.1 and R7.4 (wire `assertTriangleBudget` after the hull and before any mesh buffer; re-measure peak memory with the real mesher and the real OBJ writer using a `Blob` of parts; revisit `maxTriangles`) are in design §9 and the notes, not in the tasks. Add them and R7 to those tasks. Until then, R7.4 is only checked as a pure function.
2. **Minor, `design.md` §9 table, synthetic row.** "Unwelded upper bound" (`V = 2T`) holds for separate quads (option A). If Task 9 picks a method with 3 vertices per triangle, the synthetic peak understates it by roughly 50 MB, which would put it near the 512 MB budget. Say "one quad per face" or re-run with `V = 3T` in Task 9.
3. **Minor, `src/reconstruction/limits.test.ts:66-81`.** The spy counts only `Uint8Array`. Moving the budget check below the `Int32Array` lookup tables passes. A request such as nx = 1e9 would then allocate a 4 GB table before being rejected. The current code is correct (check first); add `Int32Array` to the spy or assert that nothing is allocated when the check fails, to keep it that way.

Notes (not findings): (a) the j-direction boundary guards in `countExposedFaces` are redundant, harmless; (b) recorded times are noisy (2x between runs), quote counts not milliseconds; (c) `HullOptions.limits` can raise the cap; keep it out of any worker message; (d) design §9 says the caps are "final" and also "may drop"; treat as provisional until Task 10.

## Cleanup

`scratch/rv8/` was created from `git archive 42d897e` with `node_modules` as a junction. The junction was removed first (`node_modules` in the repo is intact, 50 entries) and the contents deleted. The empty directory `scratch/rv8` could not be removed because Windows reports it in use by another process. It is git-ignored and empty. `git status` shows no tracked change.
