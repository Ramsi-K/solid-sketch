# Requirements: Reconstruction quality (Spec 6, draft for Ramsi's approval)

## Introduction

The base mesh is not yet a useful modeling start. On the built-in torso with Rounded shapes on and Smoothing Medium at resolution 128 (Ramsi's screenshots, 2026-12-01), the surface shows pronounced horizontal terraces and ridges, the arms are slabs, and transitions are abrupt. Raising the resolution makes the steps finer but does not remove them. At resolution 8 the result is unusable.

This spec finds, by bounded experiment, a classical geometry and image-processing pipeline that gives a cleaner continuous surface and a more useful shape, then builds it in small reviewed tasks. It runs before the rest of Spec 3. It reuses the conventions in `.kiro/steering/reconstruction.md`, the limits in `src/reconstruction/limits.ts`, and the Blender fixtures and ground truth from Spec 1 (`src/reconstruction/fixtures-data/blender-*.json`, `blender-*-truth.json`).

Two research questions are kept separate:
- **Surface quality:** remove voxel terraces and faceting.
- **Shape quality:** reduce excess depth (slab arms, flat sides) and unnatural transitions without destroying important features.

## Evidence

### Read from the existing implementation (inspected, not run)

- **Terraces survive Smoothing.** `src/reconstruction/section.ts` keeps or drops whole voxels: per height row it takes integer run extents from the front and side masks and tests `|(i-cx)/a|^n + |(k-cz)/b|^n <= 1`. The half-widths `a` and `b` are whole-voxel counts, so the radius changes in one-voxel jumps from row to row. `src/reconstruction/smooth.ts` (Medium = 8 Taubin passes) clamps every vertex to within 0.4 voxel of its start, so it cannot remove a one-voxel step. The clamp scales with the voxel size, so at a higher resolution the steps get smaller but keep the same look. This matches problems 1 and 3.
- **Slab arms.** In a height row the side view usually gives one run spanning arm and body. `section.ts` pairs the arm's narrow front run with that full-body side run, so the arm's cross-section is an ellipse with the body's depth: a slab. This matches problem 2.
- **The top view only cuts the hull.** The rounding uses the front and side runs only.
- **Smooth (distance)** (`src/reconstruction/distance.ts`) takes the maximum of per-view 2D signed distances (each view extruded along its axis) and extracts with naive surface nets. It removes terraces but is the intersection of three extruded prisms, so it is boxy, and it does not use rounding (the controls are disabled for it by decision, shape-options task 11).

### Offline experiment (provided by Ramsi; inspected, not re-run)

Files copied into `docs/kiro-workflows/reconstruction-quality/offline-experiment/`: `export-inputs.mjs`, `compare.py`, `quality-experiment-results.json`, `experimental-mesh-checks.json`, `torso-before-after.png`, `torso-quality-comparison.png`, `head-quality-comparison.png`. The meshes (`*-experimental-surface.obj`) stay outside the repo.

- **Method:** at resolution 64 only, for the six Blender shapes: voxelise (strict, rounded, "local depth"), build a signed distance field from the binary occupancy, Gaussian-filter it (radius 0.004, 0.008, 0.016 model units, height = 1, so about 0.25, 0.5 and 1 voxel), extract with marching cubes (Python libraries, development aids only). Ground truth is used only for scoring.
- **Local depth rule** (`export-inputs.mjs`): in rows where the front view has more than one separate run, cap the side half-depth `b` at the run's half-width `a` (scaled to physical units), so a separate arm gets a round section. Other rows are unchanged. An earlier version applied the cap everywhere and damaged the head; that earlier result is reported by Ramsi, not in these files.
- **Results (selected rows):**

| Shape | Method | IoU | Extra % | Missing % | Max projection change % | Components |
|---|---|---|---|---|---|---|
| torso | hull | 0.856 | 16.82 | 0.04 | 0.00 | 1 |
| torso | rounded | 0.938 | 5.69 | 0.89 | 0.00 | 1 |
| torso | local depth | 0.949 | 3.39 | 1.91 | 0.00 | 1 |
| torso | local depth + field 0.016 | 0.945 | 2.75 | 2.95 | 0.95 | 1 |
| head | rounded | 0.958 | 3.67 | 0.71 | 0.08 | 1 |
| head | local depth | 0.958 | 3.67 | 0.71 | 0.08 | 1 |
| head | rounded + field 0.016 | 0.961 | 3.32 | 0.75 | 0.57 | 1 |
| crate | hull | 1.000 | 0 | 0 | 0 | 1 |
| crate | rounded | 0.788 | 0 | 21.19 | 21.19 | 1 |
| chair | hull | 1.000 | 0 | 0 | 0 | 1 |
| chair | rounded | 0.807 | 0 | 19.28 | 14.99 | 5 |
| chair | rounded + field 0.016 | 0.650 | 0.09 | 34.98 | 23.26 | 5 |

- **What it shows:**
  - Field smoothing changes the volume scores very little. It is a surface-quality change.
  - In the renders, radius 0.016 removes most terraces on the torso and head. Radius 0.008 leaves them.
  - Local depth turns the torso's slab arms round (extra 5.69% to 3.39%, missing 0.89% to 1.91%) and leaves the head unchanged. That is one organic fixture with separated arms. It is not evidence that the rule generalises.
  - Rounding removes a fifth of the crate and chair and splits the chair into 5 pieces. Field smoothing on the chair makes it worse (missing 35%).
  - Two meshes were checked (torso and head, local depth + field 0.016): closed (every edge shared by exactly two triangles), no zero-area triangles, finite coordinates.
- **What it does not show:** resolutions 96 and 128, runtime or memory in the browser, real drawings, a terrace measure, or whether the gain comes from the field or from marching cubes. The smoothing radius is in absolute units, so at 128 the same radius covers 2 voxels. The reference render ("sampled at 64") is itself blocky, because the truth was voxelised before extraction.

## Glossary

- **Field:** a signed scalar value on the sample grid, negative inside, zero on the surface, in model units.
- **Candidate:** one complete path from validated views to a mesh, run on identical inputs.
- **Baseline:** an existing app path, unchanged.
- **Terrace score:** the share of mesh surface area whose normal is within 5° of a coordinate axis, minus the same share for the reference mesh. Voxel steps raise it. Its exact definition is fixed in task Q1 before any candidate is scored.

## Requirements

### R1. No AI at runtime, local and deterministic

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the reconstruction pipeline or the finished app.
2. THE SYSTEM SHALL make no network request while reconstructing, smoothing, extracting or exporting.
3. WHEN the same views, frames and options are given twice, THE SYSTEM SHALL produce identical fields, identical meshes and identical OBJ bytes. View order SHALL NOT change the result.
4. THE SYSTEM SHALL add no runtime dependency (`npm run check:deps`). A new dependency for experiments needs a written justification in the task's coder notes and Ramsi's approval. Python libraries in the offline experiment are development aids and SHALL NOT be shipped.
5. THE SYSTEM SHALL NOT supply reference (truth) geometry to any reconstruction step. Reference data is evaluation data only.

_Property-test ideas:_ with network APIs stubbed to throw, every candidate over generated masks returns identical bytes to an unstubbed run; permuting the view object's key order gives identical field bytes; a source-text test finds no import of fixture truth files from `src/reconstruction/` outside tests and `tools/`.

### R2. Baselines stay available and unchanged

1. THE SYSTEM SHALL keep the strict Blocks path, the Rounded shapes path and the Smooth (distance) path working while experiments run, with occupancy and mesh hashes unchanged.
2. WHEN a candidate is adopted, THE SYSTEM SHALL keep the strict hull reachable and labelled as the strict hull. Rounding and local depth SHALL stay labelled as artist assumptions (product rule).

_Property-test idea:_ the existing pinned fixture hashes and the Spec 1 property tests pass unchanged after every experiment task.

### R3. Comparable evaluation harness

1. THE SYSTEM SHALL provide one in-repo experiment harness under `tools/` that runs every candidate on identical inputs at resolutions 64, 96 and 128 and writes one results file per run under `docs/kiro-workflows/reconstruction-quality/`.
2. FOR each candidate, shape and resolution, THE harness SHALL report:
   - against the reference: IoU, excess volume %, missing volume %;
   - silhouette preservation: the largest change between each input view's mask and the mesh's projection along that view, in %;
   - thin features and topology: connected components, holes (genus from the Euler characteristic of a closed mesh), and the result of a thin-feature probe on the chair legs and the torso arms (minimum cross-section width at fixed sample heights);
   - mesh validity: finite coordinates, valid indices, consistent winding, closedness, degenerate (zero-area) triangles;
   - surface quality: the terrace score;
   - cost: wall time and peak typed-array bytes, triangle count.
3. THE harness SHALL produce same-camera renders of every candidate with fixed flat lighting, the same framing per shape and the candidate name in the image. The renders come from the in-repo code (not the offline scripts).
4. THE harness SHALL score the reference by extracting a surface from the analytic truth at a finer sampling than the candidate, so the reference itself is not terraced.
5. THE results SHALL separate organic shapes (torso, head, bottle, mug) from mechanical shapes (crate, chair), and SHALL state per shape whether a gain is seen on one fixture only.

_Property-test ideas:_ the metric functions over generated meshes and grids: IoU of a grid with itself is 1; excess and missing are 0 for identical grids and swap when inputs swap; a single voxel cube has genus 0 and one component; a torus mesh has genus 1; the terrace score of an axis-aligned box is the maximum and of a finely sampled sphere is near 0; flipping all triangles is reported as a winding failure.

### R4. Surface quality candidates

1. THE experiment SHALL compare, on the same rounded volume:
   - **S0** the existing Rounded shapes + Smoothing Medium (baseline);
   - **S1** rounded occupancy → signed distance field → Gaussian field smoothing → marching cubes (reproduces the offline experiment in TypeScript);
   - **S2** the same smoothed field → the existing surface nets extractor from `distance.ts` (separates the field effect from the extractor effect);
   - **S3** one additional method: a **continuous rounded field**. The superellipse value is evaluated as a continuous field with sub-pixel extents taken from the per-view 2D signed distances (as `distance.ts` already computes), instead of voxelising first and rebuilding a distance afterwards. Justification: the terraces come from whole-voxel extents in `section.ts`; smoothing a binary field hides them only by blurring, which costs thin features (chair: missing 19% to 35% at radius 0.016). S3 removes the cause instead.
2. THE field smoothing radius SHALL be given in voxels (not model units), so a setting means the same at 64, 96 and 128.
3. Smoothing SHALL NOT move the surface across a view's silhouette by more than a stated tolerance (R3.2 silhouette preservation, target at most 1 voxel).
4. THE existing Smooth (distance) path is a baseline for terraces only; it is not a rounded candidate.

_Property-test ideas:_ for generated ellipsoid silhouettes, S3's field is negative exactly where the analytic ellipsoid is inside, within half a voxel; the field smoothing of a constant field is the same constant; the field of a box with smoothing radius 0 has the same inside set as the strict hull; every extracted mesh from a generated field is closed, finite and consistently wound.

### R5. Shape quality: local depth (separate experiment)

1. THE experiment SHALL test the local depth rule as a separate option, layered on the best surface candidate, never merged into it.
2. THE rule SHALL apply only to height rows where the front view has two or more separated runs, and SHALL cap the depth of a separated run at its width.
3. THE results SHALL report it on every shape, and SHALL NOT describe it as generally valid unless it improves or keeps every shape's missing volume and silhouette preservation. If adopted, it is an artist assumption with its own label.

_Property-test ideas:_ for rows with a single front run the output equals the rounded output byte for byte; the rule never adds a voxel (subset of rounded); a generated figure with two separated cylinders gets round cylinders.

### R6. Input processing

1. Contour smoothing or sub-pixel edge processing on the masks SHALL be tested only if the real-drawing evaluation (R7.3) shows defects that the built-in silhouettes do not show. The built-in silhouettes are clean, so input noise does not explain their defects.
2. Triangle reduction, remeshing and adaptive grids are out of scope unless a measured result (triangle count, runtime or Blender cleanup) shows they are needed. If so, they become a new open question for Ramsi.

### R7. Acceptance and stop/go

1. **Early stop/go (checkpoint Q).** After the harness and the S1 to S3 runs at 64, the results and renders go to Ramsi. Each candidate is kept only if it lowers the terrace score on the organic shapes, keeps silhouette preservation within 1 voxel, keeps the crate and chair unchanged when Rounded shapes is off, and passes every validity check. A smoother picture or a higher IoU alone is not enough. Ramsi decides go, change or stop.
2. **Visual acceptance.** Ramsi accepts or rejects from the same-camera renders, on organic and mechanical shapes, at 64 and 128.
3. **Real drawings.** Before final acceptance, the chosen pipeline runs on Ramsi's drawings (`scratch/topfrontsideviewexampels/` and at least one organic drawing she supplies), with renders and the same metrics except reference scores.
4. **Cost.** At resolution 128 the chosen pipeline SHALL stay within the existing voxel and triangle caps and the 512 MiB peak budget, and its runtime SHALL be recorded. No new duplicate full-size arrays beyond those listed in the task's memory note.

### R8. Adoption into the app (after go)

1. THE chosen pipeline SHALL run in the existing worker, behind the existing Surface and Rounded shapes controls (exact control changes are a decision at checkpoint Q), and SHALL export through the existing OBJ writer.
2. THE page SHALL label the result with the path used and its assumptions.
3. Pure geometry stays in `src/reconstruction/` with no React, DOM, worker or Three.js imports.

_Property-test ideas:_ the worker result for the chosen pipeline equals a direct call byte for byte; the OBJ bounds equal the mesh bounds (existing check from shape-options task 12).

## Assumptions and tradeoffs (stated, to be confirmed)

- Rounding stays an artist choice. For boxy objects the strict hull is already exact (crate, chair IoU 1.0), so the quality work targets the rounded path, and Blocks stays the right choice for mechanical shapes.
- Field smoothing trades thin features for smoothness. The radius in voxels is the lever; the chair is the test that shows the cost.
- Marching cubes needs a case table written in TypeScript (no dependency). The marching tetrahedra code in `tools/spike/` is closed by construction and may stand in if marching cubes ambiguities cause holes. If S2 (surface nets) matches S1, the existing extractor is used and no new extractor is built.

## Out of scope

Texture synthesis, rigging, learned methods, recovering hidden concavities, decimation, remeshing and adaptive grids (unless R6.2 triggers), GLB (Spec 4).
