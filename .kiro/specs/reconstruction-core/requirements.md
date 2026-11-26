# Requirements: Reconstruction core (Spec 1)

## Introduction

Prove the core of Solid Sketch: turn artist silhouettes into a closed 3D mesh, look at it on localhost, export it as OBJ, and confirm during development that the OBJ opens correctly in Blender.

**Target:** a useful, editable base form from ordinary artist reference sheets. The normal input is a **front view, one side view and a top view**. Front plus side alone is allowed only as an explicitly chosen two-view mode, with a warning. The opposite side view is optional. Silhouettes do not recover internal facial features such as eye sockets, nostrils or mouths, and this spec does not promise them.

**Revised at Checkpoint C (2026-11-27), approved by Ramsi.** The spec first made the top view optional. Tests on six shapes built in Blender showed that front plus side alone overestimates volume by 28 to 53% on non-boxy shapes and turns narrow parts (ear tips, arms, the nose) into strips as deep as the whole object, while adding the top view cuts that to between 1.6 and 17%. Evidence: `docs/kiro-workflows/reconstruction-core/checkpoint-c/`. The rounded-section experiment became an off-by-default switch for rounded shapes.

Inputs in this spec are procedural masks generated in code and silhouettes rendered by script from simple models built in Blender. Image import, the alignment UI, the worker and smoothing belong to later specs.

## Glossary

- **Mask:** a 2D boolean grid, true = inside the silhouette.
- **View:** a mask assigned to `front`, `side` or `top`.
- **Side view:** a left-side or right-side view. The character's left side is seen from +X, the right side from -X (see the convention).
- **Opposite side:** a second side mask from the other side. After mirroring it describes the same silhouette, so it is not an independent shape constraint.
- **Frame:** the pixel rectangle of a mask that maps to the view's physical extents. The default is the tight bounding box of the silhouette.
- **Volume:** an axis-aligned box centered on the origin, size W × H × D, split into nx × ny × nz voxels.
- **Occupancy:** the set of voxels retained by the reconstruction.
- **Strict hull:** the voxels whose projected centers are inside every independent view.
- **Section assumption:** an explicit artist-chosen cross-section shape (for example elliptical) applied on top of the strict hull. It is an assumption, not a recovered fact.
- **Rounded shapes switch:** the user-facing control that turns the section assumption on. Off by default.
- **Two-view mode:** reconstruction from front and side without a top view, chosen explicitly by the user.
- **Blender test shapes:** head, torso, bottle, mug, crate and chair, built from primitives by `tools/blender/make-shape-fixtures.py`, with front, side and top silhouettes and the true shape as data.
- **Convention:** the definition of axes, view mapping and sampling in `.kiro/steering/reconstruction.md`.
- **Closed mesh:** every edge is shared by exactly two triangles.

## Requirements

### R1. No AI and no development tools at runtime
**User story:** As a judge and an artist, I want the finished app to be plain deterministic geometry, so that results are explainable and repeatable.

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the finished app.
2. THE SYSTEM SHALL NOT make network requests during reconstruction, preview or export.
3. THE SYSTEM SHALL NOT depend at runtime on any development tool. Kiro, MCP servers and Blender are development aids only.

*Property-test idea:* with network access stubbed to throw, reconstruction and export over many generated inputs never call the network and give the same result.

### R2. One written convention
**User story:** As a developer, I want one written coordinate convention, so that preview and export cannot disagree.

1. THE SYSTEM SHALL implement the axes, view mapping, sampling rule and volume definition from `.kiro/steering/reconstruction.md` in one module used by reconstruction, preview and export.
2. WHEN the spike shows the convention is wrong, THE SYSTEM SHALL update the steering file and the module together before any other task continues.

*Property-test ideas:* (a) for any voxel center, projection to each view gives the independently expected 2D position; (b) the voxels that project to one pixel form a rectangle in the two in-view axes times the full ray along the depth axis (the pixel footprint).

### R3. Views and input validation
**User story:** As an artist, I want to supply front, side and top drawings, and still be able to try front and side alone, so that I get the best shape by default and know what I lose without the top view.

1. THE SYSTEM SHALL require a front view, one side view and a top view, and SHALL accept an optional opposite-side view.
2. WHERE the user explicitly chooses two-view mode, THE SYSTEM SHALL accept a front view and one side view without a top view.
3. THE SYSTEM SHALL accept the side view as either a left-side view (camera at +X) or a right-side view (camera at -X) and SHALL convert it to the canonical side orientation by the convention.
4. THE SYSTEM SHALL NOT count the left and right side views as independent constraints. WHEN an opposite-side view is supplied, THE SYSTEM SHALL mirror it, compare it with the main side view, and report the fraction of differing pixels as a consistency warning. The main side view alone SHALL determine occupancy.
5. IF the front view, the side view, or (outside two-view mode) the top view is missing, THEN THE SYSTEM SHALL reject the request with a clear error naming the missing view, and for a missing top view SHALL say that two-view mode is available.
6. IF a mask width or height is zero, negative, fractional, non-finite or not a number, THEN THE SYSTEM SHALL reject it with an error naming the field.
7. IF a mask array length does not equal width × height, THEN THE SYSTEM SHALL reject it with an error stating both numbers.
8. IF a mask has no true pixels, THEN THE SYSTEM SHALL reject it with an error naming the view.
9. IF a view name is not valid or a view is supplied more than once, THEN THE SYSTEM SHALL reject the input with an error naming the view.
10. THE SYSTEM SHALL provide procedural mask generators for a rectangle, an ellipse, a polygon and unions of those shapes, so that fixtures are exact and known.

*Property-test ideas:* for generated values from valid and invalid classes (zero, negative, fractional, NaN, Infinity, wrong length, empty mask, duplicate view, missing front, missing side, missing top with and without two-view mode) the system accepts exactly the valid class and the error names the offending field; a mask mirrored twice equals the original; generator masks have the analytically expected pixel counts.

### R4. Physical width, height and depth
**User story:** As an artist, I want predictable physical size and an adjustable depth, so that I can fit the form to my character.

1. THE SYSTEM SHALL take an overall height H (default 1 model unit, adjustable, positive and finite).
2. THE SYSTEM SHALL derive the width W from H and the aspect ratio of the front frame, and the default depth D from H and the aspect ratio of the side frame.
3. THE SYSTEM SHALL treat the front and side views as showing the same physical height H. THE SYSTEM SHALL NOT require their pixel heights or framing to match. The tight silhouette bounds are the starting default frames; alignment controls in a later spec let users reconcile differing framing.
4. THE SYSTEM SHALL accept an adjustable overall depth D (positive and finite). WHEN D changes, THE SYSTEM SHALL scale the side profile along the depth axis only. This stretches or compresses the profile horizontally and preserves the silhouette pattern, but not its original proportions. The voxel occupancy SHALL stay unchanged.
5. WHEN a top view is used, THE SYSTEM SHALL frame it to W × D and SHALL warn when the aspect ratio of its frame differs from W : D by more than a stated tolerance.

*Property-test ideas:* for any positive D the occupancy is identical to the occupancy at the default depth, every mesh z coordinate is scaled by D divided by the default depth, and x and y coordinates are unchanged; W / H always equals the front frame's aspect ratio.

### R5. Visual hull and reported ambiguity
**User story:** As an artist, I want the shape that my views agree on, and a clear warning when I left out the top view, so that I know why a two-view result is too big.

1. WHEN a valid set of views is supplied with a volume and resolution, THE SYSTEM SHALL retain a voxel if and only if its projected center lies inside the mask of every independent supplied view (front, side, and top when present).
2. THE SYSTEM SHALL treat a voxel whose projected center falls outside a view's mask image as outside that mask.
3. THE SYSTEM SHALL return the list of views used and a constraint level of `two-view` (front and side) or `three-view` (front, side and top).
4. WHEN the constraint level is `two-view`, THE SYSTEM SHALL return a warning, not an error, saying that without a top view each horizontal slice is the front width times the side depth, so the result is too big and narrow parts such as ears, arms or a nose become strips as deep as the whole object; and that adding a top view fixes most of it.
5. THE SYSTEM SHALL return identical occupancy for identical inputs, regardless of the order in which views are supplied.

*Property-test ideas:* (a) occupancy equals an independently written brute-force reference; (b) adding a top view never adds voxels; (c) permuting supplied views leaves occupancy unchanged; (d) two runs give identical results; (e) a `two-view` result always carries the two-view warning and never an error.

### R6. Fixtures with independently known answers
**User story:** As a developer, I want fixtures whose correct occupancy is known without the reconstruction code, so that swapped axes, mirroring and offsets show up in tests.

1. THE SYSTEM SHALL include a cube fixture whose reconstructed bounds equal the expected size within one voxel.
2. THE SYSTEM SHALL include an asymmetric stepped fixture whose expected occupancy is stated as formulas in the design, independent of the reconstruction code, and SHALL test it with front and side only, and with front, side and top.
3. THE SYSTEM SHALL include tests that apply specific named transformations to the stepped fixture, each chosen because it changes the expected occupancy: swapping front and side, mirroring the front horizontally, mirroring the side horizontally, flipping the top vertically. Each test SHALL assert the exact expected change.
4. THE SYSTEM SHALL demonstrate reconstruction from front, side and top on the Blender test shapes (R11), and from front and side only in two-view mode on the stepped fixture and the Blender head, reporting the views used and the two-view warning.
5. WHEN the intersection of the masks is empty, THE SYSTEM SHALL return an empty occupancy with an `empty intersection` status, not an error or crash.
6. WHEN a silhouette touches the edge of its frame, THE SYSTEM SHALL reconstruct without reading outside the array.

*Property-test ideas:* for random boxes the reconstructed bounds equal the box within one voxel; for random masks each named transformation changes the result exactly when the mask is not symmetric under that transformation.

### R7. Bounded resolution and memory
**User story:** As a user on a 16 GB machine, I want the app to refuse oversized requests politely, so that it never freezes or crashes.

1. THE SYSTEM SHALL define, in the design, a peak-memory budget measured on this machine, covering the occupancy array, extraction buffers, mesh vertex and index buffers, and the OBJ text during serialization.
2. THE SYSTEM SHALL enforce a maximum voxel count and a maximum output triangle count derived from that budget.
3. IF a requested resolution exceeds the voxel cap, THEN THE SYSTEM SHALL return an error stating the limit and the requested size, and SHALL NOT allocate the volume.
4. IF the occupancy would produce more triangles than the triangle cap, THEN THE SYSTEM SHALL stop before allocating mesh buffers and return an error stating the cap and the count.
5. IF a resolution value is not a positive integer, THEN THE SYSTEM SHALL reject it with an error naming the value. IF a volume dimension is not a positive finite number, THEN THE SYSTEM SHALL reject it likewise.
6. THE SYSTEM SHALL allow temporary buffers that the chosen extraction method needs, provided measured peak memory stays within the budget.

*Property-test ideas:* above the voxel cap the call errors before allocation; at or below the cap on a full-box fixture it succeeds; a checkerboard occupancy (worst case for triangles) under the voxel cap is rejected by the triangle cap.

### R8. Surface mesh
**User story:** As an artist, I want a closed surface mesh from the voxels, so that I can view and export a solid shape.

1. WHEN occupancy is non-empty, THE SYSTEM SHALL produce a triangle mesh with positions, indices and outward-facing winding.
2. THE SYSTEM SHALL produce only finite coordinates, in-range indices and no zero-area triangles.
3. THE SYSTEM SHALL produce a closed mesh for the cube, stepped and head fixtures and the Blender test shapes, including when a shape touches the volume boundary.
4. THE SYSTEM SHALL define in the design how difficult voxel configurations are handled (voxels touching only along an edge or at a corner, and one-voxel-thin features), and SHALL test each rule.
5. WHEN occupancy is empty, THE SYSTEM SHALL return an empty mesh with no vertices and no triangles, without crashing, and the preview and export SHALL show a clear empty-result message.
6. THE SYSTEM SHALL produce identical mesh data for identical occupancy.
7. THE SYSTEM SHALL choose the extraction method after a short recorded spike comparing at least two options. Face counts for specific shapes SHALL be asserted only after the method is chosen.

*Property-test ideas:* for random occupancy every index is valid and coordinates are finite; for a solid box bounds equal the box and every edge is shared by exactly two triangles; normals point away from occupied voxels; the same input gives byte-identical output; each difficult configuration from R8.4 produces the behavior the design specifies.

### R9. OBJ export
**User story:** As an artist, I want an OBJ file, so that I can open the shape in Blender.

1. WHEN the user exports, THE SYSTEM SHALL write the current mesh as an OBJ file using the convention's axes, with a header comment stating axes, units and scale.
2. THE SYSTEM SHALL write exactly the mesh shown in the preview.
3. WHEN the displayed result is stale because inputs changed, THE SYSTEM SHALL NOT export unless the user explicitly chooses the older result.
4. WHEN the exported OBJ is parsed again, THE SYSTEM SHALL yield the same vertex count, face count and bounds as the source mesh within float formatting tolerance.

*Property-test idea:* for random meshes, serialize then parse gives equal counts and bounds within tolerance.

### R10. Rounded shapes switch
**User story:** As an artist drawing a character or a round object, I want to turn on rounded cross-sections, and as an artist drawing a box or a chair, I want them off, so that the assumption matches what I drew.

1. THE SYSTEM SHALL keep the strict hull (R5) as the default and as a separate code path from any section assumption.
2. THE SYSTEM SHALL provide a "Rounded shapes" switch, off by default. WHEN it is on, at each height the cross-section inside each front and side extent SHALL be a superellipse with exponent 2 by default (2 = ellipse, large = approaching the strict hull's rectangle).
3. THE SYSTEM SHALL label results that use the switch as "assumed round section" wherever they appear, and SHALL NOT present them as recovered shape. The switch's tooltip SHALL say that it can help characters and round objects and will cut away parts of boxy objects.
4. THE SYSTEM SHALL ensure the assumed-section occupancy is a subset of the strict hull occupancy for the same inputs.
5. THE SYSTEM SHALL keep the comparison page showing the strict hull and the assumed round section side by side with the same camera.
6. **Decision record.** Checkpoint C (2026-11-27): Ramsi decided from the surfaced comparison and the six-shape test to keep rounding as an off-by-default switch. With three views, exponent 2 took the head from 15% to 3.7% extra volume and the torso from 17% to 5.7%, and cut away 21% of the crate and 19% of the chair. Recorded in the DevLog.

*Property-test ideas:* assumed-section occupancy is a subset of the strict hull; at a very large exponent it equals the strict hull on fixtures within one voxel layer; for exponent 2 on a single-interval row, every retained voxel satisfies the ellipse inequality; the switch off gives exactly the strict hull.

### R11. Head fixture history and Blender test shapes
**User story:** As Ramsi, I want test shapes whose drawings agree with each other and whose true shape is known, so that I can judge the method on clean input and measure it.

1. THE SYSTEM SHALL include the Blender test shapes (head, torso, bottle, mug, crate, chair), each generated by `tools/blender/make-shape-fixtures.py` from primitives only, with front, side and top silhouettes rendered from the one model and the model's true inside intervals. The data SHALL NOT be edited by hand.
2. THE SYSTEM SHALL keep the hand-placed head fixture versions v1 and v2 and their recorded hashes and evidence as history. Revisions follow `docs/fixtures/head-fixture-log.md`: only to fix a defect in the fixture, never to make an algorithm look better, with previous results kept.
3. THE SYSTEM SHALL state, wherever a head is shown, that silhouettes do not recover eye sockets, nostrils, mouth detail or other internal features.
4. THE SYSTEM SHALL export the Blender head to OBJ and SHALL pass the Blender check (R13) on it.
5. THE SYSTEM SHALL measure each Blender test shape against its true shape (overlap, extra volume and missing volume) in a repeatable experiment (`npm run experiment:shapes`), and SHALL record the measurement's own error floor.
6. THE SYSTEM SHALL load the Blender test shape data only when the user picks that shape, so that the data does not slow down the first page load.

### R12. Feasibility preview on localhost
**User story:** As Ramsi, I want to see the result running, so that I can judge it without reading code.

1. THE SYSTEM SHALL provide a localhost page that loads the Blender test shapes, the cube and the stepped fixture with one click each.
2. THE SYSTEM SHALL show the front, side and top input masks and the resulting mesh in an orbitable 3D view with solid and wireframe modes and a reset-camera action.
3. THE SYSTEM SHALL provide a two-view mode toggle that shows the two-view warning, the Rounded shapes switch (R10), a depth control (R4.4), the views used, an export button, and a visible empty-result message.
4. THE SYSTEM SHALL follow `.kiro/steering/design.md`. Detailed controls are left to later specs.

### R13. Development acceptance check: Blender import
This is a check performed during development, not a feature of the app. Kiro may run it through the Blender MCP. The finished app exports OBJ on its own and has no connection to Blender, MCP or AI.

1. DURING DEVELOPMENT, an exported fixture SHALL be imported into Blender and checked against measured expectations.
2. THE design SHALL choose and record the conversion between the app's Y-up convention and Blender's Z-up convention, naming the exact importer settings.
3. THE check SHALL compare, in Blender world coordinates, (a) the object's dimensions to the expected dimensions, (b) the direction of each axis against the expected Blender axes, and (c) the positions of at least three landmark vertices against independently computed expected positions, within one voxel.
4. THE check SHALL require a visible distinguishing step only in the views where the fixture exposes one. The design SHALL list those views.
5. THE check SHALL save Blender screenshots, measured dimensions and landmark positions, and the settings used, to `docs/kiro-workflows/reconstruction-core/`.

## Out of scope for this spec
Image import, background removal, alignment UI, Web Worker, progress and cancel, smoothing, GLB, vertex colors, hosting on itch.io, and detailed UI controls.

### R14. MOVED to Spec 5 (`.kiro/specs/submission/`). README: what happens without a top view
**User story:** As a judge or an artist reading the README, I want to see why the top view matters, so that I understand the two-view warning.

1. THE README SHALL explain, with pictures from the project's own runs, what happens in two-view mode: the slice view of the ear strips, the six-shape chart, and a short explanation of why a narrow part in the front view takes the whole object's depth from the side view.
2. THE README SHALL explain when the Rounded shapes switch helps and when it hurts, with the measured numbers.
3. THE README SHALL NOT name or compare other products.

