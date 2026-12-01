# Tasks: Reconstruction quality (Spec 6; Stage 1 done; Stage 2 approved by Ramsi 2026-12-01)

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
- [x] **Checkpoint Q (stop/go).** Show Ramsi the results tables and renders at 64 and 128. Apply R7.1. She decides: which candidate goes on, the outline tolerance, whether local depth is tested, and the control changes in the app. Record in the DevLog.
  - **Decision (Ramsi, 2026-12-01): go, with a combined pipeline.** S3 continuous rounded field + optional local depth + physical Gaussian field smoothing radius 0.016 + marching cubes, default resolution 128 on the rounded path.
  - **Evidence:** the Stage 1 package (`docs/kiro-workflows/reconstruction-quality/checkpoint-q/`) and Ramsi's offline combination experiment (`docs/kiro-workflows/reconstruction-quality/offline-combined/`, inspected, not re-run: 56 cases screened at 64, 32 confirmed at 128 with 20,000 samples per direction). Torso at 128 against S3 + 0.016 + surface nets: normal p95 33.7° → 26.1°, excess 6.61% → 4.47%, missing 0.58% → 1.41%; arm depth 0.156 → 0.124 (width 0.139). Most of the gain comes from local depth; bottle unchanged, head and mug within about 1°.
  - **Extractor: marching cubes,** chosen for robustness: it made the six non-manifold surface-nets cases from Stage 1 manifold. It is not claimed to look better: on the same field the normal p95 differs by at most 1.2° in either direction, at 1.8 to 1.9 times the triangles.
  - **Local depth: separated parts only,** preserving the main body's depth (R5.2). Off by default, labelled as an assumption. The offline code caps every run in a split row, including the body; that differs from R5.2 and is corrected in Q5.
  - **Resolution:** 128 is the default for the rounded path; lower resolutions stay available for faster previews. Other paths keep their defaults.
  - **Outline tolerance:** stays 0.008 at p95 (the recommended setting measured 0.0043 to 0.0073 at 128 on the four organic shapes in the offline run).
  - **Limitations recorded:** the offline results cover synthetic organic fixtures only; no real drawings; no worker or app run; single-run timings with other work running; memory not measured for the combined path; at 64 no S3 setting passed every Stage 1 gate (head and mug outline); a small notch at the top of the arm is visible in the side view of the offline torso render; mechanical objects stay on the unchanged strict path.

## Stage 2 (approved 2026-12-01; real organic drawings are an extra check when Ramsi supplies them, not a blocker)

- [x] Q5. Combined pipeline in the repo, with local depth corrected
  - Status: done in commits `8dc4a20` and `996e9b2`. Ran `vitest run src/reconstruction` (16 files, 226 passed), `npm run typecheck` (clean), `npm run check:deps` (OK), `npm run quality:s4` (24 organic cells at 64, 96 and 128 with local depth off and on; 36 of 36 Blocks, S0 and Smooth hashes unchanged). Local depth verified on a generated body 0.4 wide and 0.8 deep (body columns identical, arms capped at their width) and on the torso. Local depth on at 96 and 128: the torso arm depth is 0.124 against a reference 0.1367, so the thin-part gate fails; the cause is inferred, not tested. Shoulder notch: cause recorded (the cap follows the narrowing arm top), no fix, kept as a limitation. At 64 the head and mug fail the outline gate. Cost at 128: 232k to 341k triangles, about 42 MiB of large typed arrays (not a process measurement). Review round 2 APPROVED, no blockers (reviewer did not re-run suites). Inspected only: the offline torso comparison image. Not run: full `npm test`, Playwright e2e, renders of S4. Record: `docs/kiro-workflows/reconstruction-quality/task-Q5/`.
  - Extend `src/reconstruction/roundField.ts` (pure): marching cubes extractor, physical smoothing 0.016, optional local depth that caps only the separated runs of a split row and leaves the main body run unchanged (R5.2). Use `offline-combined/roundField-combined.experimental.ts` as the starting evidence, not as code to copy unchanged.
  - Verify the correction on the torso and on a generated body that is deeper than it is wide with separate arms (body depth unchanged, arms rounded). Investigate the shoulder notch and record its cause and fix or limitation.
  - Re-measure only what the change affects: the combined pipeline on the four organic shapes at 64, 96 and 128 with the Stage 1 harness, cost (time, peak typed-array bytes, triangles), and the Blocks hashes unchanged.
  - _Requirements: R4, R5, R7.4_
- [x] Q6. App integration
  - Status: done in commit `8e894ce`. Ran `vitest run src/workers src/ui src/export` (6 files, 36 passed), `npm run typecheck` (clean), `npm run check:deps` (OK), `npm run e2e` (build + Playwright, 24 passed, including the 17px text and 34px icon test and the no-external-requests test). Rounded field path = Surface Smooth (distance) with Rounded shapes on; Local depth switch off by default; default 128 on that path, 64 and 96 selectable; displayed dimensions match downloaded OBJ bounds within 0.0006 for torso, head and bottle. No file in `src/reconstruction/` changed (`git diff 5b3c2ab 8e894ce -- src/reconstruction` empty). Inspected only: the drawn-set screenshot; torso, head and bottle previews were checked by assertions, not by eye; the reviewer did not re-run suites. Not run: full `npm test`, Blender import, browser worker time and memory at 128 (Q7). Record: `docs/kiro-workflows/reconstruction-quality/task-Q6/`.
  - Run the combined pipeline in the existing worker for the rounded path, behind the existing Surface and Rounded shapes controls; add a Local depth switch (off by default, labelled as an assumption); rounded path defaults to 128 with lower resolutions selectable; other paths keep their defaults; existing OBJ writer; the page labels the path and its assumptions (R8). Strict Blocks and Smooth (distance) unchanged.
  - Verify in the browser with the built-in torso, head and bottle fixtures (Ramsi, 2026-12-01): preview, OBJ export bounds match the mesh, e2e passes. `scratch/topfrontsideviewexampels/` is optional. No custom drawing set exists yet and none blocks this task; a simple matching front/side/top set is tested afterwards.
  - _Requirements: R2, R8_
- [x] Q7. Final check: full suite, typecheck, build, check:deps, check:kiro, e2e; Blender import of one exported OBJ for export verification; DevLog.
  - Status: done in commit `fed0d42` (docs and scripts only; no source changed, code last changed in `8e894ce`). Ran `npm test` (33 files, 351 passed), `npm run typecheck` (clean), `npm run check:deps` (OK), `npm run check:kiro` (OK), `npm run e2e` (build + Playwright, 24 passed). Ran `q7-verify.mjs` in the browser at 128 on the rounded path: torso (889 ms, 341,172 triangles), torso with Local depth (855 ms, 327,656), and the `scratch/topfrontsideviewexampels/` front-1, side-1, top-1 set (843 ms, 322,844); displayed size and downloaded OBJ bounds agree to printed precision. Ran headless Blender 5.2.3 import of the torso OBJ: 170,588 vertices, 341,172 triangles, 0 non-manifold edges, bounds match. Inspected only: the torso and drawn-set screenshots; the Local depth screenshot was not viewed and the shoulder notch was not judged. Not run: memory measurement, browser runs at 64 and 96 (96 only in the Q6 e2e), real organic drawings (not supplied). Review APPROVED, no findings; the reviewer did not re-run suites. Record: `docs/kiro-workflows/reconstruction-quality/task-Q7/`.
- [x] **Final acceptance (R7.3).** Ramsi accepts in the app. Her organic drawings are an extra check when she supplies them.
  - **Accepted by Ramsi, 2026-12-01,** in the app. The simple matching front/side/top drawing set is an extra test later.

## Estimate

Estimates from past runs (about 25 credits for a small pure task with one review; larger tasks and fix rounds cost more). They are not a cap.

| Part                            | Tasks  | Estimate           |
| ------------------------------- | ------ | ------------------ |
| Stage 1 (Q1 to Q4, without Q3b) | 4      | 130 to 270 credits |
| Q3b, only if needed             | 1      | 40 to 80 credits   |
| Stage 2 (Q5 to Q8)              | 4      | 120 to 250 credits |
| Total                           | 8 or 9 | 250 to 600 credits |

Q1 is the largest task (reference check, possibly Blender work, and the surface metrics). Wall time: stage 1 about half a day to a day of workflow time; stage 2 about the same.
