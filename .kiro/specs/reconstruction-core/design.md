# Design: Reconstruction core (Spec 1)

Requirements: `requirements.md` (R1 to R13). Conventions: `.kiro/steering/reconstruction.md`.

## 1. Approach in one paragraph

A pure TypeScript core turns a front mask, a side mask and an optional top mask into a boolean voxel grid (the strict hull), then into a closed triangle mesh, then into OBJ text. Everything the core needs (axes, sizes, projection) comes from one `convention` module. The first visible result is a quick-look page of the head fixture, built before the mesh extractor, so Ramsi can judge usefulness early. No part of the finished app uses AI, a network call or a development tool (R1).

## 2. Stack check (versions seen on the npm registry today)

| Piece | Choice | Version | Note |
|---|---|---|---|
| Build | Vite | 8.3.8 | `npm create` scaffold, then trimmed |
| UI | React | 19.3.1 | Only for the preview shell |
| Language | TypeScript | 7.0.2 | Strict mode |
| 3D | three + @types/three | 0.187.0 | Orbit controls, instanced cubes for the quick-look |
| Tests | Vitest 5.1.2, fast-check 4.11.0 | | Properties for the pure core |
| E2E | @playwright/test | 1.65.1 | A few runs, plus the Playwright MCP for visual checks |

TypeScript 7 and Vite 8 are new major versions. Task 1 installs them, runs a trivial test and a build, and falls back to the previous major if either fails. The stack stays provisional until that task passes. A Web Worker is Spec 3. The core is already worker-friendly: pure functions, typed arrays, no DOM.

## 3. Module layout

```
src/reconstruction/
  convention.ts      axes, view mapping, frames, sizing (single source of truth)
  mask.ts            Mask type, validation, generators, mirror/flip
  views.ts           view set validation, side canonicalization, opposite-side check
  hull.ts            strict visual hull -> Occupancy
  section.ts         experimental superellipse sections (separate code path)
  limits.ts          caps and size estimates
  mesh.ts            occupancy -> closed mesh
  fixtures.ts        cube, stepped, head masks and expected-occupancy formulas
src/export/obj.ts    mesh -> OBJ text, OBJ text -> parsed counts/bounds (test helper)
src/preview/         Three.js viewer (voxel quick-look first, mesh viewer later)
src/ui/              fixture picker, depth slider, view notes, export button
tools/               guards, Blender check script
```

`reconstruction/` imports nothing from the other folders (steering `structure.md`).

## 4. Physical size and depth (R4)

Inputs: overall height `H` (default 1), front frame `F = (fw, fh)` pixels, side frame `S = (sw, sh)` pixels.

- Width: `W = H * fw / fh`.
- Default depth: `D0 = H * sw / sh`.
- Depth in use: `D` (default `D0`, adjustable, positive and finite).
- Height: the front and side views represent the same physical height `H`. Their pixel heights and framing may differ. By default each silhouette's tight bounding box is mapped to `H`. This is a starting point only. Spec 2 adds alignment controls (per-view vertical offset and scale) so users can reconcile drawings whose framing differs.
- Voxel centers: `x_i = -W/2 + (i + 0.5) * W/nx`, `z_k = -D/2 + (k + 0.5) * D/nz`, `y_j = -H/2 + (j + 0.5) * H/ny`.

**Depth changes.** The side profile is sampled in normalized frame coordinates: `t = (k + 0.5) / nz` maps to side-frame column `floor(t * sw)` (after mirroring for the camera side). Because sampling uses `t`, not physical `z`, the occupancy does not depend on `D`. Changing `D` changes only the physical z coordinates, which scale by `D / D0`. In effect the side profile is stretched or compressed horizontally. The silhouette pattern is preserved, but not the profile's original proportions (a deeper `D` gives a longer nose, for example). The depth slider is cheap: only the mesh vertex z values change, with no reconstruction. The same normalized sampling applies to front columns (via `i`), and to the top view, which is framed to `W × D` (R4.5) and warns if its frame aspect differs from `W : D` beyond 5%.

## 5. Strict hull algorithm (R5)

Precompute per axis lookup tables, then one pass:

- `frontCol[i]`, `frontRow[j]` from normalized `i` and `j` (row measured from the top of the frame, so `v → -Y`).
- `sideCol[k]`, `sideRow[j]` (column mirrored so `u → -Z` for the canonical left-side view).
- `topCol[i]`, `topRow[k]` when a top view exists.

```
for j, k, i:
  keep = front[frontRow[j], frontCol[i]] && side[sideRow[j], sideCol[k]]
         && (no top || top[topRow[k], topCol[i]])
  occ[(j*nz + k)*nx + i] = keep
```

Cost is `nx*ny*nz` byte writes. `occ` is a `Uint8Array`. With frames defaulting to the tight silhouette box, projected centers are always inside the frame. The "outside the mask image is outside" rule (R5.2) still applies to explicit frames smaller than the volume, used by Spec 2, and is covered by a test with a deliberately offset frame.

Result: `{ occupancy, dims, viewsUsed, constraint: 'two-view' | 'three-view', notes[], warnings[], status }`. The ambiguity note for `two-view` reads: "Front and side only. Each horizontal slice is the front width times the side depth at that height, so round and square sections look the same. A top view would trim the corners." It is informational and does not change the status (R5.4). `status` is `ok` or `empty intersection`.

**Opposite side (R3.3).** Mirror it into canonical orientation, resample both side masks to the common side frame size, and report `differingPixels / totalPixels` as a warning when above 2%. It never changes occupancy.

**Brute-force reference** (tests only): for every voxel, compute projected pixel coordinates from first principles using `convention` formulas written a second time in the test, and check each mask. The property compares it with `hull.ts` on random small masks and resolutions.

## 6. Fixtures with known answers (R6)

All three are procedural. Fixtures at resolution 8×8×8 use mask frames of 8×8 pixels, so one pixel equals one voxel and the expected occupancy can be written down. Indices: `i` along X from the left, `j` from the bottom (row 0 is the lowest row), `k` index along Z from the back (`k=0` is -Z). In the canonical side image, column `u = 7 - k`.

**Cube.** Front, side and top masks all full 8×8. Expected: all 512 voxels. Bounds equal `W × H × D` exactly. (A second run uses 6×6 true pixels centered inside a 8×8 image with the whole-image frame, to test the boundary and "outside" rules.)

**Stepped.**
- Front: pixel is true when `j <= i` (a staircase rising to the right).
- Side (canonical, left-side view): true when `j < 4` for any `u`, and when `j >= 4` only for `u <= 3`.
- Top (optional): true everywhere except `i >= 6 and k >= 6` (a notch at the +X, +Z corner).

Expected occupancy, written as formulas, not derived from the code under test:

- Two-view: `occ(i,j,k) = (j <= i) && (j < 4 || (7 - k) <= 3)`. Count 248.
- Three-view: the two-view set minus `i >= 6 && k >= 6`. Count 218.

(The counts are cross-checks; tests compare voxel by voxel against the formula, and recompute the counts independently.)

Named transformation tests (R6.3) each assert the exact difference from the formula applied to the transformed input: swap front and side, mirror front horizontally, mirror side horizontally, flip top vertically. Each is known to change this fixture because none of the three masks is symmetric under those operations.

**Head** (front and side only). The size and shape are chosen so that the result is judged by eye. Units are fractions of a 256×256 frame, `v` from the top.

- Front: union of a head ellipse (center `(0.5, 0.38)`, half-axes `(0.30, 0.34)`), a jaw ellipse (center `(0.5, 0.62)`, half-axes `(0.20, 0.22)`), a neck rectangle (`x` 0.42 to 0.58, `v` 0.78 to 0.95), and two small ear ellipses (centers `(0.19, 0.42)` and `(0.81, 0.42)`, half-axes `(0.04, 0.08)`).
- Side (canonical left-side view, face on the image left): union of a cranium ellipse (center `(0.52, 0.38)`, half-axes `(0.34, 0.34)`), a jaw ellipse (center `(0.42, 0.62)`, half-axes `(0.18, 0.18)`), a nose wedge (triangle `(0.12, 0.45)`, `(0.04, 0.55)`, `(0.16, 0.58)`), a chin bump (ellipse center `(0.24, 0.74)`, half-axes `(0.08, 0.06)`), and a neck rectangle (`u` 0.44 to 0.66, `v` 0.78 to 0.95).

These numbers are the recorded v1 inputs of a fixed fixture, stored as data in `fixtures.ts` with `HEAD_FIXTURE_VERSION = 1`. A test renders the masks at 256×256 and compares a hash, so the masks cannot change silently. The head has no ground-truth occupancy. It is tested for closed mesh, finite coordinates, determinism, bounds and a nose that extends in +Z beyond the cranium.

**Current version: v2.** v1's nose wedge floated in front of the face (a defect in the fixture, found by looking at the voxel page). v2 moves only the wedge's two back vertices into the face: nose `(0.22, 0.45), (0.04, 0.55), (0.27, 0.58)`. The front shapes are unchanged. v1 is kept in code and in the log. The change fixes the drawing, not the reconstruction: no automatic gap-filling is added. With front and side only, the nose is still as wide as the head at that height (the two-view ambiguity), and the page says so.

**Revision rule (R11.7).** The fixture changes only to correct a defect in the fixture (for example, a mask that does not match this description). It is never changed to make an algorithm look better. Every revision gets an entry in `docs/fixtures/head-fixture-log.md` (date, what changed, why, previous-version results kept next to the new ones), and the version number and hash are bumped together.

Nose, ear and chin detail come from only the side profile and the front width at the same heights, so they come out boxy in the strict hull. Eye sockets, nostrils and mouth are not recovered, and the page says so (R11.3).

## 7. Experimental rounded sections (R10)

Separate file `section.ts`. The strict hull stays the default and is never modified.

For each height row `j` and its front intervals `Fi = [x0, x1]` and side intervals `Sk = [z0, z1]` (maximal runs of true pixels in that row), voxel `(x, z)` is retained when it is inside the strict hull and, for the interval pair `(Fi, Sk)` containing it:

```
|(x - cx) / a|^n + |(z - cz) / b|^n <= 1
```

with `cx, a` the center and half width of `Fi`, `cz, b` the center and half depth of `Sk`, and `n` the artist-chosen exponent (`n = 2` ellipse, `n = 4` squircle, large `n` approaches the rectangle). The result is a subset of the strict hull (R10.4). A top view, when present, is applied afterwards as another intersection.

**Comparison** (`/compare.html`), in two stages. Stage 1 (voxel diagnostic, task 7) renders the head and stepped fixtures as cubes, left "Strict hull", right "Assumed round section" with an exponent slider, same camera (orbit linked). It shows problems early but is not used to decide adoption. Stage 2 (mesh checkpoint, task 11) renders the same comparison on surfaced meshes, solid and wireframe. Ramsi judges Stage 2 and the decision with reasons goes into the DevLog. Until then, nothing downstream depends on `section.ts`.

**Known weakness to look for in the comparison:** with several intervals in a row (for example both ears and the head at ear height), each pair gets its own ellipse, so ears are tubes between head and ear extents. This is acceptable for a feasibility check and is noted on the page.

## 8. Voxel diagnostic before the mesher (R11)

Task order puts a minimal page before the surface extractor. It draws occupied voxels as a Three.js `InstancedMesh` of cubes (resolution up to 64 for this page, with a stated cap) with orbit controls, a fixture picker, the three masks as small canvases, the views used and the ambiguity note. It is a diagnostic for spotting wrong axes, mirroring and gross shape problems. Cubes alone are too blocky to judge usefulness, so a surfaced head preview is required at the mesh checkpoint (task 11) before any usefulness decision.

## 9. Limits and memory (R7)

Initial values to measure and adjust in the limits task. They are not promises.

| Item | Starting value | Reason |
|---|---|---|
| Voxel cap | 2^24 (256³) | occupancy `Uint8Array` is 16 MB |
| Triangle cap | 1,200,000 (lowered from a starting 1,500,000 after measurement, see below) | index buffer 14 MB, positions up to 41 MB, OBJ text about 133 MB |
| Peak budget | 512 MB for core buffers | leaves room on a 16 GB machine with the IDE open |
| UI default resolution | 96³ | quick response, adjustable up to the caps |

**Measured (task 8, `npm run measure:limits`, numbers in `docs/kiro-workflows/reconstruction-core/task-8/measurements.json`).** Node 22.14 on Windows, 15.7 GB RAM. Times vary about 2x between runs, counts do not.

| Measurement | Result |
|---|---|
| Strict hull, full box, 256^3 | 157 to 371 ms, 16 MB occupancy, 786,432 triangles for a plain box (6 n^2 faces, one quad per face, not merged) |
| Head (strict hull) at 64 / 128 / 192 / 256 | 38,120 / 156,544 / 352,460 / 628,560 triangles, all under the cap |
| Head (assumed round section, exponent 2) at 256 | 596,248 triangles |
| Checkerboard at 256^3 | needs 100,663,296 triangles; rejected in 63 to 98 ms, before any mesh buffer exists |
| Synthetic worst case at 1,500,000 triangles, 3 vertices per triangle (no sharing at all) | peak **527.5 MB** above the process baseline: over the 512 MB budget |
| Synthetic worst case at 1,500,000 triangles, 2 vertices per triangle (shared quad corners) | peak 424.5 MB (one reviewer re-run: 411.4 MB): inside the budget at 83% |
| Synthetic worst case at **1,200,000** triangles, 3 vertices per triangle | 41 MB positions, 14 MB indices, 133 MB OBJ text, peak **429.9 MB**: inside the budget at 84% (a reviewer's own re-run gave 442.5 MB, 86%; treat the margin as about 14 to 16%) |

**Decision: the triangle cap is 1,200,000.** The first measurement used 2 vertices per triangle and looked fine at 1,500,000. The task review pointed out that this bound only holds for shared quad corners. Re-running at the true worst case of 3 vertices per triangle broke the budget (527.5 MB), so the cap was lowered. A 256^3 plain box (786,432 triangles) and the head at 256^3 (628,560) still fit. The cap is still provisional: tasks 9 and 10 repeat the measurement with the real mesher and the real OBJ writer, and may lower it again. The mesh and OBJ numbers above are from synthetic buffers of the worst-case size. **Real mesher (task 9):** the worst real case under the cap is a 58^3 checkerboard (every filled voxel its own cube): 1,170,672 triangles, 780,448 vertices (0.667 per triangle), 22.3 MB of mesh buffers, built in 66 ms. The head at 256^3: 628,560 triangles, 0.5 vertices per triangle, 10.8 MB. So for option A the mesh is small and the OBJ text dominates memory; task 10 measures that. **Real OBJ writer (task 10, `npm run measure:obj`, its own process so the peak belongs to it; numbers in `docs/kiro-workflows/reconstruction-core/task-10/measurements.json`):** the worst real case under the cap writes 47.3 MB of text in 100 parts in 0.56 s; the head at 256^3 writes 22.1 MB in 0.24 s. The peak for the whole measurement, including building both meshes, rose 162.6 MB above baseline: 32% of the 512 MB budget. **The 1,200,000-triangle cap is kept, now with a wide margin.** The writer builds `Blob` parts and never joins one string in the app. If the real peak is tight, the OBJ writer should hand `Blob` parts to the download instead of joining one string (the join holds the text twice for a moment).

Before any allocation: validate numbers (R7.5), compare `nx*ny*nz` with the voxel cap (R7.3). After the hull and before the mesh: count exposed faces in one pass over `occ` with no allocation, convert to a triangle count (2 per face), compare with the triangle cap (R7.4). OBJ text is built in chunks (array of strings joined once, or a `Blob` of parts) so the full text is held once. The limits task measures peak heap with `process.memoryUsage()` at the caps on a checkerboard and on a full box, and records the numbers in the DevLog.

## 10. Surface extraction spike (R8.7)

Compare three options on the cube, stepped and head fixtures, and one random-noise occupancy:

| Option | Strength | Risk |
|---|---|---|
| A. Culled voxel faces (quads split to triangles) | Exact, predictable, closed by construction if difficult cases are handled | Blocky |
| B. Marching cubes on the occupancy field | Smoother | Ambiguous cases, needs care for closedness, vertices off the voxel grid |
| C. Surface nets | Smoother, fewer triangles | More code, boundary handling |

Criteria: closed on the three fixtures including volume-boundary contact, triangle count, runtime and memory at 96³ and 128³, determinism, appearance in the quick-look. Expectation before the spike: A is the Spec 1 baseline, and smoothing (Spec 4) looks at B or C. The spike decides and records why, with screenshots.

**Difficult configurations under option A** (R8.4). Voxel connectivity is 6-neighbour (face adjacent). Voxels that share only an edge or a corner are separate solids that touch.

- Each vertex position gets one vertex per group of incident faces that are connected around it through shared edges (a "fan"). Where two solids touch at an edge or a corner, that position has two fans, so there are two vertices at the same position. This keeps every edge in exactly two triangles except in the self-touch case described below.
- Edge-touch test: two voxels sharing one edge gives 16 vertices and 24 triangles, closed.
- Corner-touch test: two voxels sharing one corner gives 16 vertices and 24 triangles, closed.
- Thin features: a one-voxel-thick plate is kept; both sides are separate faces, closed. No automatic removal.
- Face winding is counter-clockwise seen from outside.

**Spike result (task 9): option A is chosen.** Full record: `docs/kiro-workflows/reconstruction-core/task-9/spike.md`. A was exact (volume ratio 1), the fastest (head at 128^3 in 161 ms, against 8.0 s for B and 1.4 s for C) and manifold on every fixture. On binary occupancy all three methods are terraced, so smoothing is not an extraction choice: it needs a smoothing pass or a scalar field, which is Spec 4.

**Watertight and manifold are tested separately.** Watertight: every directed edge appears exactly as often as its reverse (no holes, exact volume). Manifold: every edge is in exactly two triangles. Option A is always watertight with the exact volume.

**One documented limit: self-touch.** When a shape loops round and touches itself along one lattice edge, the two diagonal cells at that edge are joined through the rest of the shape around both ends of the edge, so one vertex per corner cannot separate the two sheets. The mesh stays watertight with the exact volume, but that edge has four triangles. It does not occur on the cube, stepped or head fixtures. Tests assert that non-manifold edges never outnumber pinched edges (edges where two cells meet only diagonally). A fix would place vertices per edge, not per corner; it is deferred unless a real drawing triggers it.

## 11. OBJ export (R9)

`src/export/obj.ts` writes a header of comments (axes, units, the overall height as the scale, the Blender import settings, an optional one-line source description with line breaks removed, and the vertex and triangle counts), then `o solid_sketch`, `s off`, the `v` lines and the `f` lines with 1-based indices. No normals or UVs in Spec 1. Numbers are fixed point with up to 6 decimals, no exponent and no `-0`; values of 1e15 or more are rejected. The file is a list of parts of at most 20,000 lines each, for `new Blob(parts)`. `src/export/objParse.ts` is an independent reader used by the tests. The export button and the stale rule (R9.2, R9.3) are task 12.

## 12. Blender check, a development acceptance check (R13)

Not part of the app. The conversion is the Blender OBJ importer's axis settings, no export-time change:

- Export convention: Y up, +Z toward the viewer, which is OBJ forward `-Z` and up `+Y` in the importer's terms.
- Importer settings: `forward_axis = NEGATIVE_Z`, `up_axis = Y` (Blender's defaults). Resulting mapping: app `(x, y, z)` becomes Blender `(x, -z, y)`.
- The check script reads the enum identifiers from the installed Blender instead of assuming them, and records the importer operator name and settings actually used (Blender 5.2.3 LTS).

Expected, to be measured:

- Axis directions: app +X maps to Blender +X; app +Y (up) maps to Blender +Z; app +Z (face, toward the viewer) maps to Blender -Y, which is Blender's own front direction.
- Dimensions: `W × D × H` in Blender X, Y, Z.
- Landmarks for the stepped fixture (two-view) at `H = 1, W = D = 1`, voxel size 1/8: the highest voxel `(i=7, j=7, k=4..7)` and the lowest corner voxels. At least three landmark vertex positions are computed from the formula in §6 by a small independent script and compared within one voxel.
- Views where the step is visible: the stair profile in Blender's front view, the L-shaped step in the side views, and, for the three-view variant only, the notch in the top view. The two-view variant looks like a full square from the top, so no step is required there.

The check saves screenshots, measured dimensions, landmark positions and settings to `docs/kiro-workflows/reconstruction-core/blender-check/`. The same check runs on the head OBJ.

## 13. Test plan summary

| Area | Tests |
|---|---|
| Convention | projection to expected 2D position; pixel footprint is a rectangle times the full depth ray |
| Mask and views | validation matrix; mirror twice is identity; left/right conversion; opposite-side warning |
| Sizing | W/H equals front aspect; depth change scales z only, occupancy unchanged |
| Hull | brute-force reference; adding top never adds voxels; order-independent; deterministic |
| Fixtures | cube; stepped two-view and three-view by formula; four named transformations |
| Sections | subset of strict hull; large exponent approaches it; ellipse inequality at n = 2 |
| Limits | errors before allocation; checkerboard rejected by triangle cap; measured peak |
| Mesh | finite; valid indices; closed on fixtures; edge and corner touch; empty mesh; byte-identical |
| OBJ | serialize then parse |
| Browser | Playwright: fixture, depth slider, view notes, wireframe, export download; visual check by screenshot |
| Dev check | Blender import with measured axes and landmarks |

Per `tech.md`: affected tests during iteration, full suite once before review.

## 14. Task order outline (detailed in `tasks.md`)

1. Scaffold, tooling check, versions fallback.
2. `convention` + projection tests.
3. `mask` + validation + generators; `views`.
4. Sizing and depth.
5. `hull` + brute-force reference; cube and stepped fixtures.
6. Fixed head fixture (versioned) and voxel diagnostic page. **Review checkpoint A:** Ramsi looks at the head as cubes (diagnostic only).
7. `section.ts` and the voxel comparison. **Review checkpoint B:** Ramsi looks at strict versus assumed round section as cubes (diagnostic only).
8. Limits and memory measurement.
9. Extraction spike, then `mesh`.
10. OBJ export and round trip.
11. Mesh viewer, surfaced head preview and surfaced strict-versus-round comparison. **Review checkpoint C:** usefulness decision from surfaced meshes, recorded in the DevLog. Spec 2 does not start before this.
12. Depth slider, stale and empty states, export button.
13. Blender check on stepped and head, records saved.
14. Playwright run, DevLog, workflow records.

## 16. Checkpoint C revision (2026-11-27, approved by Ramsi)

Evidence: `docs/kiro-workflows/reconstruction-core/checkpoint-c/README.md`.

**Views.** `validateViews` requires front, side and top. A new option `{ twoViewMode: true }` accepts front and side alone. The missing-top error names the top view and says two-view mode exists. The opposite side stays optional. `hull.ts`'s two-view note becomes a warning that says the result is too big and that narrow parts become strips as deep as the whole object.

**Why a narrow part becomes a strip.** At one height, the front view gives each part's width, but the side view gives only the depth of everything at that height together. A part that is its own piece in the front view (an ear tip, an arm) therefore gets the whole object's depth. The strict hull makes it a full-depth strip; the round section makes it a full-depth oval. The top view gives each part's depth at its width and removes most of it. The slice picture `checkpoint-c/slice.png` shows this.

**Rounded shapes switch.** `section.ts` is unchanged. The pages show a "Rounded shapes" switch, off by default, exponent 2; the compare page keeps the slider. Measured on six shapes with three views: helps head (15% to 3.7% extra) and torso (17% to 5.7%), small help on the bottle, slightly worse on the mug (handle shaved), cuts away 21% of the crate and 19% of the chair.

**Examples.** The Blender test shapes (`tools/blender/make-shape-fixtures.py`, data in `src/reconstruction/fixtures-data/`) become the built-in examples next to the cube and the stepped fixture. `blenderFixtures.ts` imports all six JSON files statically, which is fine for tests; for the pages the data is loaded with a dynamic `import()` when a shape is picked, so it is not in the first-load bundle. The hand-placed head v1 and v2 stay in tests and in `docs/fixtures/head-fixture-log.md`.

**Measuring.** `npm run experiment:shapes` compares every shape with its true model. A strict hull can never be smaller than the real object, so "missing" volume in a strict-hull result is the measurement's own error floor (0 to 0.4% at the 64 grid; up to 7% for the chair's thin parts at the 128 grid).

## 15. Risks and open decisions

- **Opposite side handling (decided here, change if wrong):** consistency warning only, never an occupancy constraint.
- **Minimum input:** front and side are required. A single view is rejected with a clear message.
- **Frames:** default is the tight silhouette box; whole-image frames arrive with alignment in Spec 2.
- **Front and side represent the same physical height.** Pixel heights and framing may differ; tight silhouette bounds are only the starting default, and Spec 2 alignment controls reconcile differences (§4).
- Cap values are starting values and may change after measurement.
- TypeScript 7 and Vite 8 compatibility is checked in task 1.
- Blender axis mapping is expected, not yet measured.
