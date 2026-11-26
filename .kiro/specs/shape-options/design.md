# Design: Shape options and smoothing (Spec 4)

Requirements: `requirements.md` (R1 to R11, candidates C1 and C2). Conventions: `.kiro/steering/reconstruction.md`. Core: `src/reconstruction/`. Slots and switch state: Spec 2 (`.kiro/specs/image-input/`). Worker build, depth and export: Spec 3 (`.kiro/specs/app/`).

## 1. Approach in one paragraph

The Rounded shapes switch stays exactly as it is (section 2). New work is a pure mesh filter, `smoothMesh`, that takes the mesh `buildMesh` made and moves its vertices with a Taubin smoothing step (shrink, then inflate, so the volume barely changes), then clamps every vertex to within 0.4 voxel of where it started on each axis (so at most 0.7 voxel in any direction, the fixed "largest move" shown to the user). The triangle list is never touched, so a closed mesh stays closed and the triangle and vertex counts stay at what the Spec 1 cap checked. The filter runs inside Spec 3's worker as the last part of stage 3, controlled by one new field (`smoothing`, 0 to `SMOOTH_LEVELS.length - 1`, normally 0 to 3) in the build request, the slot state and the build summary. Off means the function is not called and the bytes are the Spec 1 bytes. The viewer draws a smoothed result with vertex normals (a new pure function) and keeps flat shading for the voxel mesh. OBJ export writes the displayed mesh with a header that says whether it is smoothed. GLB export (stretch) is a small hand-written writer of the same mesh. Candidates (revolve, hollow) are described in section 15 and are not designed for build.

## 2. The Rounded shapes switch (existing, recorded)

- Code: `src/reconstruction/section.ts` (`reconstructSection`, `ASSUMED_ROUND_LABEL`, `SECTION_NOTE`), called instead of `reconstructHull` when rounded. Default exponent 2, minimum 1 (`invalid-exponent` below it). Tests: `src/reconstruction/section.test.ts`.
- State: `rounded` and `exponent` in Spec 2's `SlotsState` (`setRounded`, `setExponent`). `setRounded` bumps `revision`. The interface has no exponent control: the exponent is fixed at 2, and the `exponent` state field and `setExponent` stay unused. Build: Spec 3's request carries `rounded` and `exponent`. Label: Spec 3's `factsModel` shows "Strict hull" or the `ASSUMED_ROUND_LABEL` constant from the summary. The constant's display form is capitalised ("Assumed round section") and is the one string used by the label, the combined label and the tests.
- This spec changes **none** of it. It adds tests only (task 5): the combination of rounded and smoothing (occupancy unchanged by smoothing, both labels shown, build order rounded occupancy, then mesh, then smoothing).
- Decided by Ramsi: the switch is recorded as existing and kept. Nothing about it is open.

## 3. Stack and module layout (locked on approval)

Vite 8, React 19, TypeScript 7 strict, Three.js `MeshView`, Vitest and fast-check, Playwright (Spec 2 task 7d). **No new dependencies.** Same stack as Specs 1 to 3.

```
src/reconstruction/                 (pure TypeScript; imports only other reconstruction files)
  smooth.ts        smoothMesh, SmoothOptions, smoothOptionsFor, SMOOTH_LEVELS, SHIFT_LIMIT_VOXELS,
                   MAX_MOVE_VOXELS                                                          NEW   R3, R4, R10
  occupancyArb.ts  fast-check generators (blobs, boxes, thin sheets, checkerboards) for tests  NEW   R4 (test support)
  normals.ts       computeVertexNormals(mesh) -> Float32Array                               NEW   R5
src/export/
  obj.ts           ObjMeta gets optional `smooth?: boolean`; header writes `s 1` when true   EDIT  R8
  glb.ts           glbParts(mesh, meta) -> BlobPart[]   (imports reconstruction/ only)      NEW   R9 (stretch)
  file.ts          (Spec 3) buildObjBlob unchanged; buildGlbBlob added in the stretch task   EDIT  R8, R9
src/preview/
  MeshView.tsx     new prop `shading?: 'flat' | 'smooth'` (default 'flat'); smooth uses normals EDIT R5
src/workers/       (Spec 3 files; edited after they exist)
  protocol.ts      BuildRequest.smoothing?: 0|1|2|3; BuildSummary.smoothing; parse rule       EDIT  R6
  pipeline.ts      surfaceOf: buildMesh then smoothMesh when level > 0                       EDIT  R6
  job.ts           error mapping for the new codes                                           EDIT  R6
src/ui/state/      (Spec 2 and 3 files; edited after they exist)
  slots.ts         SlotsState.smoothing, action setSmoothing (bumps revision)                EDIT  R6.3
  facts.ts         surfaceLine(summary) and the second label                                 EDIT  R3.4, R7.2
src/ui/
  ShapeOptions.tsx  the smoothing control (4 buttons) placed beside the Rounded shapes switch NEW   R7
  App.tsx          mount the control                                                          EDIT  R7
  Compare.tsx      smoothed beside unsmoothed, 64 grid examples only (Stretch)                EDIT  R7.5
```

**Dependency rule check.** `reconstruction/` imports nothing from other folders. `smooth.ts` imports `Mesh` from `mesh.ts`, `ReconstructionError` and `assertPositiveFinite` from `errors.ts`, `Dims` and `Size` types from `convention.ts`. `normals.ts` imports only `Mesh`. `export/glb.ts` imports `Mesh` only. `occupancyArb.ts` is test support (imports fast-check, so it is imported only by `*.test.ts` files and is listed in the source-text test's allow list). `workers/` imports `reconstruction/`. The geometry core stays free of React, DOM, worker and Three.js imports (`tech.md`). A source-text test, like Spec 1's, bans those names in `smooth.ts`, `normals.ts` and `glb.ts`.

**Spec 1 files edited:** none in `src/reconstruction/` except new files. `src/export/obj.ts` gets one optional field. The unsmoothed OBJ bytes do not change (test).

## 4. The smoothing filter (R3, R4)

**Alternatives considered.**
- **Plain Laplacian smoothing** (average of neighbours): simple but shrinks the shape every pass. A head loses visible volume after a few passes. Rejected.
- **Taubin smoothing** (a shrinking step, λ > 0, then an inflating step, μ < 0, per pass): volume nearly constant, a dozen lines more than Laplacian, no new data structures. **Chosen.**
- **Blur the occupancy and re-extract** (a smooth density field, then a surface at its 0.5 level): good surface, but it is a different mesher with new topology rules, new closedness proofs, and a change to Spec 1's mesher. Higher risk than the time allows. Rejected for this spec.
- **Surface nets or dual contouring instead of culled faces:** same objection, and Spec 1 task 9 spent its spike choosing the mesher. Rejected.
- **Relaxing only vertices on stair steps** (a feature test): more code, more edge cases, and the clamp already bounds the movement. Left as an open question (section 17, question 6).

**Function.**

```
export interface SmoothOptions {
  readonly passes: number          // integer 0..SMOOTH_MAX_PASSES (20)
  readonly lambda: number          // 0 < lambda <= 1, default 0.5
  readonly mu: number              // mu < 0 and |mu| > lambda, default -0.53
  readonly maxShift: readonly [number, number, number]   // per-axis clamp in model units, each > 0 and finite
}
export function smoothMesh(mesh: Mesh, options: SmoothOptions): Mesh
export function smoothOptionsFor(level: 0|1|2|3, dims: Dims, size: Size): SmoothOptions
```

`smoothOptionsFor` maps the level to passes and computes `maxShift = SHIFT_LIMIT_VOXELS × (W/nx, H/ny, D/nz)`. Constants (each in `smooth.ts`): `SMOOTH_LEVELS = [0, 2, 5, 10]` passes for Off, Light, Medium, Strong; `SHIFT_LIMIT_VOXELS = 0.4`; `MAX_MOVE_VOXELS = 0.7` (0.4 × √3 = 0.69, rounded up; the only movement figure shown); `LAMBDA = 0.5`; `MU = -0.53` (the passband value 1/λ + 1/μ ≈ 0.11, the usual choice that avoids shrinkage).

**Level gate (task 1, before any interface work).** After 5 passes most step vertices sit at the clamp (steps are 1 voxel high, the clamp is 0.4), so Medium and Strong may look the same. Task 1 measures, on the head and the crate at each level, the fraction of vertices at the clamp and the step height before and after, and saves screenshots. Rule (R4.13): if Medium and Strong differ by less than 10 percentage points in clamped fraction on the head, the set becomes Off, Light, Strong (2 and 10 passes); if Light and Strong also differ by less than 10 points, Off and On (5 passes). The set is fixed in task 1, not at Checkpoint F. Constants and strings derive from `SMOOTH_LEVELS`. A residual step of about 0.2 voxel and some faceting remain at any level; the help text says "softens" and never "removes".

**Shift-limit fallback (R4.10).** If a generated case gives non-positive volume or a zero-area triangle, `SHIFT_LIMIT_VOXELS` becomes 0.3 and `MAX_MOVE_VOXELS` 0.6. This is decided in task 1 before strings are written. No other value is chosen later.

**Steps of `smoothMesh`.**
1. Validate options and mesh arrays (section 9). If `passes === 0` or `triangleCount === 0` return the input mesh object itself (identity). This is what keeps level 0 byte-identical and allocation-free.
2. No memory budget check. Memory is bounded by the Spec 1 triangle cap (R10.1): at 1.2 M triangles, V is at most about 600,000, the neighbour list at most 4 × T × 4 B ≈ 19 MB, two Float64 working buffers about 29 MB, the original copy about 7 MB, so under 100 MB. Task 1 records the measured peak at the cap.
3. Build the neighbour list in compressed form without any `Map` or `Set`, from **axis-aligned edges only**. `buildMesh` splits each quad along a fixed diagonal, so a plain average over triangle edges counts one diagonal per quad and biases the filter along that direction (and breaks mirror symmetry). An edge is a diagonal when the original positions of its end vertices differ on two axes; it is skipped. Count each vertex's directed entries from the index array (each triangle (a, b, c) contributes a↔b, b↔c, c↔a for the pairs that differ on exactly one axis), prefix-sum into `offsets: Uint32Array(vertexCount + 1)`, fill `neighbours: Uint32Array`, then sort and drop duplicates inside each vertex's slice (at most 4 neighbours on a flat region, 6 at a corner; insertion sort is enough and deterministic). Entries before dedupe are at most 4 × triangleCount. Task 1 first checks on generated occupancy that `buildMesh` makes only unit quads (every edge has length one voxel edge or is a quad diagonal); if it does not, the symmetry property (h) is replaced as stated in R4.
4. Copy the original positions into `orig` (the mesh's `Float32Array`, no copy needed if the input is not mutated), and make two `Float64Array` working buffers. Run `passes` times: step A with weight λ, step B with weight μ. One step computes, for each vertex v in index order, `d = (mean of neighbour positions) − p[v]`, summing neighbours in slice order, and writes `q[v] = p[v] + w × d` into the other buffer, then the buffers swap. A vertex with no neighbours does not move. No allocation inside the loop. All arithmetic is double precision.
5. Clamp in double precision: for each vertex and axis, `p = orig + clamp(p − orig, −maxShift, +maxShift)`. Then round once into the output `Float32Array`.
6. Return `{ positions, indices: mesh.indices (same object), vertexCount, triangleCount }`.

**Why the connectivity is safe.** Smoothing writes only positions. (Skipping diagonals changes only which neighbours are averaged, never the index array.) `edgeReport` reads only indices, so it is equal by construction (R4.4). Vertices that `buildMesh` split at an edge-touch or corner-touch (same position, different fans) have different neighbour sets, so they may drift apart by up to twice the shift limit. The mesh stays closed and manifold in the index sense; two solids that touched along an edge may show a hairline gap of at most 0.8 voxel (section 12). This is rare in real drawings (diagonal-only contact) and is stated in the help text only if the example set shows it.

**Why a per-axis clamp of 0.4.** A one-voxel-thin wall has faces one voxel apart. If each face can move at most 0.4 voxel, they stay at least 0.2 voxel apart, so a thin wall cannot fold through itself and the signed volume stays positive (R4.10). The same limit keeps every vertex within 0.4 voxel per axis and 0.7 voxel in any direction of where `buildMesh` put it, which is the drawing's own pixel uncertainty at the 64 grid. The tooltip and the surface line say "under 1 voxel" and "largest move 0.7 voxel", both from `MAX_MOVE_VOXELS`. The limit is applied in model units per axis so unequal voxel sizes (depth stretched at default size D) behave.

**Volume bound.** The first-order bound (surface area × largest displacement) is vacuous: for a 10-voxel cube it allows about 24% of the volume, so it tests nothing and is not used. The requirement (R4.6) is a fixed measured one: |ΔV|/V at most 3% at Medium on the eight examples and at most 5% at each level on generated blobs of at least 6 × 6 × 6 voxels. A failure triggers the named fallback (shift limit 0.3), never a change to the percentages. Task 1 runs these numbers as the first step so a failure shows before the other tests are written.

**Determinism and tolerance.** Fixed vertex order, fixed neighbour order (sorted), double-precision arithmetic with no `Math.random`, no time, no object iteration order. Working buffers are `Float64Array`; float32 rounding happens once, when the result is stored (about 14 MB more at the cap than float32 buffers, accepted). Position tolerances in tests are `2 × ulp32(|coordinate|) + 1e-9`: at the 128 grid a voxel is about 0.0078 model units and one float32 step at coordinate 0.5 is about 7.6e-6 voxel, so a fixed voxel tolerance below that would flake. Same input gives the same bytes in the same engine. (Across engines, IEEE double arithmetic in JavaScript is exact for + − × ÷, and the code uses no `Math.sin`, `exp` or similar, so bytes are expected to match across browsers; the test asserts it on the same engine only.)

**Performance sketch.** About 4 to 6 neighbours per vertex × 2 × passes × V. At the Strong level (10 passes, 20 steps) and V near 600,000 (the cap, 1.2 M triangles), that is about 60 M neighbour reads, which should take about a second in the worker. Measured in task 5 against the 3 s limit (R10.2).

## 5. Normals and shading (R5)

`computeVertexNormals(mesh)` accumulates, per triangle, the un-normalised face normal (cross product, whose length is twice the area, so large triangles weigh more) into its three vertices, then normalises, writing a zero vector where the sum has length 0. It allocates one `Float32Array(3V)` (accumulated in the same array, then normalised in place; the per-triangle cross product uses doubles).

`MeshView` gets `shading?: 'flat' | 'smooth'`. `'flat'` is the current code path untouched (flat-shaded material, no normal attribute). `'smooth'` sets `geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3))` from `computeVertexNormals` and uses `flatShading: false`. The caller passes `'smooth'` only when the displayed summary has a smoothing level above 0. The wireframe mode does not use normals. The normals are computed on the page when the displayed mesh changes. **Decided now, not left as a fallback:** after a Spec 3 depth change the page scales the existing normals analytically (n' ∝ (nx, ny, nz / ratio), renormalised) and never recomputes them, so a slider drag costs O(V) arithmetic, not a triangle pass. Task 2 measures `computeVertexNormals` at the triangle cap. Pass criterion: at most 50 ms. If it is over, task 2 moves the computation into the worker: the job result carries a `normals` `Float32Array` (transferred, 12 bytes per vertex) when smoothing is on, and the page does not call `computeVertexNormals` for built results. Task 2's notes record which case applies.

The `MeshView` geometry effect currently depends on `[mesh, size, mode]`. Task 2 adds `shading` (and the normals array when given) to that dependency list, so a shading change rebuilds the geometry. The viewer root exposes `data-shading` (`flat` or `smooth`), added in task 2.

## 6. Build path integration (R6)

The edits are small because Spec 3 split the build into functions.

- **Request.** `BuildRequest.smoothing?: 0 | 1 | 2 | 3`, default 0 (the upper bound is `SMOOTH_LEVELS.length - 1` after the level gate of section 4). `parseBuildRequest` rejects a value that is not an integer from 0 to that bound with `RequestError` naming `smoothing`. A missing field means 0, so old requests and Spec 3's recorded hashes are unaffected.
- **Pipeline.** In `surfaceOf` (stage 3, "Building the surface"): `const mesh = buildMesh(...)`; `return level > 0 ? smoothMesh(mesh, smoothOptionsFor(level, dims, size)) : mesh`. The progress stage numbers do not change (still 4); the stage name stays "Building the surface". The triangle cap is checked by `buildMesh` before any buffer is allocated, as now.
- **Summary.** `BuildSummary.smoothing: { level: 0|1|2|3, passes: number, maxMoveVoxels: number }` always present (level 0 gives `passes: 0` and `maxMoveVoxels: 0`; otherwise `maxMoveVoxels` is the constant `MAX_MOVE_VOXELS`). Counts are those of the unsmoothed mesh because smoothing does not change them.
- **State.** `SlotsState.smoothing: 0|1|2|3` (default 0), action `setSmoothing(level)`. It bumps `revision` only when the value changes. Spec 3's displayed result then shows "Out of date" (R6.3). No other Spec 3 rule changes.
- **Depth.** Spec 3's `scaleDepth` runs after smoothing on the page and scales z of the smoothed mesh. The smoothing was computed at the default depth, and the surface line describes that pre-scale mesh. At a depth ratio of 3 the z shift is up to 1.2 default voxels; the control's help line then says "Smoothing is done before depth scaling".
- **Known cost.** Changing the level forces a full rebuild and an "Out of date" step, although smoothing is a cheap post-process, because the worker drops the occupancy after a build. Accepted for the schedule. The Build button label stays obvious ("Build") for the judge flow. A later optimisation would cache the unsmoothed mesh.
- **Cancel and supersede.** Unchanged: smoothing is inside the worker call, which Spec 3 terminates on cancel. There is no cooperative cancel and nothing partial can reach the page.
- **Worker transfer.** The worker transfers `positions` (a fresh array) and `indices` (the shared array from `buildMesh`). With smoothing off nothing changes.

Spec 3 files do not exist at the time of writing. Tasks 3 and 4 start only after the Spec 3 tasks named in `tasks.md` are merged, and read the real files first. If a name differs, the real name wins and this section is updated in the task notes.

## 7. Export (R8, R9)

**OBJ.** `ObjMeta` gains `smooth?: boolean`. `objHeader` writes `s 1` instead of `s off` only when `meta.smooth === true`; every other line is unchanged, so the unsmoothed bytes are identical (test against the Spec 1 text and hashes computed from the unchanged writer). The caller (Spec 3's `objSourceNote`) appends `, smoothed Medium (largest move 0.7 voxel)` to the source line from the displayed summary. Blender reads `s 1` as smooth shading (a development check in task 4b). The export file name is Spec 3's, unchanged.

**GLB (stretch).** One function, `glbParts(mesh, meta): BlobPart[]`, in `src/export/glb.ts`. Layout of the file:

```
header (12 bytes):  magic 0x46546C67 'glTF', version 2, total length (uint32 LE)
JSON chunk:         length (padded to 4 with spaces), type 0x4E4F534A 'JSON', JSON text
BIN chunk:          length (padded to 4 with zeros), type 0x004E4942 'BIN\0', then
                    positions (float32 x3 per vertex), [normals (float32 x3)], indices (uint32)
```

JSON: `asset { version: "2.0", generator: "Solid Sketch" }`, one scene and one node, one mesh with one primitive (`mode: 4` triangles, `attributes: { POSITION: 0, NORMAL: 1 }` when smoothed, `indices`), one buffer with the BIN byte length, buffer views (positions and normals with `target: 34962`, indices with `target: 34963`), accessors (`POSITION` with `componentType: 5126`, `type: "VEC3"`, `min` and `max`; `NORMAL` likewise without min and max; indices `componentType: 5125`, `type: "SCALAR"`). The BIN offsets are multiples of 4 by construction (float32 and uint32). The `extras` field on the asset records the height, the source note and the smoothing line as text (sanitised like OBJ comments). The returned parts are `[header bytes, json bytes, positions view, normals view, indices view, padding]`, passed to `new Blob`, so no array is joined or copied. Typed-array views are only valid on little-endian platforms; `glbParts` checks once and throws `GlbError('big-endian')` otherwise.

**Alternatives.** A library writer (for example Three.js `GLTFExporter`, shipped inside the installed `three` package): it would also work and costs no new dependency, but it needs a Three.js scene, builds the file in memory as one `ArrayBuffer`, and would put a Three.js import into `export/`, against the structure rule ("`export/` imports `reconstruction/` only"). A hand-written 100-line writer with an independent test parser is smaller and testable in Node. **Chosen: hand-written.** Cost of the choice: the validity of our own file is on us, so the independent parser test and a Blender import check are required before it ships.

**Unit.** glTF is meters and Y-up with +Z toward the viewer for a front-facing model. The convention already matches, so no axis conversion is applied. Model units are written as is. The OBJ header says "units: model units, no physical unit". For GLB the file's own convention is meters, so the GLB help text says in one sentence: "Read as meters: a model 1 unit tall is 1 m tall." The `extras` text says the same.

**Button.** Spec 3's `ExportBar` gets "Export GLB" next to "Export OBJ", driven by the same `planExport` result (enabled and disabled in exactly the same cases, and "Export older result" applies to both). No new stale logic.

## 8. User interface (R7, R11)

Wireframe (additions only; Spec 2 and 3 controls stay):

```
[Resolution 64|96|128] [Rounded shapes] [Two-view mode]   Smoothing: [Off] [Light] [Medium] [Strong]
[ viewer ................................ ]    Facts:
                                               Views used: front, side, top
                                               Shape: Strict hull        (or Assumed round section)
                                               Surface: smoothed, Medium, largest move 0.7 voxel
```

- `ShapeOptions.tsx`: four buttons in a `role="radiogroup"` (arrow keys move, Space or Enter selects, visible focus ring), each at least 44 px high with text at least 17 px (steering rule: big by default). The group's name and tooltips use "Name: short plain action." wording from `strings.ts` (Spec 3): the group `Smoothing: soften stair steps.`; each button `Medium: smooth with 5 passes.` (level name and pass count from `SMOOTH_LEVELS`). The help line under the control: "Moves the surface under 1 voxel. Smoothing only softens the steps and rounds sharp edges a little. It cannot add hidden detail." Text is a constant, never built from user input.
- The control writes `setSmoothing`. The result area shows "Out of date" when the level differs from the displayed result's (Spec 3).
- The surface line comes from `surfaceLine(summary)` (pure, in `facts.ts`) and states the displayed result, not the control.
- Compare page (Stretch, task 6): the existing side-by-side layout gets a second row mode "Voxel faces | Smoothed" with the same camera and two labels. It uses the main-thread `runViews` path as the Compare page does today and calls `smoothMesh` directly, so it is limited to built-in examples at the 64 grid (about 100,000 triangles at most, a few milliseconds of smoothing); other grids show the unsmoothed mesh only with a note.
- Test hooks added in task 4b: the viewer root's `data-shading` (from task 2) and the page's `data-smoothing` (the displayed result's level, 0 to 3).
- Every state of R11.1 is a visible text and icon state. Empty result: the control stays usable and a note says "Nothing to smooth".
- No wall of text, no pasted user requests, shapes drawn with SVG and CSS only (steering).

## 9. Error handling

| Operation | Failure | Recoverable? | What the caller receives | Logged |
|---|---|---|---|---|
| `smoothMesh` options | `passes` not an integer 0 to 20; `lambda` not in (0, 1]; `mu` not negative or `abs(mu) <= lambda`; a `maxShift` entry not positive and finite | Yes (caller bug) | `ReconstructionError` code `invalid-smoothing`, `field` names the option, message states the value | not logged in the core; the worker maps it to `internal` and `console.error` |
| `smoothMesh` mesh | `positions.length !== 3 * vertexCount`, `indices.length !== 3 * triangleCount`, or an index at or above `vertexCount` | Fatal for the job | `ReconstructionError` code `invalid-mesh`, field and both numbers | worker: `console.error` |
| Worker, `RangeError` while allocating the smoothing buffers | out of memory | Recoverable | Spec 3's out-of-memory error with the same wording | worker: `console.error` |
| `parseBuildRequest` | `smoothing` not an integer 0 to 3 | Recoverable | `invalid-request` naming `smoothing` | `console.error` (Spec 3 rule) |
| `computeVertexNormals` | inconsistent arrays | Fatal | `ReconstructionError` `invalid-mesh` | page: `console.error`; the viewer falls back to flat shading and shows the failed state |
| `glbParts` | empty mesh | Recoverable (button disabled) | `GlbError('empty-mesh')`, never reached from the UI | no |
| `glbParts` | big-endian platform | Fatal for GLB | `GlbError('big-endian')`, the page shows "GLB export is not supported on this device." | `console.error` |
| `glbParts` | non-finite coordinate | Fatal | `GlbError('non-finite')` naming the vertex index | `console.error` |
| GLB `Blob` creation or download | browser failure | Recoverable | the export bar's file message (Spec 3) | `console.error` |

New error codes (`invalid-smoothing`, `invalid-mesh`) and Spec 3's closed `ERROR_CODES` list: **chosen rule.** If `src/workers/protocol.ts` exists when task 1 runs, task 1 adds the two codes to `ERROR_CODES` itself, so Spec 3's every-thrown-code-is-listed test stays green. If it does not exist, task 1 throws the two codes anyway (no such test exists yet), and task 3 adds them to `ERROR_CODES` when it reads the real file; whichever of the two merges second adds them. Both paths are recorded in task 1's notes. No budget error exists (section 4, step 2).

## 10. Validation of external inputs

| Input | Required | Type and limits | On failure |
|---|---|---|---|
| `BuildRequest.smoothing` | optional (default 0) | integer 0 to `SMOOTH_LEVELS.length - 1` (3 by default) | `invalid-request`, field `smoothing` |
| `SlotsState.smoothing` | required in state | one of `0 \| 1 \| 2 \| 3`, set only through `setSmoothing` | the reducer ignores a value outside the set and keeps the last valid one |
| Smoothing level from the control | n/a | one of four buttons | no free text |
| `SmoothOptions` | all required | see section 9 | `invalid-smoothing` |
| Mesh arrays | required | lengths consistent, indices in range | `invalid-mesh` |
| `ObjMeta.smooth`, `source` | optional | boolean; text sanitised by `sanitizeComment` | text is cleaned, never rejected |
| GLB `meta` | optional | same as OBJ | same |

No file, URL or user-typed text reaches the new code. The only user-controlled new input is a one-of-four level.

## 11. Invariants and who enforces them

| Invariant | Owner | Why there |
|---|---|---|
| Smoothing never changes indices, vertex count or triangle count | `smoothMesh` (pure core), tested by property | One place; callers cannot break it |
| Every vertex within the shift limit per axis (so within `MAX_MOVE_VOXELS` overall) | `smoothMesh` final clamp | The clamp is the guarantee; the options validation guarantees the limit is positive and finite |
| Level 0 is byte-identical to Spec 1 | `smoothMesh` identity return and `surfaceOf` (does not call it at 0) | Two guards; a hash test pins both |
| The displayed mesh is the exported mesh | Spec 3's `planExport` (same object) | Unchanged; GLB uses the same plan |
| The label describes the displayed result | `surfaceLine(summary)` in `facts.ts` | Derived from the summary, never from control state |
| The strict hull stays separate from assumptions | `hull.ts` (no import of `section.ts`, `smooth.ts`) | Existing Spec 1 rule; a source-text test extends to `smooth.ts` |
| Smoothing change makes the result stale | the reducer in `slots.ts` (revision) | Spec 2 owns the counter |
| Smoothing memory is bounded | the Spec 1 triangle cap in `buildMesh` (`limits.ts`) | The mesh `smoothMesh` receives is already within the cap; smoothing allocates only in proportion to it |

## 12. Edge cases

- **Empty mesh or level 0:** returns the input object. The summary says level 0 / passes 0 for level 0, and for an empty result with level above 0 it says the chosen level and "nothing to smooth".
- **Shape touching the volume boundary:** the cut faces are flat, interior vertices do not move, rim vertices round slightly (clamped). The smoothed shape can look shorter by up to 0.4 voxel at a flat cut. This is within the stated shift limit and is recorded in the task notes.
- **One-voxel-thin features:** a wall of one voxel cannot fold (clamp). Very small blobs (one to a few voxels) shrink toward their centre by at most the clamp and keep positive volume.
- **Edge-touch and corner-touch solids** (Spec 1 split vertices): positions can separate by up to 0.8 voxel; topology unchanged. A test records the gap on a generated pair of diagonal cubes.
- **Self-touch edge with four triangles:** neighbour list handles it (dedupe), `edgeReport` equal before and after.
- **Sharp boxy shapes (crate, chair):** edges and corners round by up to 0.4 voxel; faces stay flat. The control's help text says it rounds sharp edges.
- **Checkerboard worst case:** many tiny solids, V large. The triangle cap bounds it; task 5 measures time at Strong (R10.2).
- **Depth ratio far from 1:** z shift scales with the ratio (section 6). Not an error.
- **Rounded shapes on:** smoothing acts on the rounded occupancy's mesh; the mesh label shows both; occupancy hash unchanged by smoothing.
- **Stale control:** changing the level never changes the shown mesh; "Out of date" appears.
- **Float32:** coordinates are stored as float32 (as in Spec 1), rounded once at the end; the clamp is checked with `2 × ulp32(|coordinate|) + 1e-9` (section 4).
- **Two-view mode:** smoothing works on the two-view result too; the two-view warning stays shown.

## 13. Testability

**Unit and property (Vitest, fast-check, Node, no DOM):** `smooth.ts` (all of R4 over generated occupancy: blobs, boxes, thin sheets, checkerboards, random under the cap; option validation matrix), `normals.ts` (R5), `obj.ts` (R8: level 0 equals Spec 1 text, header lines), `glb.ts` with an independent `parseGlb` in the test folder (R9), `parseBuildRequest` and `runBuildJob` with smoothing (R6), the reducer action and `surfaceLine` (R6.3, R7.2), source-text tests (R1). The generators come from a new shared file, `src/reconstruction/occupancyArb.ts` (task 1; Spec 1's `occArb` is private to `mesh.test.ts` and `limits.test.ts`, and `fixtures.ts` has masks only), with blobs, boxes, thin sheets and checkerboards; tests also use `edgeReport`, `signedVolume`, `minTriangleArea`, `meshBounds` from `meshCheck.ts`.

**Integration:** `runBuildJob` over the example set at each level equals `smoothMesh(buildMesh(...))` called directly; the level-0 meshes hash equal to hashes computed in the test directly from `buildMesh`; when `docs/kiro-workflows/image-input/task-6a/example-hashes.json` exists the test also compares against it, and until then reports that comparison as "blocked" (the file does not exist yet).

**Browser (Playwright, production build):** one run (R11.4) and the stretch GLB download run. The viewer's smooth shading is checked by a screenshot comparison with a tolerance as evidence, not as the pass criterion; the pass criteria are data attributes (`data-shading`, `data-smoothing`, `data-triangles`, `data-vertices`; the first two are added by tasks 2 and 4b) and the parsed file.

**Development checks (not part of the app):** the smoothed OBJ and the GLB are opened in Blender through the Blender MCP; dimensions equal the bounds; screenshots saved in the task records.

## 14. Risks

- **Spec 3 timing.** Tasks 3 and 4 touch Spec 3 and Spec 2 files that are not merged yet. Mitigation: tasks 1, 2 and 6 are new files and small edits, and run in a worktree on their own; tasks 3 and 4 wait for named Spec 3 tasks.
- **Smoothing quality.** Taubin on a voxel mesh softens steps but leaves a little faceting; a head will look better, a crate slightly rounded at edges. Mitigation: the clamp bounds the harm, the control is off by default, and the Compare page shows both.
- **The volume numbers may fail on thin parts.** Mitigation: the fixed fallback of R4.10 (shift limit 0.3), decided in task 1.
- **Degenerate triangles** after clamping (R4 test (j)). Same fallback.
- **Levels that look alike** (section 4 level gate). Mitigation: the rule of R4.13, applied in task 1.
- **Normals cost** (section 5). Mitigation: depth change uses analytic scaling; task 2 decides worker or page by a 50 ms criterion.
- **Time.** The whole spec is about 0.85 day of Must work and has the least slack. Stretch tasks do not start unless Must is done and reviewed.
- **GLB validity** (stretch): independent parser and a Blender import check.

## 15. Candidates (cost notes only, not for build)

Algorithms are not designed here. If Ramsi chooses one, a follow-up pass writes requirements, design and tasks for it.

**C1 Revolve from one profile.** One drawn outline becomes circular slices (rings where a row has a gap) around a vertical axis, in a new pure file `src/reconstruction/revolve.ts`. The expensive part is a one-view input mode in Spec 2's slot model. About 0.4 to 0.5 day. The result would carry its own label ("assumed round (revolved)").

**C2 Hollow with a wall thickness.** A pure function carves the inside of the solid occupancy into a shell, with an optional opening on the +Y side, in a new file `src/reconstruction/hollow.ts`. How thickness is measured (straight-line distance or step count, and what "thickness in voxels" then means) is a follow-up decision. About 0.5 day. The result would be labelled "assumed wall thickness" and be a subset of the strict hull.

## 16. Requirement coverage

| Requirement | Design section |
|---|---|
| R1 No AI, no network, no new dependency | 3, 13 |
| R2 Rounded shapes switch (existing) | 2, 6, 12 |
| R3 Optional, off by default, separate | 4, 6, 8, 11 |
| R4 Smoothing filter | 4, 9, 11, 12, 13 |
| R5 Normals and shading | 5 |
| R6 Build path | 6, 9, 10 |
| R7 Control and labels | 8, 10 |
| R8 OBJ export | 7 |
| R9 GLB export (stretch) | 7 |
| R10 Bounded time and memory | 4 |
| R11 Interface, states, keyboard | 8, 12, 13 |
| Candidates C1, C2 | 15 |

## 17. Open questions for the user

Each lives in one constant or one string. The proposed value is what the draft uses. Question 2 (switch design) is closed: Ramsi confirmed the switch is recorded as existing.

1. **Candidates (ask now).** **Open question:** build revolve (C1), hollow (C2) or neither? Either costs 0.4 to 0.5 day and drops GLB, the Compare page and the measurements; both together do not fit before 4 Dec. Neither is built unless she answers before task 4a starts.
2. ~~Switch design~~ Closed.
3. **Levels.** Proposed: Off, Light (2 passes), Medium (5), Strong (10), subject to the task 1 level gate (R4.13). **Open question:** are four buttons right, or a slider with a number of passes?
4. **Default.** Proposed: smoothing Off by default (keeps the strict hull and the recorded hashes). **Open question:** or On at Light for user drawings, Off for the examples?
5. **Shift limit.** Proposed 0.4 voxel per axis (largest move 0.7), fallback 0.3 by rule R4.10. **Open question:** accept, or allow up to 0.5 (thin walls could then touch)?
6. **Sharp edges.** Smoothing rounds a crate's corners by up to the shift limit. **Open question:** accept this with the help text (proposed), or add edge protection (keep vertices where the neighbour normals differ by more than a set angle; about 0.2 day extra, adds a threshold to explain)?
7. **Export names.** Proposed: the file name does not change for a smoothed mesh; the header says it is smoothed. **Open question:** or add `-smooth` to the name (needs a change to Spec 3's name pattern and test)?
8. **GLB.** Stretch, after Must. **Open question:** is GLB worth the time compared with the Compare page row (task 6) or one of the candidates?
9. **Time cut order.** One order, kept in `tasks.md` (Schedule). **Open question:** confirm it, or say what must never be cut.
