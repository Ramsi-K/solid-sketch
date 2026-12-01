# Task Q5 coder notes: combined pipeline in the repo, local depth corrected

## What changed
- `src/reconstruction/roundField.ts` (pure, still not wired into the worker or UI):
  - `extractor: 'nets' | 'mc'` option on `reconstructRound` (default `'nets'`, so the Q4 S3 output is unchanged). `'mc'` calls `extractMarchingCubes`.
  - `localDepth?: boolean` (default off). In a height row where the front view has two or more runs, each separated run gets its depth capped at its own width. The main body run keeps the depth the side view gives it (R5.2).
    - Main body run = the widest run of the row; runs as wide as the widest within 1e-9 all count as main (so a pair of equal legs is treated alike). With one run nothing changes.
    - The offline file computed `originalB + (min(originalB, aHalf) - originalB)`, which is `min(originalB, aHalf)` for every run of a split row, body included. That is the correction.
  - Exports `COMBINED_SMOOTHING` (physical radius 0.016), `ROUNDED_DEFAULT_RESOLUTION` (128) and `LOCAL_DEPTH_NOTE` (assumption label, added to `notes` only when `localDepth` is on).
- `src/reconstruction/roundField.test.ts`: 6 new tests (23 total in the file, all pass).
- `tools/quality/candidates.ts`: `runS4` (combined pipeline, typed-array accounting). `tools/quality/s4.test.ts` + `npm run quality:s4`: the Q5 measurement. Output: `results-s4.json` in this folder.
- `docs/.../offline-combined/roundField-combined.experimental.ts` stays evidence only. `tsconfig.json` includes only `src`, `tools/**/*.ts` and `vite.config.ts`, and vitest includes only `src/**/*.test.*` (or `tools/quality/*.test.ts` in the quality config), so neither tsc nor vitest picks it up (inspected the configs; `npm run typecheck` passes with the file present).

## What I ran
- `vitest run src/reconstruction/roundField.test.ts`: 23 passed. New tests: off-by-default byte equality (option absent vs `false`); arms capped at their width (0.30 on a 0.30 wide arm, against 0.806 without) while body columns are sample-for-sample identical in every row, on a generated body that is 0.4 wide and 0.8 deep with separate arms; single-run figure unchanged byte for byte; property test (25 runs): local depth never adds a voxel and changes only rows whose front view has two or more runs; marching cubes uses the same field as surface nets and is watertight, consistently wound, positive volume, with and without local depth; determinism of mesh bytes.
- `vitest run src/reconstruction` (all 16 files): 225 passed.
- `npm run typecheck`: clean. `npm run check:deps`: allowlist OK (13 packages).
- `npm run quality:s4` (140 s, one run): passed. 4 organic shapes at 64, 96, 128, local depth off and on (24 cells), plus the six shapes' S0, Blocks and Smooth (distance) hashes at 64 and 128. Blocks, S0 and Smooth hashes: all 36 unchanged against `results-baselines.json`.
- One temporary check (file deleted afterwards): `runS3` with physical 0.016 at 64 on the four organic shapes reproduces the Q4 mesh hashes in `task-Q4/results-s3.json`, so the default S3 path is unchanged.
- Not run: full `npm test`, Playwright, `quality:test`, renders of S4. Not re-run: the Q4 S3 grid, offline experiments.

## Results (`results-s4.json`; same metrics and gates as Q4, computed for the four organic shapes)
Normal-angle p95 against the reference, in degrees (S0 baseline in brackets; Q4 S3 + 0.016 + surface nets at 64 and 128):

| shape | res | off | local depth on | S0 | S3 nets |
|---|---|---|---|---|---|
| torso | 64 / 96 / 128 | 35.0 / 35.0 / 34.9 | 26.2 / 27.3 / 26.1 | 55.9 / 58.7 / 60.5 | 33.5 / - / 33.7 |
| head | 64 / 96 / 128 | 27.7 / 27.2 / 26.8 | 27.7 / 26.9 / 26.7 | 43.9 / 45.0 / 47.3 | 28.3 / - / 27.1 |
| bottle | 64 / 96 / 128 | 20.4 / 16.5 / 15.2 | same | 29.2 / 27.4 / 29.7 | 19.1 / - / 15.7 |
| mug | 64 / 96 / 128 | 30.1 / 29.7 / 30.0 | 30.1 / 31.3 / 29.8 | 43.8 / 42.2 / 42.1 | 29.0 / - / 29.0 |

Gates (validity, outline p95 <= 0.008, topology, thin parts, missing volume, normal error lower than S0 on 3 of 4; the visual gate is Ramsi's):
- 128, local depth off: all computed gates pass. 96, off: all pass. 64: head and mug fail the outline gate (as in Q4).
- 96 and 128, local depth on: the torso fails the thin-part gate (see below). Everything else passes. At 64 on passes the thin-part gate (voxel is larger).
- All 24 meshes are valid (finite, closed, consistently wound).
- The marching cubes surface is not claimed to look better than surface nets; compare the normal p95 against the S3 column only as a sanity check. No render of S4 was made in this task.

Cost (single runs, wall time noisy because other work was running: bottle 128 took 2458 ms, head 128 764 ms, torso 128 835 ms; treat as an order of magnitude, 0.5 to 2.5 s at 128):
- Triangles at 128: 232k to 341k (torso 341,172 off, 327,656 on). Cap is 1,200,000. At 96: 131k to 191k. At 64: 58k to 85k.
- Typed arrays held by the app path (field, view tables, marching cubes case bytes and edge table, mesh): about 6 MiB at 64, 18 MiB at 96, 40 to 42 MiB at 128. The budget is 512 MiB. This counts the large arrays only, not a process measurement; the transient 2D distance arrays and the OBJ text are not included (the OBJ text for 340k triangles is a few tens of MiB more).

## Local depth correction, verified
- Generated body deeper than wide (body 0.4 wide, 0.806 deep at 128, arms 0.30 wide): local depth off, arm depth 0.806; on, arm depth 0.2999 (x extent 0.304), body depth 0.806 in both. Body columns are identical sample for sample (unit test), so body depth is unchanged and the arms are rounded to their width.
- Torso at 128 (`torsoSections` in the results file): at height 0.35 to 0.55 the body loop depth is identical off and on; arm depth goes from 0.156 to about 0.124. The old offline code capped the body run too.

## Finding: torso arm width falls below the reference with local depth
At 128 the arm's smaller extent is 0.124 on (0.140 off); the reference arm is 0.1367 and S0 is 0.1365. The shortfall (0.0125) is more than one voxel at 96 and 128, so the Q1 thin-part gate fails with local depth on. The arm width in x is correct (0.139); depth is 0.124, not the 0.139 the rule says.
Cause (inferred from the numbers, not tested): the capped circle is centered on the side run, while the top view shows the arm about 0.008 off that center (the baseline torso arm sections have cz 0.008). The top view then trims the circle into a lens, and the 0.016 smoothing takes a little more. A fix would center the capped section on the top view, which is a larger rule change and not made here. Local depth stays an optional assumption, off by default. Reported for Q6 and the reviewer; Ramsi can decide whether the label should mention it.

## Shoulder notch (side view of `offline-combined/torso-recommended-comparison.png`)
I opened that image and sliced the 128 mesh (a temporary script, not kept; the 0.2 to 0.5 profile in `torsoArmTopProfile128` of the results file is the lower arm, not the top). Slices at heights 0.66 to 0.89 of the torso height:
- 0.68 to 0.83: the shoulders are one front run, nothing is capped. At 0.84 to 0.87 the front view has three runs (two arm tops and the neck).
- With local depth the arm-top loop depth goes 0.166, 0.149, 0.125, 0.086 over 0.84 to 0.87 (without: 0.174, 0.166, 0.156, 0.127), while the neighbouring loop stays at 0.17. The cap follows the narrowing width of the rounded arm top, so the arm tip thins in depth faster than the shoulder around it. That pinch is the dimple at the top of the arm in the side view.
- Fix: none. Capping at the run's width is the rule; relaxing it near run tops would add a rule not in R5. Recorded as a limitation of local depth (assumption, off by default). With local depth off the dimple does not come from this cap.

## Review round 1 fix: tolerant main-body identification
Finding: the main body was the widest run with a 1e-9 tolerance, so two near-equal legs (100 and 101 px) with no body run gave one capped and one uncapped part.
- `assign()` in `src/reconstruction/roundField.ts` now treats every run at least `MAIN_BODY_FRACTION = 0.8` of the widest run in the row as main body (not capped). The fraction is exported and named in the option doc and code comment. The `LOCAL_DEPTH_NOTE` label is unchanged (it says parts separated from the body are limited to their width).
- Consequence of the rule: a part at 0.8 or more of the widest run in its row keeps its depth, so a body only slightly wider than its arms is not distinguished from them. Chosen threshold, not measured against real drawings.
- New test: "treats near-equal separated parts alike, with and without a wider body (main body fraction 0.8)": parts 30 and 31 px wide with no body (neither capped, depths within one voxel) and the same parts beside a 50 px body (both capped, depths within one voxel).
- Ran: `vitest run src/reconstruction`: 16 files, 226 passed. `tsc --noEmit`: clean. `npm run quality:s4` again (79 s): passed; the geometry numbers in `results-s4.json` are unchanged (only `when` and `wallMs` differ; the wall times are lower than before because less other work was running, so the earlier timing remarks are superseded: bottle 128 about 0.88 s, torso 128 about 0.84 s). The torso arm and shoulder-notch findings above are unaffected (arm and body widths differ by more than 0.8 in the rows involved; inferred from the unchanged output, not separately sliced).
- Not run: full `npm test`, Playwright.
