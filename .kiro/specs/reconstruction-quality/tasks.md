# Tasks: Reconstruction quality (Spec 6; Stage 1 approved by Ramsi 2026-12-01, Stage 2 not yet approved)

Each task is one implement step plus one separate review. Records go in `docs/kiro-workflows/reconstruction-quality/task-<id>/`. No app code changes before checkpoint Q. Experiment code lives in `tools/quality/`; pure helpers it needs go in new files in `src/reconstruction/`, not wired into the app. Validate each task with its own affected tests, `npm run typecheck` and `npm run check:deps`.

## Schedule

The submission is due 2026-12-04 14:00 PST, and Spec 3 and Spec 5 remain. If checkpoint Q is not reached within about one day of starting, the run stops and Ramsi decides what to drop.

## Stage 1 (up to checkpoint Q), resolutions 64 and 128

- [x] Q1. Reference check and metrics (pure)
  - Status: done in commit `61a2854`. Ran Blender 5.2.3 headless (`tools/blender/make-reference-union.py`, one run), `npm run quality:test` (41 tests passed), `npm run quality:baselines` (36 rows, 98 s), `npm run typecheck` and `npm run check:deps` (clean). Review APPROVED, no findings. Not run: full `npm test`, Playwright (no `src/` change). Record: `docs/kiro-workflows/reconstruction-quality/task-Q1/`.
  - Check each `docs/fixtures/blender-<name>-model.obj` for closedness and overlapping parts. Where parts overlap, build the boundary of their exact union in Blender (development aid), keeping holes and separate parts, no remesh; save beside the original, record the steps, and report agreement with the truth intervals (R3.2). If this becomes a substantial modeling or tooling job, stop and report the specific blocker.
  - `tools/quality/metrics.ts`: volume scores from the truth intervals, surface error against the reference surface, boundary displacement and projected area change per view, components, genus, thin-part widths, validity checks, axis-aligned share (diagnostic), cost (R3.3).
  - `tools/quality/run.test.ts` with its own Vitest config: runs S0, strict Blocks and Smooth (distance) on the six shapes at 64 and 128; writes `results-baselines.json`.
  - Tests: the R3 property ideas.
  - _Requirements: R1, R2, R3_
- [x] Q2. Same-camera renders
  - Status: done in commit `6d70de8`. Ran `npm run quality:render-data` (12 manifests, 48 meshes), `npm run quality:sheets` (12 PNGs, 1920 x 1328, no page error), `npm run typecheck`, `npm run check:deps` and `npm run build` (no render page in `dist/`). Review APPROVED, no blockers. Only torso-128, mug-128 and chair-128 were opened by eye. Not run: full `npm test`, Playwright e2e, `quality:test` (no `src/` change). Record: `docs/kiro-workflows/reconstruction-quality/task-Q2/`.
  - A dev-only Three.js page captured with Playwright (decision, Ramsi): fixed camera and framing per shape, fixed lighting, the candidate name in the image, the reference surface beside them, one contact sheet per shape (R3.4). The page is not part of the shipped app build.
  - _Requirements: R3.4_
- [x] Q3. Smoothed field with the existing extractor: S2 (pure)
  - Status: done in commit `2993b12`. Ran `vitest run src/reconstruction/field.test.ts src/reconstruction/distance.test.ts` (24 passed), `npm run quality:test` (41 passed), `npm run quality:s2` (258 s, hashes of 36 existing runs unchanged), `npm run typecheck`, `npm run check:deps`. S2 result: pass on the organic path; one extractor-related failure (torso at 128, voxel 0.5: 24 edges shared by four triangles from 12 checkerboard faces), not enough to justify Q3b. Review APPROVED, no blockers. Not run: full `npm test`, e2e, renders of S2. Record: `docs/kiro-workflows/reconstruction-quality/task-Q3/`.
  - `src/reconstruction/field.ts` (new, not wired): exact 3D signed distance of an occupancy grid (the same distance method `distance.ts` uses in 2D), separable Gaussian smoothing with per-axis sigma, physical and voxel-relative settings (R4.2).
  - S2 = this field + the existing surface nets from `distance.ts`. Harness runs both smoothing settings at 64 and 128.
  - Tests: the R4 property ideas for the field and the extractor.
  - Ends with a written S2 result: pass, or the specific failure that marching cubes could fix.
  - _Requirements: R4.1 (S2), R4.2_
- [x] Q3b. Marching cubes: S1 (pure), ONLY IF Q3 records an S2 failure that marching cubes could fix
  - Status: built in commit `899d38a` (`src/reconstruction/marchingCubes.ts`, `runS1` in `tools/quality/candidates.ts`). `marchingCubes.test.ts` 9 passed; `npm run quality:s1` passed (472 s, 72 cells); `npm run typecheck`, `npm run check:deps` clean. All 72 S1 meshes valid; the 6 S2 failures (torso 128 voxel 0.5, five chair cells) are manifold under S1. Cost 1.74 to 2.0 times the triangles of S2. Normal-angle 95th percentile on organic cells averages 1.0 degree higher than S2. Existing hashes unchanged. Review APPROVED. Not run: full `npm test`, e2e, renders of S1. Record: `docs/kiro-workflows/reconstruction-quality/task-Q3b/`.
  - `src/reconstruction/marchingCubes.ts` (new, not wired), case table in TypeScript, no dependency. Same field as S2.
  - _Requirements: R4.1 (S1)_
- [x] Q4. Continuous rounded field: S3 (pure)
  - Status: done in commit `90225c8`. Ran `roundField.test.ts` (17 passed), full `npm test` (33 files, 343 tests passed), `npm run typecheck`, `npm run build` (no render page or roundField code in `dist/`), `npm run check:deps`, `npm run quality:s3` (84 cells, 565 s; hashes of s0, blocks and smooth unchanged). At 128, physical 0.016 is the only setting that passes every computed organic gate; at 64 none does. S3 beats S2 on head, bottle and mug and loses slightly on torso; unsmoothed S3 leaves the torso terraces. Review APPROVED, no blockers. Not run: Playwright e2e; only torso-128 and bottle-128 sheets opened. Record: `docs/kiro-workflows/reconstruction-quality/task-Q4/`.
  - `src/reconstruction/roundField.ts` (new, not wired): the superellipse test as a continuous value with sub-pixel run extents from the per-view 2D distances, intersected with the strict hull field, extracted with the extractor chosen in Q3 or Q3b. Runs with and without light field smoothing.
  - Renders of S2, S3 (and S1 if built) beside the baselines and the reference.
  - Tests: the R4 property ideas for S3, including the axis-aligned ellipsoid case.
  - _Requirements: R4.1 (S3)_
- [ ] **Checkpoint Q (stop/go).** Show Ramsi the results tables and renders at 64 and 128. Apply R7.1. She decides: which candidate goes on, the outline tolerance, whether local depth is tested, and the control changes in the app. Record in the DevLog.

## Stage 2 (only after go)

- [ ] Q5. Local depth experiment (R5), on the chosen candidate, all six shapes, reported per shape.
- [ ] Q6. Real-drawing evaluation (R7.2) on Ramsi's drawings; decide on input processing (R6.1).
- [ ] Q7. Wire the chosen pipeline into the worker and the Surface control (R8); e2e run; existing hashes unchanged.
- [ ] Q8. Final measurement at 64, 96 and 128 (R7.4), full suite, final review, DevLog.
- [ ] **Final acceptance (R7.3).** Ramsi accepts from the renders and her own drawings in the app.

## Estimate

Estimates from past runs (about 25 credits for a small pure task with one review; larger tasks and fix rounds cost more). They are not a cap.

| Part                            | Tasks  | Estimate           |
| ------------------------------- | ------ | ------------------ |
| Stage 1 (Q1 to Q4, without Q3b) | 4      | 130 to 270 credits |
| Q3b, only if needed             | 1      | 40 to 80 credits   |
| Stage 2 (Q5 to Q8)              | 4      | 120 to 250 credits |
| Total                           | 8 or 9 | 250 to 600 credits |

Q1 is the largest task (reference check, possibly Blender work, and the surface metrics). Wall time: stage 1 about half a day to a day of workflow time; stage 2 about the same.
