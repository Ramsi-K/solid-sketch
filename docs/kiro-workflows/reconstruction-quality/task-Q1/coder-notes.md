# Coder notes: Spec 6 (reconstruction-quality), task Q1

Reference check and metrics. No app code changed (`src/` is untouched; no file under `src/reconstruction/` was added). Existing occupancy and mesh hashes are unchanged because no code they use was edited.

## What was run
- Blender 5.2.3, **headless from the command line** (`blender --background --factory-startup --python tools/blender/make-reference-union.py`), one run, about 15 s. The Blender MCP server was not reachable (the add-on on disk reports protocol 17 as expected and is outdated, and its server was not started), so the live Blender session was not used or touched. The union is a development aid; the result is the files below.
- `npm run quality:test` (tools/quality/metrics.test.ts and reference.test.ts): 41 tests passed.
- `npm run quality:baselines` (tools/quality/run.test.ts): passed, 98 s. Writes `docs/kiro-workflows/reconstruction-quality/results-baselines.json` (36 rows: S0, strict Blocks, Smooth (distance) x six shapes x 64 and 128).
- `npm run typecheck`: clean. `npm run check:deps`: allowlist OK (13 packages, no new dependency).
- Not run: the full `npm test` suite and the Playwright e2e (no `src/` change); the existing pinned-hash tests were therefore not re-run in this task.

## Only inspected
- The offline experiment files and the shipped fixture JSON were read, not re-run. Existing `src/` files (hull, section, smooth, distance, mesh) were read and are called unchanged.

## Blender steps (reference preparation, R3.2)
Script: `tools/blender/make-reference-union.py`. Per shape, `docs/fixtures/blender-<name>-model.obj` (Z-up, no axis conversion):
1. Read every `o` part into its own mesh.
2. Check each part: every edge in exactly two faces, signed volume positive.
3. Measure overlap with the Exact Boolean (Intersect) on every pair whose bounding boxes touch.
4. Union the parts one after the other with the Boolean modifier (Union, Exact solver, `use_self` off).
5. Triangulate (beauty). This moves no point of the surface. No remesh, no fill, no merge of unrelated parts.
6. Write `docs/fixtures/blender-<name>-model-union.obj` (6 decimals) beside the original, and `task-Q1/reference-union-report.json`.

| shape | parts | all parts closed | parts overlap | reference used | union result |
|---|---|---|---|---|---|
| head | 7 | yes | yes (9 of 11 near pairs) | `-union.obj` | 44,266 triangles, 1 component, genus 0, volume 0.005382 (sum of parts 0.006734) |
| torso | 12 | yes | yes | `-union.obj` | 79,246 triangles, 1 component, genus 0, volume 0.008183 (sum 0.009834) |
| bottle | 4 | yes | yes | `-union.obj` | 1,532 triangles, 1 component, genus 0 |
| mug | 2 | yes | yes (cup and handle) | `-union.obj` | 5,532 triangles, 1 component, **genus 1** (the handle hole is kept) |
| crate | 1 | yes | no | original | none needed |
| chair | 6 | yes | no overlap, parts only touch (legs under the seat, back on the seat) | `-union.obj` | 80 triangles, 1 component, genus 0; the union removes the internal contact faces |

Every union is closed and manifold in Blender (0 open edges, 0 non-manifold edges). The torso's arms overlap the shoulders, so its union is one component, as the original model is; nothing was merged by hand. No boolean failed and no blocker arose.

## Agreement with the 256-column truth intervals (R3.2)
Computed in `run.test.ts` by casting a ray along Blender y at each of the 65,536 column centers of the prepared reference and comparing with `blender-<name>-truth.json`:

| shape | interval IoU | columns with a different interval count | largest endpoint difference (Blender units) |
|---|---|---|---|
| head | 0.999993 | 0 | 0.000024 |
| torso | 0.999991 | 0 | 0.000023 |
| bottle | 0.999989 | 0 | 0.000008 |
| mug | 0.999988 | 0 | 0.000005 |
| crate | 1.000000 | 0 | 0 |
| chair | 1.000000 | 0 | 0.000001 |

The differences are the 6-decimal rounding of the OBJ and the truth file. The reference surface and the truth intervals come from the same models and agree.
Closedness was also checked in TypeScript after welding vertices at 1e-6 (`closednessOfPositions`): 0 open edges, 0 non-manifold edges, positive volume for every reference and every original part. The head union has 4 triangles that collapse under the 1e-6 weld (slivers from the exact boolean); they have no area and are left out of that count.

## What was built (tools/quality/)
- `metrics.ts`: volume scores (IoU, excess %, missing %); nearest-surface index (uniform grid) and area-uniform seeded sampling; surface error both directions (distance and face-normal angle: mean, p95, max); topology (components by shared vertex index, genus from the Euler characteristic per component); validity (finite, indices, closed, manifold, consistent winding by edge balance and positive volume, zero-area triangles below 1e-12); axis-aligned share (diagnostic); silhouette measures per view: **boundary displacement** (outline of the rasterised projection against the mask outline, both directions pooled, exact signed distance, pixels, model units and voxels) and **projected area change** (percent of the mask area, signed), defined and reported separately; thin-part widths (loops of a horizontal slice, min of x and z extent, at fixed height fractions; chair legs 0.101/0.201/0.301, torso arms 0.351/0.451/0.551 with loops whose centre is beyond 70% of the half width).
- `reference.ts`: OBJ reader, closedness, alignment of the Blender frame with the model frame (app = Blender (x, z, -y), scaled by the tight frames), ray casting through a mesh at a regular grid, agreement with the truth intervals, and `exactOccupancy` (voxel centers cast through the reference surface).
- `candidates.ts`: S0 (Rounded shapes on, exponent 2, Smoothing Medium), strict Blocks (Rounded off, no smoothing) and Smooth (distance), built from the same pure functions as `src/workers/build.ts`, with a typed-array byte accounting.
- `run.test.ts` and `vitest.config.ts` (own config, `maxWorkers: 2`): the baseline run. `metrics.test.ts`, `reference.test.ts`, `testMeshes.ts`: tests.
- `npm run quality:test` and `npm run quality:baselines` added to package.json.

## Tests (R3 property ideas), all passing
Identical grids give IoU 1 and zero excess/missing; swapping inputs swaps excess and missing as voxel counts; the grid index equals brute force on random queries; a mesh against itself has zero distance and normal angle both ways (icospheres of random size and level, a box); **concentric icospheres of radius r and r + d** (different tessellations) are d apart in both directions within 1% of the radius, normals within 10° at p95; a unit sphere against radius 0.8 is 0.2 apart; a cube is genus 0 with one component, two separated cubes give two, generated tori give genus 1 (also torus plus separate sphere: 2 components, genus 1); a flipped mesh is a winding failure; open mesh, NaN, bad index and zero-area triangle are reported; boundary displacement of a mask against itself is 0; **rasterised concentric discs of radius R and R + k** differ by k within one pixel at p95 and at max; area change and displacement are separate (a moved disc keeps its area and has displacement; a grown disc changes both); the projection of an icosphere matches the disc of its radius (area within 3%, displacement at most 1.5 px); slice widths of known boxes; ray casting of boxes (overlapping, touching, separated) and agreement of a cast with itself; the crate's exact occupancy equals its strict hull. No test uses a translation as a distance check.

## Baseline results (excerpt; full data in results-baselines.json)
Volume columns below are the exact-reference score (`volumeExact`); the truth-interval score is in the JSON as `volume`. Silhouette columns are boundary displacement p95 in voxels for front/side/top; "max vox" is the largest displacement over the three views. Surface p95 is the candidate-to-reference distance in model units (height 1).

| shape | res | cand | IoU (exact) | extra % | missing % | surf p95 c->r | normal p95 deg | disp p95 vox f/s/t | max vox | comps/genus | valid | ms |
| head | 64 | s0 | 0.960 | 3.46 | 0.68 | 0.0180 | 43.9 | 0.33/0.53/0.38 | 1.88 | 1/0 | true | 104 |
| head | 64 | blocks | 0.871 | 14.78 | 0.00 | 0.0564 | 72.9 | 0.42/0.45/0.48 | 1.59 | 1/0 | true | 28 |
| head | 64 | smooth | 0.871 | 14.75 | 0.00 | 0.0530 | 40.8 | 0.08/0.08/0.09 | 1.89 | 1/0 | true | 585 |
| head | 128 | s0 | 0.966 | 2.84 | 0.68 | 0.0170 | 47.3 | 0.33/0.34/0.40 | 1.36 | 1/0 | true | 237 |
| head | 128 | blocks | 0.876 | 14.13 | 0.01 | 0.0555 | 72.6 | 0.46/0.45/0.47 | 1.20 | 1/0 | true | 83 |
| head | 128 | smooth | 0.876 | 14.13 | 0.00 | 0.0543 | 42.5 | 0.16/0.15/0.18 | 1.23 | 1/0 | true | 1087 |
| torso | 64 | s0 | 0.939 | 5.57 | 0.86 | 0.0251 | 55.9 | 0.30/0.35/0.35 | 0.82 | 1/0 | true | 83 |
| torso | 64 | blocks | 0.857 | 16.68 | 0.01 | 0.0391 | 75.5 | 0.40/0.46/0.45 | 0.84 | 1/0 | true | 15 |
| torso | 64 | smooth | 0.856 | 16.77 | 0.00 | 0.0378 | 60.3 | 0.07/0.12/0.12 | 0.74 | 1/0 | true | 531 |
| torso | 128 | s0 | 0.942 | 5.53 | 0.60 | 0.0251 | 60.5 | 0.44/0.33/0.31 | 1.96 | 1/0 | true | 228 |
| torso | 128 | blocks | 0.852 | 17.32 | 0.03 | 0.0393 | 80.0 | 0.44/0.46/0.50 | 1.67 | 1/0 | true | 90 |
| torso | 128 | smooth | 0.852 | 17.28 | 0.02 | 0.0386 | 61.3 | 0.06/0.23/0.25 | 1.84 | 1/0 | true | 1041 |
| bottle | 64 | s0 | 0.990 | 0.85 | 0.15 | 0.0030 | 29.2 | 0.24/0.24/0.41 | 0.77 | 1/0 | true | 57 |
| bottle | 64 | blocks | 0.957 | 4.50 | 0.00 | 0.0233 | 68.9 | 0.34/0.34/0.52 | 0.76 | 1/0 | true | 15 |
| bottle | 64 | smooth | 0.959 | 4.29 | 0.00 | 0.0224 | 36.4 | 0.11/0.11/0.00 | 0.61 | 1/0 | true | 592 |
| bottle | 128 | s0 | 0.996 | 0.21 | 0.14 | 0.0013 | 29.7 | 0.22/0.22/0.37 | 0.74 | 1/0 | true | 221 |
| bottle | 128 | blocks | 0.963 | 3.81 | 0.06 | 0.0217 | 71.7 | 0.28/0.28/0.37 | 0.71 | 1/0 | true | 90 |
| bottle | 128 | smooth | 0.963 | 3.76 | 0.05 | 0.0216 | 34.3 | 0.00/0.00/0.00 | 0.59 | 1/0 | true | 998 |
| mug | 64 | s0 | 0.968 | 1.21 | 2.06 | 0.0275 | 43.8 | 0.32/0.92/0.36 | 0.92 | 1/1 | true | 49 |
| mug | 64 | blocks | 0.987 | 1.27 | 0.00 | 0.0167 | 71.7 | 0.40/0.00/0.47 | 0.71 | 1/1 | true | 14 |
| mug | 64 | smooth | 0.988 | 1.17 | 0.00 | 0.0137 | 28.2 | 0.08/0.00/0.09 | 0.58 | 1/1 | true | 492 |
| mug | 128 | s0 | 0.974 | 0.99 | 1.61 | 0.0246 | 42.1 | 0.64/1.56/0.38 | 1.84 | 1/1 | true | 228 |
| mug | 128 | blocks | 0.989 | 1.08 | 0.08 | 0.0126 | 70.3 | 0.48/0.00/0.50 | 1.06 | 1/1 | true | 94 |
| mug | 128 | smooth | 0.989 | 1.05 | 0.05 | 0.0134 | 28.2 | 0.07/0.00/0.07 | 1.06 | 1/1 | true | 973 |
| crate | 64 | s0 | 0.788 | 0.00 | 21.19 | 0.1268 | 89.9 | 0.08/0.10/10.81 | 12.70 | 1/0 | true | 62 |
| crate | 64 | blocks | 1.000 | 0.00 | 0.00 | 0.0007 | 0.0 | 0.00/0.00/0.00 | 0.00 | 1/0 | true | 16 |
| crate | 64 | smooth | 1.000 | 0.00 | 0.00 | 0.0011 | 4.3 | 0.00/0.00/0.00 | 0.40 | 1/0 | true | 496 |
| crate | 128 | s0 | 0.787 | 0.00 | 21.31 | 0.1288 | 90.0 | 0.16/0.19/21.82 | 25.65 | 1/0 | true | 705 |
| crate | 128 | blocks | 1.000 | 0.00 | 0.00 | 0.0007 | 0.0 | 0.00/0.00/0.00 | 0.00 | 1/0 | true | 293 |
| crate | 128 | smooth | 1.000 | 0.00 | 0.00 | 0.0007 | 0.0 | 0.00/0.00/0.00 | 0.38 | 1/0 | true | 2762 |
| chair | 64 | s0 | 0.807 | 0.00 | 19.28 | 0.0137 | 85.5 | 0.72/0.72/6.80 | 9.12 | 5/0 | true | 88 |
| chair | 64 | blocks | 1.000 | 0.00 | 0.00 | 0.0069 | 0.0 | 0.62/0.62/0.00 | 0.65 | 1/0 | true | 59 |
| chair | 64 | smooth | 1.000 | 0.00 | 0.00 | 0.0012 | 18.6 | 0.00/0.10/0.00 | 0.64 | 1/0 | true | 1247 |
| chair | 128 | s0 | 0.775 | 0.00 | 22.54 | 0.0133 | 70.8 | 0.21/0.41/13.29 | 18.55 | 5/0 | true | 397 |
| chair | 128 | blocks | 0.980 | 0.00 | 1.95 | 0.0033 | 0.0 | 0.21/0.62/0.00 | 0.62 | 1/0 | true | 147 |
| chair | 128 | smooth | 0.980 | 0.00 | 1.95 | 0.0006 | 18.0 | 0.00/0.00/0.00 | 0.58 | 1/0 | true | 2424 |

Reading the numbers:
- The tolerance in R7.1 (0.008 model units = half a voxel at 64, one voxel at 128) is met in the p95 by Blocks, Smooth and S0 on most shapes. S0 exceeds one voxel at p95 on the mug side view at 128 (1.56 voxels) and a half voxel at 64 (0.92). Blocks sits near 0.4 to 0.6 voxel everywhere; Smooth is near 0 on most views.
- Organic shapes with Rounded on (S0): extra volume falls from 14 to 17% (strict) to 3 to 6% on head and torso, missing stays under 1% on head, torso and bottle, and is 1.6 to 2.1% on the mug (S0 baseline for the "1 point above S0" gate).
- Mechanical shapes: strict Blocks is exact (IoU 1.000 at 64, 0.980 at 128 against the exact reference, see limitations). S0 removes about a fifth of the crate and chair and splits the chair into 5 components, as in the offline experiment. Diagnostic only.
- Torso arm width at the sample heights: reference 0.137 of the height; S0 0.137 at 64 and 0.136 at 128. The chair legs: reference 0.040, Blocks 0.042 / 0.038, S0 0.043 / 0.039.
- Cost at 128 (one run, timings vary by about 2x between runs on this machine): S0 0.2 to 0.7 s, Smooth 1.0 to 2.8 s, strict Blocks 0.08 to 0.3 s. Accounted typed arrays at most 23.3 MB, far under the 512 MiB budget.
- The axis-aligned share (diagnostic) is 1.000 for Blocks, 0.11 to 0.46 for S0 and 0.15 to 0.37 for Smooth on the organic shapes; the crate and chair stay high because their faces are flat.
- Every mesh passed the validity checks (closed, manifold, consistent winding, no degenerate triangles, finite).

## Limitations and corrections recorded
- **Truth intervals are a 256 x 256 raster.** They cannot resolve features smaller than one column (about 0.0019 of the window). At resolution 128 the voxel centers fall exactly on column boundaries, so the nearest-column lookup picks a side by rounding. This is visible on the chair: strict Blocks scores 7.04% missing against the truth intervals but 1.95% against the reference surface cast at the voxel centers (`volumeExact`). Both scores are in the results; surface scores use the reference surface. The remaining 1.95% comes from the mask pixel grid (1024 px): the tight frame is pixel-rounded, so thin legs shift by up to about half a voxel at 128.
- **Typed-array bytes are an accounting**, not a measured process peak (temporaries inside `buildMesh` are not counted). Wall time is one run on this machine.
- **Thin-part widths** are bounding extents of slice loops, so a tilted or non-convex part is overestimated. They suit the vertical arms and legs used here.
- **Normal angle** uses the face normal of the nearest triangle, so it is large near edges and corners of the stepped Blocks mesh by construction.
- **Boundary displacement** pools both directions and is measured at the 1024 px mask grid, so a mesh exactly on the mask outline reads 0, and a one-pixel step reads 1.
- The truth volume (sum of intervals) differs from the reference volume by 0.6% (crate) to 2.6% (chair) because the raster quantises thin edges; the interval-by-interval agreement above is exact.
- Python was not used. No dependency was added.
