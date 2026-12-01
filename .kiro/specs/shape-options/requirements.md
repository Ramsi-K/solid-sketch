# Requirements: Shape options and smoothing (Spec 4)

## Introduction

Give the artist a few clearly labelled ways to shape the result beyond the strict visual hull, and make the terraced voxel surface look and export like a usable base mesh. This spec does four things:

1. **Records the existing Rounded shapes switch** (built in Spec 1, carried by Spec 2's state and Spec 3's build). No change to how it works. It is listed here so the shape options are described in one place and so the new options are tested together with it.
2. **Smoothing** of the terraced surface: an optional, off-by-default surface filter that softens the stair steps without changing the voxel occupancy and without moving any vertex more than a fraction of one voxel.
3. **GLB export** (stretch): the same mesh as a binary glTF file, written by our own code.
4. **Candidates for later shape options** (revolve from one profile, hollow with a wall thickness). These are **not requirements**. They are described with a requirements sketch, cost and risk so Ramsi can choose. Each is an `Open question:`. Nothing about them is scheduled.

**Where this sits.** Spec 1 (`reconstruction-core`, done) provides `reconstructHull`, `reconstructSection`, `buildMesh`, `objParts`. Spec 2 (`image-input`) supplies the slots and the switch state. Spec 3 (`app`) runs the build in a Web Worker, owns depth, export and the stale rule. Spec 5 (`submission`) is the README, Devpost and hosting. This spec adds a pure surface filter after `buildMesh`, plus the controls and labels for it. It does not change Spec 1 files except as listed in `design.md` section 3.

**Target (from `product.md`).** A useful, editable base form. The mesh goes to Blender, where the artist refines it. Smoothing helps the artist who does not want to look at stair steps. It does not recover shape: it cannot recover eye sockets, nostrils, mouths or any hidden concavity, and nothing here promises that.

## Glossary

- **Strict hull:** the voxels whose projected centers are inside every independent view (Spec 1).
- **Rounded shapes switch:** the existing control that applies an artist-chosen superellipse cross-section (exponent fixed at 2 in the interface) on top of the strict hull. Off by default. Labelled with `ASSUMED_ROUND_LABEL` ("Assumed round section").
- **Terraced surface:** the mesh `buildMesh` makes from voxels. Every face is axis-aligned, so slanted and curved surfaces show stair steps.
- **Smoothing:** a filter on the mesh vertices only. It moves vertices. It never adds, removes or reconnects triangles and never changes the occupancy.
- **Pass:** one smoothing round made of a shrinking step followed by an inflating step (the Taubin method), so one pass changes the volume very little.
- **Level:** the user-facing smoothing strength: Off, Light, Medium, Strong. Each level is a fixed number of passes (design section 4).
- **Shift limit:** the largest distance a vertex may move from where `buildMesh` put it, per axis, as a fraction of one voxel edge. Proposed 0.4.
- **Largest move:** the bound on the straight-line distance a vertex may move, in voxels: shift limit × √3, rounded up to 0.7 (constant `MAX_MOVE_VOXELS`). It is the only movement figure shown to the user. It describes the mesh before depth scaling.
- **Smoothed mesh:** the mesh after smoothing. It is the mesh shown and exported when a smoothing level is on.
- **Closed mesh / manifold:** as defined in Spec 1 (`edgeReport` in `src/reconstruction/meshCheck.ts`).
- **GLB:** the binary form of glTF 2.0, one file.
- **Candidate:** a possible later shape option that Ramsi has not chosen. Not a requirement.

## Priority

Deadline: 4 Dec 2026, 2 PM PST. Specs 2 and 3 run first and leave Spec 4 and Spec 5 very little time (see `tasks.md` Schedule). Only **Must** items are planned to ship.

| Tier          | Requirements                                                                                |
| ------------- | ------------------------------------------------------------------------------------------- |
| Must          | R1; R2; R3; R4; R5; R6; R7.1 to R7.4 and R7.6; R8 (OBJ part); R10.1; R11.1, R11.2 and R11.4 |
| Should        | R10.2 (time measurement and the 3 s limit)                                                  |
| Stretch       | R7.5 and R11.3 (Compare page); R9 (GLB)                                                     |
| Not scheduled | Candidates C1 (revolve) and C2 (hollow): Ramsi chooses                                      |

The one cut order lives in `tasks.md` (Schedule). Choosing C1 or C2 drops GLB, the Compare page and the measurements (see Candidates).

## Assumptions

These are my reading of an ambiguous brief. Values marked "(proposed)" are open questions in `design.md` section 17 and live in one named constant each.

- Smoothing is a **surface filter, not a shape assumption.** It moves each vertex by at most 0.4 voxel per axis (proposed), which is at most 0.4 × √3 ≈ 0.69 voxel in any direction. The shown figure is one number, "largest move" (R7.2), fixed at 0.7 voxel, so it stays within the voxel surface's own resolution. It is still labelled ("Smoothed surface") and kept separate from the strict hull and from the Rounded shapes switch, because the exported mesh is no longer exactly the hull's surface.
- Smoothing is **off by default.** Strict hull output with smoothing off stays byte-identical to Spec 1 and to the hashes Spec 2 recorded.
- Smoothing is computed in the build worker at the default depth. Depth scaling (Spec 3) is applied afterwards to the smoothed mesh, as it is to any mesh.
- Smoothing rounds convex corners of boxy shapes (a crate's edges) as well as stair steps. The strength levels and the label tell the user so. Protecting sharp edges is an open question, not a requirement.
- "Round object" and "vessel" ideas (candidates) depend on assumptions the drawings cannot show. If chosen, each is an explicit, labelled assumption, kept separate from the strict hull (`product.md`).

## Requirements

### R1. No AI, no development tools, nothing leaves the device

**User story:** As a judge and an artist, I want smoothing and export to be plain deterministic geometry that runs on my machine, so that results are explainable and private.

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the finished app, including smoothing, normals, the shape options, GLB writing, labels and the interface of this spec.
2. THE SYSTEM SHALL NOT make any network request while smoothing, previewing or exporting.
3. THE SYSTEM SHALL NOT depend at runtime on any development tool. Kiro, MCP servers and Blender are development aids only. A GLB file may be opened in Blender by hand during development to check it. The app has no connection to Blender.
4. THE SYSTEM SHALL add no runtime dependency. `npm run check:deps` stays green.

_Property-test idea:_ with `fetch`, `XMLHttpRequest`, `WebSocket` and `sendBeacon` replaced by stubs that throw, `smoothMesh`, `computeVertexNormals` and `glbParts` over many generated meshes never call a stub and return identical bytes to a run without stubs. A source-text test over the new files finds none of those names and no import outside `src/reconstruction/`. A test compares `package.json` dependency lists with the baseline.

### R2. The Rounded shapes switch (existing behavior)

**User story:** As an artist drawing a character or a round object, I want to turn on rounded cross-sections, and as an artist drawing a box or a chair, I want them off, so that the assumption matches what I drew.

This requirement records behavior that already exists (Spec 1 R10, Spec 2 `setRounded`, Spec 3 build request). Ramsi confirmed that the switch is recorded as existing. This spec adds tests for the combination with smoothing and changes nothing else about the switch. The interface offers no exponent control: the exponent is 2. The `exponent` field and `setExponent` action stay in Spec 2's state and Spec 3's request, unused by the interface.

1. THE SYSTEM SHALL keep the strict hull as the default and as a separate code path (`hull.ts`) from the section assumption (`section.ts`).
2. THE SYSTEM SHALL provide a "Rounded shapes" switch, off by default. WHEN it is on, THE SYSTEM SHALL use a superellipse cross-section with exponent 2 (an ellipse, the default of `section.ts`) at each height inside each front and side extent.
3. THE SYSTEM SHALL label a result built with the switch on with `ASSUMED_ROUND_LABEL` (displayed as "Assumed round section"; the same string everywhere) wherever the result is described, and SHALL NOT present it as recovered shape. The switch's tooltip SHALL say that it can help characters and round objects and will cut away parts of boxy objects.
4. THE SYSTEM SHALL ensure the assumed-section occupancy is a subset of the strict hull occupancy for the same inputs.
5. WHEN both the Rounded shapes switch and smoothing are on, THE SYSTEM SHALL show both labels (`ASSUMED_ROUND_LABEL` and "Smoothed surface") and SHALL build the rounded occupancy first and smooth its surface second. Smoothing SHALL NOT change which voxels are occupied.

_Note (decision record, not a requirement):_ Checkpoint C (2026-11-27) kept rounding as an off-by-default switch; with three views, exponent 2 took the head from 15% to 3.7% extra volume and the torso from 16.8% to 5.7%, and cut away about a fifth of the crate and the chair (`docs/kiro-workflows/reconstruction-core/checkpoint-c/`).

_Property-test ideas:_ over generated view sets, the switch off gives exactly the strict hull occupancy; the section occupancy is a subset of the hull; smoothing level 0 or any level on a rounded build leaves the occupancy hash unchanged; the label is `ASSUMED_ROUND_LABEL` if and only if the summary says `rounded`, for any combination of switch and smoothing.

### R3. Smoothing is optional, off by default, and separate from the strict hull

**User story:** As an artist, I want the exact hull by default and smoothing only when I ask, so that I know what I am exporting.

1. THE SYSTEM SHALL provide a smoothing level with the values Off, Light, Medium and Strong, and SHALL start at Off.
2. WHEN the level is Off, THE SYSTEM SHALL return the mesh that `buildMesh` produced, byte for byte, with no extra allocation of mesh buffers, and the example meshes SHALL hash equal to hashes computed in the test directly from `buildMesh` (and, when `docs/kiro-workflows/image-input/task-6a/example-hashes.json` exists, equal to those too; until it exists that comparison is "blocked" and recorded, not skipped silently).
3. THE SYSTEM SHALL keep the unsmoothed mesh and the occupancy unchanged by smoothing: the smoothing function receives a mesh, returns a mesh, and never mutates its input.
4. WHEN the level is not Off, THE SYSTEM SHALL label the displayed result "Smoothed surface", state the level and the largest move in voxels (R7.2), and SHALL NOT describe the smoothed result as the strict hull or as a recovered shape.
5. THE SYSTEM SHALL NOT claim that smoothing recovers detail. The control's help text SHALL say that smoothing only softens stair steps, rounds sharp edges slightly, and cannot add hidden features.

_Property-test ideas:_ for generated occupancy and level 0, `smoothMesh` returns the same mesh object (identity) and the OBJ text equals the unsmoothed OBJ text; for any level, the occupancy array passed in is not modified (hash before equals hash after); the label text is derived from the summary's level and never from the request text.

### R4. The smoothing filter

**User story:** As an artist, I want the stair steps softened without the shape shrinking, tearing or drifting, so that the result still matches my drawings.

1. THE SYSTEM SHALL implement smoothing as a pure function `smoothMesh(mesh, options)` in `src/reconstruction/` that moves vertex positions and returns a new mesh with the **same index array contents, vertex count and triangle count**.
2. THE SYSTEM SHALL use the Taubin method: each pass applies a shrinking step with weight λ and an inflating step with weight μ, both over the uniform average of each vertex's axis-aligned edge neighbours (the neighbours joined by an edge whose original end positions differ on exactly one axis; the quad diagonals that `buildMesh` adds are excluded, because they bias the average along one direction), so that a repeated pass does not steadily shrink the volume (proposed λ = 0.5, μ = −0.53).
3. THE SYSTEM SHALL clamp the final position of every vertex to within the shift limit of its original position on each axis separately (proposed 0.4 voxel edge, per axis).
4. THE SYSTEM SHALL preserve closedness and manifoldness: `edgeReport` of the smoothed mesh SHALL equal that of the input mesh, because connectivity is unchanged.
5. THE SYSTEM SHALL keep every smoothed coordinate finite.
6. THE SYSTEM SHALL keep the volume change small: |ΔV| / V SHALL be at most 3% at the Medium level on each of the eight built-in examples, and at most 5% at each level on generated blobs of at least 6 × 6 × 6 voxels. These numbers are fixed. IF a measured case exceeds them, THEN the fallback is the named rule in R4.10 (lower the shift limit to 0.3), not a change to the numbers.
7. THE SYSTEM SHALL leave flat regions flat: a vertex whose neighbours within 2 × passes graph hops (counted over the axis-aligned edges of R4.2) all lie in one plane with it SHALL not move (beyond the float tolerance of R4.12).
8. THE SYSTEM SHALL give identical bytes for identical input and options, independent of the order of earlier runs.
9. THE SYSTEM SHALL return an empty input mesh unchanged and SHALL NOT crash on it.
10. THE SYSTEM SHALL keep thin features from folding through themselves: because the shift limit is below half a voxel per axis, the two faces of a one-voxel-thin wall cannot cross each other. The signed volume of a smoothed solid SHALL stay positive and the minimum triangle area SHALL stay above zero on all generated cases. IF a generated case violates either, THEN `SHIFT_LIMIT_VOXELS` SHALL be 0.3 (and `MAX_MOVE_VOXELS` 0.6), fixed in task 1 before the tooltip and label strings are written; no other value is chosen later.
11. IF the options are invalid (passes not an integer from 0 to 20, λ outside 0 to 1, μ not negative or not larger in size than λ, a shift limit that is not positive and finite), THEN THE SYSTEM SHALL throw an error naming the field. IF the mesh arrays are inconsistent (positions length not 3 × vertexCount, indices length not 3 × triangleCount, an index out of range), THEN THE SYSTEM SHALL throw an error naming the field and both numbers.
12. THE SYSTEM SHALL hold all position arithmetic in double precision and round to float32 once, when the result is stored. Tolerances in checks of position are `2 × ulp32(|coordinate|) + 1e-9`, not a fixed number of voxels.
13. THE SYSTEM SHALL offer only levels that differ visibly. Task 1 records, on the head and the crate at each level, the fraction of vertices at the clamp and the step height before and after. IF Medium and Strong differ by less than 10 percentage points in clamped-vertex fraction on the head, THEN the level set SHALL be Off, Light, Strong (2 and 10 passes); IF Light and Strong also differ by less than 10 points, THEN the level set SHALL be Off and On (5 passes). The level set is fixed in task 1, before the interface exists. The level count is `SMOOTH_LEVELS.length`; "0 to 3" in this spec is the default four-level case.

_Property-test ideas:_ over generated occupancy grids (random blobs, random boxes, checkerboards under the cap, one-voxel-thin sheets) and levels: (a) indices byte-identical to the input; (b) `edgeReport` equal before and after; (c) every coordinate finite; (d) every per-axis displacement at most the shift limit times that axis's voxel edge (plus the R4.12 tolerance); (e) running twice gives identical bytes; (f) |ΔV|/V within the R4.6 percentages; (g) a solid box: vertices more than 2 × passes graph hops from every box edge vertex are unmoved; (h) a mirror-symmetric occupancy gives a mirror-symmetric smoothed mesh within the R4.12 tolerance (task 1 first checks that `buildMesh` makes only unit quads; if it does not, (h) is replaced by a symmetry test over axis-aligned symmetric boxes and the reason is recorded); (i) the signed volume stays positive; (j) minimum triangle area stays above zero on generated cases (fallback in R4.10); (k) each invalid-option class from R4.11 throws and names its field.

### R5. Normals and shading for the smoothed mesh

**User story:** As an artist, I want the smoothed mesh to look smooth in the viewer, and I want the strict mesh to keep showing its voxel faces, so that I can read both.

1. THE SYSTEM SHALL provide a pure function `computeVertexNormals(mesh)` returning area-weighted unit vertex normals as a `Float32Array` of length 3 × vertexCount.
2. WHEN the displayed result is smoothed, THE SYSTEM SHALL draw it with smooth shading using those normals. WHEN it is not, THE SYSTEM SHALL keep the existing flat shading unchanged.
3. THE SYSTEM SHALL keep the viewer read-only with respect to the mesh: it never changes positions or indices (Spec 1 R12).
4. THE SYSTEM SHALL return a zero vector, not NaN, for a vertex whose incident triangles have zero total area.

_Property-test ideas:_ every normal has length 1 within 1e-5 or is exactly zero; for a closed convex box mesh scaled up, normals at face-interior vertices equal the face normal; for random meshes no value is NaN; normals of a mirrored mesh are the mirrored normals; computing twice gives identical bytes.

### R6. Smoothing in the build path

**User story:** As an artist, I want smoothing to run with the build, off the page's main thread, and to follow the same rules as every other input, so that the page stays responsive and a result is never stale without saying so.

1. THE SYSTEM SHALL carry the smoothing level in the build request and run `smoothMesh` inside the worker as part of stage 3 ("Building the surface") of Spec 3, directly after `buildMesh`, and SHALL NOT run it on the main app page's main thread. (The Compare page is separate: R7.5.)
2. THE SYSTEM SHALL report the level, the pass count and the shift limit in the build summary, and SHALL derive the "Smoothed surface" label from the summary only.
3. WHEN the user changes the smoothing level, THE SYSTEM SHALL increment the input `revision` (Spec 2 R11.2) so that the displayed result becomes "Out of date" and export follows Spec 3's stale rule.
4. THE SYSTEM SHALL keep Spec 3's cancel, supersede and ignore-stale rules unchanged: a cancelled or superseded smoothing job produces nothing.
5. THE SYSTEM SHALL keep the triangle count and vertex count of the result equal to the unsmoothed mesh's counts, so the Spec 1 triangle cap is the only size cap.
6. IF the worker request carries a smoothing level that is not an integer from 0 to 3, THEN THE SYSTEM SHALL fail the job with an `invalid-request` error naming `smoothing`.
7. WHEN the build runs out of memory while smoothing (a `RangeError`), THE SYSTEM SHALL end the job with Spec 3's out-of-memory error and keep the previous result (Spec 3 R6). Smoothing memory is otherwise bounded by the Spec 1 triangle cap (R10.1).

_Property-test ideas:_ over generated requests (random masks, frames, grids, rounded on or off, levels 0 to 3), `runBuildJob` returns a mesh whose bytes equal `smoothMesh(buildMesh(...))` called directly, and for level 0 equal `buildMesh(...)`; counts equal the unsmoothed counts; for any level outside the offered set (negative, fractional, NaN, 4, a string) the job ends in `invalid-request` naming `smoothing`; for random action sequences on the slot state, `setSmoothing` with a different value changes `revision` and with the same value does not.

### R7. The smoothing control and labels

**User story:** As an artist, I want one obvious control with a visible state, so that I can see and understand what smoothing did.

1. THE SYSTEM SHALL show a smoothing control with four choices (Off, Light, Medium, Strong) next to the Rounded shapes switch, operable by keyboard, with text of at least 17 px and a group tooltip "Smoothing: soften stair steps." Each button's tooltip is "<Level>: smooth with <n> passes." (for example "Medium: smooth with 5 passes."). The help line says "Moves the surface under 1 voxel."
2. THE SYSTEM SHALL show, under the viewer, a line for the displayed result's surface: "Surface: voxel faces (not smoothed)" or "Surface: smoothed, <level>, largest move <x> voxel", where <x> is `BuildSummary.smoothing.maxMoveVoxels` (the fixed `MAX_MOVE_VOXELS`, 0.7), derived from the displayed result's summary, not from the control. The line describes the mesh before depth scaling, and the help line says so when the depth ratio is not 1.
3. WHEN the control differs from the displayed result (a different level was chosen after the last build), THE SYSTEM SHALL show the "Out of date" state of Spec 2 and Spec 3 and SHALL NOT change the displayed mesh until the next build.
4. WHILE a smoothing build runs, THE SYSTEM SHALL show the Spec 3 "Building" state with its stage text and SHALL show no half-smoothed mesh.
5. WHERE a Compare page exists (Spec 1), THE SYSTEM SHALL offer smoothed beside unsmoothed with the same camera, each labelled, for built-in examples at the 64 grid only (smoothing runs on that page's main thread, so the size is bounded). (Stretch.)
6. THE SYSTEM SHALL follow `.kiro/steering/design.md`: text at least 17 px, icons at least 34 px, tooltips "Name: short plain action.", every state visible, keyboard operable, and SHALL NOT copy user-typed text into labels.

_Property-test ideas:_ for random summaries (any level 0 to 3, rounded on or off, any warnings), `surfaceLine(summary)` contains the level name exactly when the level is above 0 and says "not smoothed" otherwise, never contains text from a generated hostile string placed elsewhere in the state; for random sequences of control changes and build results, the shown label is always the label of the displayed result's summary.

### R8. Export of the displayed mesh, smoothed or not

**User story:** As an artist, I want the file to contain the mesh I see, so that what I export is what I looked at.

1. THE SYSTEM SHALL export, in OBJ, the displayed mesh: the smoothed mesh when smoothing is on, the voxel mesh when it is off. It SHALL NOT export an older or different mesh than the one shown (Spec 3 R8, R9).
2. WHEN the displayed mesh is smoothed, THE SYSTEM SHALL write the OBJ header source line with the level and the largest move, for example "strict hull, front + side + top, smoothed Medium (largest move 0.7 voxel)", and the smooth-shading line `s 1`. WHEN it is not smoothed, THE SYSTEM SHALL write exactly the bytes Spec 1 wrote (`s off`).
3. WHEN the exported OBJ is parsed again, THE SYSTEM SHALL yield the same vertex count, triangle count and bounds as the displayed mesh within the file's six-decimal formatting (Spec 1 R9.4).
4. THE SYSTEM SHALL keep the exported file name rule of Spec 3 (proposed: no extra suffix for a smoothed mesh).

_Property-test ideas:_ for generated meshes and levels, `parseObj(objText(smooth))` has equal counts and bounds within 1e-6; with level 0 the OBJ text equals the Spec 1 text for the same mesh; the smoothed header contains the level name and `s 1`, the unsmoothed contains `s off` and no word "smoothed"; hostile text in the `source` is sanitized (existing `sanitizeComment`).

### R9. GLB export (Stretch)

**User story:** As an artist, I want a single binary file that Blender and game tools open, with the normals I saw, so that a smoothed mesh arrives looking smooth.

1. WHERE GLB export is built, THE SYSTEM SHALL write the displayed mesh as a glTF 2.0 binary file (one JSON chunk and one BIN chunk) using our own writer and no library, with positions and indices, with the axes of the convention (+X right, +Y up, +Z toward the viewer, which are glTF's axes), in model units interpreted as meters. The GLB help text SHALL say: "Read as meters: a model 1 unit tall is 1 m tall." The OBJ header says "units: model units, no physical unit".
2. WHEN the displayed mesh is smoothed, THE SYSTEM SHALL include a `NORMAL` attribute from `computeVertexNormals`. WHEN it is not, THE SYSTEM SHALL omit normals so viewers draw flat faces.
3. THE SYSTEM SHALL write valid accessors: `POSITION` with `min` and `max`, indices as unsigned 32-bit integers, buffer views with the correct targets and 4-byte alignment, chunk lengths padded to 4 bytes, and a total length field that equals the file size.
4. THE SYSTEM SHALL build the file as `Blob` parts without joining the large arrays into one buffer.
5. WHEN the displayed result is stale, THE SYSTEM SHALL apply Spec 3's rule to the GLB button unchanged.
6. IF the mesh is empty, THEN THE SYSTEM SHALL disable the GLB button, as the OBJ button is. IF the platform is big-endian, THEN THE SYSTEM SHALL refuse with a clear message, because typed arrays would write the wrong byte order.

_Note (task item, not a requirement):_ as a development check, import a GLB into Blender and record measured dimensions equal to the mesh bounds. The app has no connection to Blender.

_Property-test ideas:_ for random meshes, an independent test parser (`parseGlb` in the test folder, written without sharing code with the writer) reads back equal counts, bounds, index values and, for smoothed meshes, unit normals; the JSON `byteLength` values add up to the BIN chunk length; total length equals the file size and every chunk length is a multiple of 4; the same mesh gives identical bytes twice.

### R10. Bounded time and memory

**User story:** As a user on a 16 GB machine, I want smoothing to stay fast and inside a known size, so that the page and worker never crash.

1. THE SYSTEM SHALL bound smoothing memory by the Spec 1 triangle cap (1,200,000 triangles). Working memory is two double-precision position buffers, one copy of the original positions, and one neighbour list of at most 4 × triangleCount entries (axis-aligned edges only), which stays under 100 MB at the cap. The index array is shared, not copied. No separate smoothing budget or error exists.
2. THE SYSTEM SHALL finish Strong smoothing within 3 seconds at the triangle cap on the reference machine (this machine, 16 GB), measured in task 5 on a worst-case checkerboard at the cap.

_Property-test ideas:_ for random meshes, the number of calls that allocate typed arrays inside `smoothMesh` is a constant (no allocation per pass); the neighbour list length is at most 4 × triangleCount for generated meshes; run time of `smoothMesh` grows at most linearly with passes (time at 10 passes under 6 times the time at 2 passes, on one generated mesh, with generous slack).

_Note (task items, not requirements):_ task 1 records the measured peak heap at the cap. Task 5 records the head at the largest grid and the worst-case checkerboard at Strong. If the 3 s limit is missed, the Strong pass count is lowered and the numbers recorded.

### R11. Interface, states and keyboard

**User story:** As a judge testing alone, I want the new controls to be big, clear and operable by keyboard, so that I can find and use them without help.

1. THE SYSTEM SHALL show every state of smoothing visibly: Off, a level chosen but not built ("Out of date"), building, built, error (named cause), and empty result (smoothing does nothing and the page says nothing was built).
2. THE SYSTEM SHALL make every new control reachable and operable by keyboard with a visible focus ring, with text at least 17 px and icons at least 34 px.
3. THE SYSTEM SHALL show the effect, not only the setting: the viewer shows the smoothed surface, and, WHERE the Compare page exists (R7.5), it shows both. (Stretch.)
4. THE SYSTEM SHALL provide one Playwright run on the production build: load an example, choose a level, build, check the label and the surface line, export the OBJ, parse it, and check closedness and equal counts; and with the level Off, check the OBJ equals the unsmoothed file. The viewer exposes `data-shading` ("flat" or "smooth") and the page exposes `data-smoothing` (the displayed result's level) for the run.

_Property-test ideas:_ a table over three levels (Off, Medium, Strong, or the level set fixed by R4.13) and two examples (head, crate): the downloaded OBJ parses, is closed (or has no more non-manifold edges than the input mesh), counts equal the page's `data-triangles` and `data-vertices`, and the surface line matches the level. A source-text test finds no user-text interpolation in the new components.

### R12. Mask edges follow blended colours (task 9)

**User story:** As an artist with a small, low-resolution drawing, I want the silhouette edge to follow the blended edge colours, so that slanted lines do not show pixel stair steps in the mask or the result.

1. WHEN an imported image is smaller than the working size, THE SYSTEM SHALL enlarge it with smooth (bilinear or better) interpolation, before thresholding, so that its longest side is about 1024 px, and SHALL threshold the enlarged image to make the mask.
2. THE SYSTEM SHALL keep the existing 2048 px cap and respect every limit in `src/input/limits.ts`; an image already at or above the working size is not enlarged, and an enlargement never produces a side above the cap.
3. THE SYSTEM SHALL show the enlarged mask in the existing mask preview, so that the preview, the mask used for the build and the exported result come from the same pixels.
4. THE SYSTEM SHALL keep a mask with no true pixels rejected, and SHALL keep the same input producing the same mask (deterministic).
5. THE SYSTEM SHALL use no AI at runtime, no network calls and no new dependency for this step (R1).
6. THE SYSTEM SHALL offer an "Upscale" toggle, off by default, with the tooltip "Upscale: enlarge small images before masking so slanted edges are not stepped. Turn off for pixel art." WHEN Upscale is off, THE SYSTEM SHALL threshold the image at its original size with no interpolation, so pixel-art edges stay sharp. WHEN Upscale is on, R12.1 to R12.3 apply. (Added by Ramsi after task 9; built in task 9b.)
7. WHEN the user changes Upscale, THE SYSTEM SHALL rebuild the masks from the source images and increment the input revision, so the displayed result becomes "Out of date".
   _Property-test ideas (R12.6, R12.7):_ over generated images, Upscale off gives a mask identical to the pre-task-9 mask (same size, same pixels); Upscale on gives the R12.1 mask; toggling to a different value changes revision and setting the same value does not.
   _Property-test ideas:_ over generated grayscale images (random sizes from 8 to 3000 px, random diagonal and curved edges): the output longest side is at most 2048 and equals the input side when the input is at least 1024; the aspect ratio is kept within one pixel; the same input twice gives identical masks; a straight diagonal edge has fewer direction changes (stair steps) in the enlarged mask than in the nearest-neighbour mask; a solid or empty image keeps its in/out result; a source-text test finds no network names and no new entry in `package.json` dependencies.

### R13. Distance-based smooth surface (task 10)

**User story:** As an artist, I want a smooth surface option that follows the silhouettes' edges directly, so that the base mesh has no voxel stair steps.

1. THE SYSTEM SHALL offer a user-selectable surface type, "Voxel faces" (the existing surface, default) and "Smooth (distance)", next to the existing controls, and SHALL label the displayed result with the surface type used.
2. WHEN "Smooth (distance)" is built, THE SYSTEM SHALL compute for each view a signed distance to the silhouette edge (negative inside), combine the views by taking the maximum, and extract the surface at distance zero with vertices placed by linear interpolation along grid edges.
3. THE SYSTEM SHALL produce a closed, consistently oriented mesh (every edge shared by two triangles in opposite directions) with only finite coordinates.
4. WHEN the estimated triangle count exceeds the triangle cap, THE SYSTEM SHALL return a named error before allocating any mesh buffer.
5. THE SYSTEM SHALL run this build in the existing worker, keep the OBJ export format unchanged, and leave the voxel-face path (occupancy, mesher, hashes) byte-for-byte unchanged.
6. THE SYSTEM SHALL use no AI at runtime, no network calls and no new dependency (R1).
7. THE SYSTEM SHALL label this surface as an approximation from the silhouettes (the strict hull is not changed), and SHALL not claim it recovers hidden concavities.
   _Property-test ideas:_ over generated masks, frames and grids: every output coordinate is finite; every edge appears exactly twice with opposite directions (closed, oriented); signed volume is positive; the same input gives identical bytes; every vertex lies within one voxel of the strict hull's boundary; the strict hull path output equals the output from before this task (hash); an over-cap request fails with the named error and allocates nothing (the buffer-allocation spy is not called); the downloaded OBJ parses with `parseObj` and its counts equal the page's counts.

## Candidates for later shape options (not requirements, not scheduled)

These come from `docs/ideas.md`. Each is described so Ramsi can choose. None has an EARS requirement, a task or a place in the schedule until she chooses. If she chooses one, requirements, design and tasks are written for it in a follow-up pass, with property-test ideas for every requirement.

### C1. Revolve from one profile

- **Idea.** The user draws one outline (front or side) and marks the object round. Every horizontal slice becomes a circle (or a ring where the row has a gap) around a vertical axis with the profile's half-width as radius.
- **Requirements sketch.** A third input mode, "one-view round shape", with a warning; the axis is the vertical centre line of the profile frame (movable later); W = D; the result is labelled "assumed round (revolved)" and kept separate from the strict hull; rows with several runs become rings; the depth control is hidden or tied to width; the mode never mixes with three-view input.
- **Cost.** About 0.4 to 0.5 day: a new pure function `src/reconstruction/revolve.ts` (small), validation and one new input mode in Spec 2's slots (the larger part), UI, tests, one example (bottle).
- **Risk.** It overlaps the Rounded shapes switch: with the front width equal to the side depth, the switch already gives the same result (the bottle was within 1% of the true shape). It bends the product rule that front, side and top are normal input, so it needs a clear warning and its own label. Rows with handles and holes (mug) need a rule for where the axis is.
- **Open question:** build revolve (C1)? If yes, as its own input mode, or only as a shortcut button that copies the one drawing into front and side?

### C2. Hollow with a wall thickness

- **Idea.** Silhouettes cannot see inside a cup or a vase, so the strict hull is always solid. A wall-thickness setting carves the inside out of the solid, leaving a shell.
- **Requirements sketch.** A "Hollow" switch (off by default) and a thickness in voxels (1 to 8) or as a share of the height; keep a voxel only if it is within the thickness of the outside (the exact distance measure, for example straight-line or step count, is defined in the follow-up pass if chosen); a choice "closed cavity" (a sealed void inside) or "open at the top" (a vessel opening on the +Y side); labelled "assumed wall thickness", the occupancy is a subset of the strict hull; refuse a thickness larger than half the smallest extent with a named error.
- **Cost.** About 0.5 day: a new pure function `src/reconstruction/hollow.ts` (a distance transform over the grid and the top-opening rule), build request field, one control, tests, one example (mug). It roughly doubles the triangle count of a hollowed shape, so it meets the triangle cap sooner.
- **Risk.** The silhouettes do not say where the opening is; "open at the top" is an assumption. A wall thinner than one voxel cannot be shown at 64 grid. The mesher already handles an enclosed void (inner shell with inward faces), but this needs a test. An artist who wants a drawn inner profile needs a different, larger feature (a fourth drawing).
- **Open question:** build hollow (C2)? If yes, closed cavity only, open at the top only, or both?

**Open question (needed now, not at Checkpoint F):** which candidates, if any, go into the schedule: C1, C2, both, neither? Each costs 0.4 to 0.5 day and Spec 5 needs the last day, so neither can be built after Checkpoint F. Choosing either one drops GLB (R9), the Compare page (R7.5, R11.3) and the measurements (R10.2's task 5 record). Choosing both is not feasible by 4 Dec. If neither is chosen by the time task 4a starts, neither is built.

## Out of scope

- Any change to the strict hull, the section assumption's maths, the mesher or the limits (Spec 1).
- Edge-preserving smoothing, remeshing, decimation, subdivision, curvature-based or adaptive smoothing, and any change to the surface that adds or removes triangles. (A feature-angle option is an open question in `design.md`.)
- Smoothing the occupancy before meshing, or a different mesher (for example one that places vertices from a distance field).
- Vertex colors projected from the drawings, UVs, textures, materials, rigging, STL and other formats besides OBJ and GLB.
- Opening OBJ or GLB files in the app.
- Candidates C1 and C2 until Ramsi chooses them.
- README, Devpost, demo video, hosting checks (Spec 5), worker and depth (Spec 3), image import and alignment (Spec 2).
