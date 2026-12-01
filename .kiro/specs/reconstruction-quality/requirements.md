# Requirements: Reconstruction quality (Spec 6; Stage 1 approved by Ramsi 2026-12-01, Stage 2 not yet approved)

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

| Shape | Method                    | IoU   | Extra % | Missing % | Max projection change % | Components |
| ----- | ------------------------- | ----- | ------- | --------- | ----------------------- | ---------- |
| torso | hull                      | 0.856 | 16.82   | 0.04      | 0.00                    | 1          |
| torso | rounded                   | 0.938 | 5.69    | 0.89      | 0.00                    | 1          |
| torso | local depth               | 0.949 | 3.39    | 1.91      | 0.00                    | 1          |
| torso | local depth + field 0.016 | 0.945 | 2.75    | 2.95      | 0.95                    | 1          |
| head  | rounded                   | 0.958 | 3.67    | 0.71      | 0.08                    | 1          |
| head  | local depth               | 0.958 | 3.67    | 0.71      | 0.08                    | 1          |
| head  | rounded + field 0.016     | 0.961 | 3.32    | 0.75      | 0.57                    | 1          |
| crate | hull                      | 1.000 | 0       | 0         | 0                       | 1          |
| crate | rounded                   | 0.788 | 0       | 21.19     | 21.19                   | 1          |
| chair | hull                      | 1.000 | 0       | 0         | 0                       | 1          |
| chair | rounded                   | 0.807 | 0       | 19.28     | 14.99                   | 5          |
| chair | rounded + field 0.016     | 0.650 | 0.09    | 34.98     | 23.26                   | 5          |

- **What it shows:**
  - Field smoothing changes the volume scores very little. It is a surface-quality change.
  - In the renders, radius 0.016 removes most terraces on the torso and head. Radius 0.008 leaves them.
  - Local depth turns the torso's slab arms round (extra 5.69% to 3.39%, missing 0.89% to 1.91%) and leaves the head unchanged. That is one organic fixture with separated arms. It is not evidence that the rule generalises.
  - Rounding removes a fifth of the crate and chair and splits the chair into 5 pieces. Field smoothing on the chair makes it worse (missing 35%).
  - Two meshes were checked (torso and head, local depth + field 0.016): closed (every edge shared by exactly two triangles), no zero-area triangles, finite coordinates.
- **What it does not show:** resolutions 96 and 128, runtime or memory in the browser, real drawings, a surface measure against the reference, or whether the gain comes from the field or from marching cubes. The smoothing radius is in physical model units, per axis (`sigma = radius / spacing`), so it covers the same physical width on anisotropic grids and at every resolution: about 1 voxel at 64, 2 voxels at 128 for radius 0.016. The reference render ("sampled at 64") is itself blocky, because the truth was voxelised at 64 before extraction.

### Reference geometry (inspected)

- `blender-<name>-truth.json` holds, on a 256 × 256 raster of columns (x and height), the exact inside intervals along depth from ray casts. It is exact along depth and sampled at 256 across x and height. It is not an analytic shape. At resolution 128 it gives about two samples per voxel across x and height; it cannot score features smaller than one raster column.
- `docs/fixtures/blender-<name>-model.obj` holds the Blender models the fixtures were made from. Whether each is closed, and whether its parts overlap, is not yet checked. Some shapes legitimately have holes (mug handle, chair) or separate parts. The generator is `tools/blender/make-shape-fixtures.py`.

## Glossary

- **Field:** a signed scalar value on the sample grid, negative inside, zero on the surface, in model units.
- **Candidate:** one complete path from validated views to a mesh, run on identical inputs.
- **Baseline:** an existing app path, unchanged.
- **Reference surface:** the boundary of the union of the Blender model's parts, from `docs/fixtures/blender-<name>-model.obj`. It keeps every hole and every legitimately separate part of the original.
- **Surface error:** for points sampled uniformly by area on the candidate mesh, the distance to the nearest reference surface point and the angle between the candidate normal and the reference normal there. Reported as area-weighted mean and 95th percentile, both directions (candidate to reference, reference to candidate).
- **Boundary displacement:** for one view, the distance between the outline of the mesh's orthographic projection (rasterised at the mask's pixel size) and the outline of the input mask, in model units and in voxels of that resolution. Reported as 95th percentile and maximum.
- **Axis-aligned share (diagnostic only):** the share of mesh area whose normal is within 5° of a coordinate axis. Legitimate flat faces raise it and bevelled steps lower it, so it never decides a candidate.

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

1. THE SYSTEM SHALL provide one in-repo experiment harness under `tools/` that runs every candidate on identical inputs and writes one results file per run under `docs/kiro-workflows/reconstruction-quality/`. Stage 1 runs resolutions 64 and 128. Resolution 96 is added only in the final measurement (R7.4).
2. **Reference.** Before any candidate is scored, the harness SHALL check each `docs/fixtures/blender-<name>-model.obj` for closedness and overlapping parts.
   - WHERE parts overlap, the reference surface SHALL be the boundary of their exact union (for example a Blender boolean union, development aid), saved beside the original with the Blender steps recorded. It SHALL keep the original's holes and separate parts. It SHALL NOT be merged into one component, filled, or remeshed in a way that changes the geometry.
   - THE prepared reference SHALL be checked against the 256-column truth intervals (they come from the same models), and the agreement SHALL be reported.
   - Preparation is bounded: IF it turns into a substantial modeling or tooling job (for example a boolean that fails or changes the shape), THEN the task SHALL stop and report the specific blocker to Ramsi before expanding.
     Occupancy scores use the existing 256-column truth intervals, and the results SHALL state that they cannot resolve features smaller than one raster column. Surface scores use the reference surface.
3. FOR each candidate, shape and resolution, THE harness SHALL report:
   - **volume** against the truth intervals: IoU, excess volume %, missing volume %;
   - **surface error** against the reference surface (glossary): distance and normal angle, mean and 95th percentile, both directions;
   - **boundary displacement** per view (glossary): 95th percentile and maximum, in model units and voxels;
   - **projected area change** per view, in % of the mask area (diagnostic);
   - **thin features and topology:** connected components, genus from the Euler characteristic of the closed mesh, and the minimum cross-section width of the chair legs and the torso arms at fixed sample heights;
   - **mesh validity:** finite coordinates, valid indices, consistent winding, closedness, degenerate (zero-area) triangles;
   - **axis-aligned share** (diagnostic only);
   - **cost:** wall time, peak typed-array bytes, triangle count.
4. THE harness SHALL produce same-camera renders of every candidate with a fixed camera, fixed framing per shape and fixed lighting, the candidate name in the image, plus a render of the reference surface. Decision (Ramsi): renders come from a dev-only browser page (Three.js) captured with Playwright, not shipped in the app build. Blender is used only for reference preparation where needed and for export verification.
5. THE results SHALL separate organic shapes (torso, head, bottle, mug) from mechanical shapes (crate, chair), and SHALL say when a gain appears on one fixture only. A gain on the fixtures is evidence for these shapes, not proof that a method generalises; the real-drawing step (R7.3) is the check on that.

_Property-test ideas:_ over generated grids and meshes: IoU of a grid with itself is 1; excess and missing are 0 for identical grids and swap when the inputs swap; the surface error of a mesh against itself is 0 in both directions; for two concentric finely tessellated spheres of radii r and r + d, the distance error is d in both directions within the tessellation tolerance and the normal angle is near 0; a single cube has genus 0 and one component, a generated torus genus 1, two separate cubes two components; flipping all triangles is reported as a winding failure; boundary displacement of a mask against itself is 0, and between rasterised concentric discs of radii R and R + k pixels it is k within one pixel (95th percentile and maximum).

### R4. Surface quality candidates

1. THE experiment SHALL compare, on the same rounded volume (Rounded shapes on, exponent 2):
   - **S0** the existing Rounded shapes + Smoothing Medium (baseline);
   - **S2** rounded occupancy → signed distance field → Gaussian field smoothing → the existing surface nets extractor from `distance.ts`. This is the cheap reuse path and runs first;
   - **S1** the same smoothed field → marching cubes, built ONLY IF S2 fails a stated check that marching cubes could fix (holes, non-manifold output, or visibly worse renders than the offline marching cubes renders on the same field). The task that builds S1 SHALL record which S2 result justified it;
   - **S3** a **continuous rounded field**: the superellipse test is evaluated as a continuous value, with sub-pixel run extents taken from the per-view 2D signed distances (which `distance.ts` already computes), instead of whole-voxel run extents. Motivation: the whole-voxel extents in `section.ts` make the radius change in one-voxel jumps from row to row. Continuous extents may reduce this quantisation. Whether they reduce the visible ridges, and by how much, is what the experiment measures; it is not assumed.
2. **Smoothing scale.** THE experiment SHALL compare two ways to set the field smoothing radius:
   - **physical:** a fixed radius in model units (as the offline experiment, radius 0.008, 0.016, 0.024 at height 1), converted per axis with `sigma_axis = radius / spacing_axis`, so it covers the same physical width on anisotropic grids and at every resolution;
   - **voxel-relative:** a fixed number of voxels per axis (0.5, 1, 1.5).
     The results SHALL show both at 64 and 128, and state which one keeps the same look across resolutions. Physical is the default unless the results show otherwise.
3. THE existing Smooth (distance) path is a baseline for terraces only, not a rounded candidate.

_Property-test ideas:_ field smoothing of a constant field returns the constant; smoothing with radius 0 leaves the inside set unchanged; on an anisotropic grid, the physical setting gives per-axis sigmas proportional to 1 / spacing; every mesh extracted from a generated field is closed, finite and consistently wound. For S3: when the input silhouettes are rendered from an axis-aligned ellipsoid, each horizontal slice of that ellipsoid is an ellipse whose half-axes equal the front and side half-widths at that height, which is exactly the exponent-2 assumption; S3 SHALL then agree with the ellipsoid within half a voxel. This tests the implementation on an input that satisfies the assumption. It says nothing about inputs that do not (three silhouettes do not determine a shape in general).

### R5. Shape quality: local depth (separate experiment)

1. THE experiment SHALL test the local depth rule as a separate option, layered on the chosen surface candidate, never merged into it.
2. THE rule SHALL apply only to height rows where the front view has two or more separated runs, and SHALL cap the depth of a separated run at its width.
3. THE results SHALL report it on every shape. It SHALL NOT be described as generally valid. If adopted, it is an artist assumption with its own label.

_Property-test ideas:_ for rows with a single front run the output equals the rounded output byte for byte; the rule never adds a voxel (subset of rounded); a generated figure with two separated vertical cylinders beside a wider body gets cylinders whose depth equals their width.

### R6. Input processing and secondary methods

1. Contour smoothing or sub-pixel edge processing on the masks SHALL be tested only if the real-drawing evaluation (R7.3) shows defects that the built-in silhouettes do not show. The built-in silhouettes are clean, so input noise does not explain their defects.
2. Triangle reduction, remeshing and adaptive grids are out of scope unless a measured result (triangle count, runtime or Blender cleanup) shows they are needed. If so, they become a new open question for Ramsi.

### R7. Acceptance and stop/go

1. **Early stop/go (checkpoint Q),** after S2 and S3 run at 64 and 128 (and S1 only if built). No single number decides. The improvement gates apply to the intended organic path (Rounded shapes on) on the organic shapes (torso, head, bottle, mug). A candidate goes forward only if all of these hold:
   - **validity:** every mesh is finite, closed, consistently wound, with valid indices and no degenerate triangles;
   - **outline:** boundary displacement 95th percentile at most 0.008 model units (half a voxel at 64, one voxel at 128) in every view, with the maximum reported. The tolerance value is an open point for Ramsi at the checkpoint;
   - **topology and thin parts:** the same component count and genus as S0, and torso arm widths not below S0 by more than one voxel;
   - **volume:** missing volume not more than 1 point above S0 on any organic shape;
   - **surface:** lower normal-angle surface error (95th percentile, candidate to reference) than S0 on at least three of the four organic shapes;
   - **visual:** Ramsi judges the renders better than S0.
     **Mechanical shapes** (crate, chair) are checked on the strict path they use: with Rounded shapes off, their Blocks occupancy and mesh hashes SHALL be unchanged. Rounded results on mechanical shapes are reported as diagnostics only and SHALL NOT reject an organic candidate.
     A smoother picture, a higher IoU or a lower axis-aligned share alone is not enough. Ramsi decides go, change or stop.
2. **Real drawings.** Before final acceptance, the chosen pipeline runs on Ramsi's drawings (`scratch/topfrontsideviewexampels/` and at least one organic drawing set she supplies), with renders and every metric that needs no reference (validity, outline, topology, cost).
3. **Final visual acceptance.** Ramsi accepts or rejects from the renders and from her own drawings in the app.
4. **Cost.** The final measurement runs at 64, 96 and 128. At 128 the chosen pipeline SHALL stay within the existing voxel and triangle caps and the 512 MiB peak budget, and its runtime SHALL be recorded. Any full-size array it adds is listed in the task's memory note.

### R8. Adoption into the app (after go)

1. THE chosen pipeline SHALL run in the existing worker, behind the existing Surface and Rounded shapes controls (exact control changes are decided at checkpoint Q), and SHALL export through the existing OBJ writer.
2. THE page SHALL label the result with the path used and its assumptions.
3. Pure geometry stays in `src/reconstruction/` with no React, DOM, worker or Three.js imports.

_Property-test ideas:_ the worker result for the chosen pipeline equals a direct call byte for byte; the OBJ bounds equal the mesh bounds (existing check from shape-options task 12).

## Assumptions and tradeoffs (stated, to be confirmed)

- Rounding stays an artist choice. For boxy objects the strict hull is already exact (crate and chair IoU 1.0 in the offline experiment), so the quality work targets the rounded path, and Blocks stays the right choice for mechanical shapes.
- Field smoothing trades thin features for smoothness. The chair and the torso arms are the tests that show the cost.
- The existing surface nets extractor is reused first. Marching cubes (a TypeScript case table, no dependency) is built only on a recorded S2 failure. The marching tetrahedra code in `tools/spike/` is closed by construction and is a fallback if marching cubes ambiguities cause holes.
- The fixture scores describe six Blender shapes. They do not establish that a method works on drawings in general.

## Out of scope

Texture synthesis, rigging, learned methods, recovering hidden concavities, decimation, remeshing and adaptive grids (unless R6.2 triggers), GLB (Spec 4).
