# Tasks: Reconstruction quality (Spec 6, draft for Ramsi's approval)

Each task is one implement step plus one separate review. Records go in `docs/kiro-workflows/reconstruction-quality/task-<id>/`. No app code changes before checkpoint Q. Experiment code lives in `tools/quality/` and pure helpers it needs in `src/reconstruction/` (new files only, not wired into the app). Validate each task with its own affected tests, `npm run typecheck` and `npm run check:deps`.

## Schedule

The submission is due 2026-12-04 14:00 PST, and Spec 3 and Spec 5 remain. Checkpoint Q comes after task Q4. If checkpoint Q is not reached within about one day of starting, the run stops and Ramsi decides what to drop.

## Experiment tasks (stage 1, up to checkpoint Q)

- [ ] Q1. Harness and metrics (pure)
  - `tools/quality/metrics.ts`: IoU, excess, missing, silhouette preservation per view, components, genus, validity checks, terrace score, thin-feature probe (R3.2). Reference sampled from the analytic truth at twice the candidate resolution (R3.4).
  - `tools/quality/run.test.ts` (own Vitest config, like `experiment:shapes`): runs baselines S0, strict Blocks and Smooth (distance) on the six Blender shapes at 64, 96, 128; writes `results-baselines.json`; records time and peak array bytes.
  - Tests: the R3 property ideas.
  - _Requirements: R1, R2, R3_
- [ ] Q2. Same-camera renders
  - Deterministic renders from the in-repo meshes with fixed camera per shape and flat lighting, candidate name in the image, one contact sheet per shape (R3.3). Method chosen in this task (a dev-only Three.js page captured with Playwright, or a Blender script through the Blender MCP); development aid only, nothing shipped.
  - Output: `renders/baselines-<shape>-<res>.png`.
  - _Requirements: R3.3_
- [ ] Q3. Field candidates S1 and S2 (pure)
  - `src/reconstruction/field.ts` (new, not wired): signed distance of an occupancy grid (3D exact distance, same method as `distance.ts` uses in 2D), separable Gaussian smoothing with radius in voxels. Marching cubes in TypeScript (`src/reconstruction/marchingCubes.ts`); surface nets reused from `distance.ts`.
  - Harness runs S1 and S2 at radius 0.5, 1 and 1.5 voxels.
  - Tests: R4 property ideas for the field and both extractors.
  - _Requirements: R4.1 (S1, S2), R4.2, R4.3_
- [ ] Q4. Continuous rounded field S3 (pure)
  - `src/reconstruction/roundField.ts` (new, not wired): superellipse field with sub-pixel extents from the per-view 2D distances, intersected with the strict hull field, then the better extractor from Q3.
  - Harness runs S3 with and without light field smoothing; renders S1 to S3 beside the baselines.
  - Tests: R4 property ideas for S3.
  - _Requirements: R4.1 (S3)_
- [ ] **Checkpoint Q (stop/go).** Show Ramsi the results tables and renders at 64 and 128. Apply R7.1. She decides: which surface candidate goes on, whether local depth is tested, and the control changes in the app. Record in the DevLog.

## Stage 2 (only after go)

- [ ] Q5. Local depth experiment (R5), on the chosen candidate, all six shapes; report per shape.
- [ ] Q6. Real-drawing evaluation (R7.3) on Ramsi's drawings; decide on input processing (R6.1).
- [ ] Q7. Wire the chosen pipeline into the worker and the Surface control (R8); e2e run; existing hashes unchanged.
- [ ] Q8. Final measurement at 64, 96, 128 (R7.4), full suite, final review, DevLog.
- [ ] **Final acceptance.** Ramsi accepts from renders and her own drawings in the app.

## Estimate

These are estimates from past runs (about 25 credits for a small pure task with one review; larger tasks and fix rounds cost more). They are not a cap.

| Part | Tasks | Estimate |
|---|---|---|
| Stage 1 (Q1 to Q4) | 4 | 120 to 250 credits |
| Stage 2 (Q5 to Q8) | 4 | 120 to 250 credits |
| Total | 8 | 240 to 500 credits |

Wall time: stage 1 about half a day to a day of workflow time; stage 2 about the same.
