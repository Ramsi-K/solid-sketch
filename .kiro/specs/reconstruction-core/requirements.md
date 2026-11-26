# Requirements: Reconstruction core (Spec 1)

## Introduction

Prove the core of Solid Sketch: turn up to three aligned orthographic silhouette masks into a voxel visual hull, extract a closed mesh, preview it on localhost, export it as OBJ, and confirm during development that the OBJ opens correctly in Blender.

Inputs in this spec are procedural masks generated in code. Image import, the alignment UI, the worker and smoothing belong to later specs.

A visual hull approximates the volume supported by the silhouettes. It cannot recover hidden concavities or internal detail. With fewer than three views it is underconstrained.

## Glossary

- **Mask:** a 2D boolean grid, true = inside the silhouette.
- **View:** a mask assigned to one of `front`, `side`, `top`.
- **Volume:** an axis-aligned box centered on the origin, size W × H × D, split into nx × ny × nz voxels.
- **Occupancy:** the set of voxels retained by the reconstruction.
- **Convention:** the single definition of axes, view mapping and sampling in `.kiro/steering/reconstruction.md`.
- **Closed mesh:** every edge is shared by exactly two triangles. How difficult voxel configurations meet this is defined in the design (R7.4).

## Requirements

### R1. No AI at runtime
**User story:** As a judge and an artist, I want the pipeline to be plain deterministic geometry, so that results are explainable and repeatable.

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the runtime pipeline.
2. THE SYSTEM SHALL NOT make network requests during reconstruction, preview or export.
3. THE SYSTEM SHALL NOT depend on any development tool at runtime. Kiro, MCP servers and Blender are development aids only.

*Property-test idea:* with network access stubbed to throw, reconstruction and export over many generated inputs never call the network and give the same result.

### R2. One written convention
**User story:** As a developer, I want one written coordinate convention, so that preview and export cannot disagree.

1. THE SYSTEM SHALL implement the axes, view mapping, sampling rule and volume definition from `.kiro/steering/reconstruction.md` in one module.
2. THE SYSTEM SHALL use that module for reconstruction, preview and export.
3. WHEN the spike shows the proposed convention is wrong, THE SYSTEM SHALL update the steering file and the module together before any other task continues.

*Property-test ideas:* (a) for any voxel center, projection to each view gives the independently expected 2D position; (b) all voxel centers along one projection ray land in the same pixel, and the set of voxels projecting to a given pixel is exactly that ray's voxels (pixel footprint).

### R3. Input validation
**User story:** As a user, I want bad inputs rejected with clear messages, so that nothing silently produces garbage.

1. THE SYSTEM SHALL represent a mask as integer width, integer height and a boolean array of width × height values.
2. IF a mask width or height is zero, negative, fractional, non-finite or not a number, THEN THE SYSTEM SHALL reject it with an error naming the field.
3. IF a mask array length does not equal width × height, THEN THE SYSTEM SHALL reject it with an error stating both numbers.
4. IF a volume dimension (W, H or D) is not a positive finite number, THEN THE SYSTEM SHALL reject it with an error naming the dimension.
5. IF a resolution value (nx, ny or nz) is not a positive integer, THEN THE SYSTEM SHALL reject it with an error naming the value.
6. IF a view name is not `front`, `side` or `top`, or the same view is supplied more than once, THEN THE SYSTEM SHALL reject the input with an error naming the view.
7. THE SYSTEM SHALL provide procedural mask generators for a rectangle, an ellipse and an L-shaped step, so that fixtures are exact and known.

*Property-test ideas:* for generated values drawn from valid and invalid classes (zero, negative, fractional, NaN, Infinity, wrong length, duplicate view) the system accepts exactly the valid class and the error names the offending field; generator masks have the analytically expected pixel counts.

### R4. Visual hull
**User story:** As an artist, I want the shape that all my views agree on, so that I get a base 3D form.

1. WHEN one to three views are supplied with a volume and resolution, THE SYSTEM SHALL retain a voxel if and only if its projected center lies inside the mask of every supplied view.
2. THE SYSTEM SHALL treat a voxel whose projected center is outside a mask image as outside that mask.
3. IF zero views are supplied, THEN THE SYSTEM SHALL reject the request with a clear error and SHALL NOT return an empty or full volume.
4. WHEN one or two views are supplied, THE SYSTEM SHALL return a result marked `underconstrained` and SHALL list the views used.
5. THE SYSTEM SHALL return identical occupancy for identical inputs.
6. THE SYSTEM SHALL return identical occupancy regardless of the order the views are supplied.

*Property-test ideas:* (a) occupancy equals an independently written brute-force reference (per-voxel check against every mask) on random small masks and resolutions, which catches both missing and extra voxels; (b) adding a view never adds voxels; (c) permuting views leaves occupancy unchanged; (d) two runs give identical results; (e) one- and two-view results are always flagged `underconstrained`.

### R5. Fixtures that expose mistakes
**User story:** As a developer, I want fixtures with independently known answers, so that swapped axes, mirroring and offsets show up in tests.

1. THE SYSTEM SHALL include a cube fixture whose reconstructed bounds equal the expected size within one voxel.
2. THE SYSTEM SHALL include an asymmetric stepped fixture with expected occupancy written down independently of the reconstruction code (by hand or analytically).
3. THE SYSTEM SHALL include tests that apply specific, named transformations to the stepped fixture, chosen because each is known to change the expected occupancy: swapping front and side masks, mirroring the front mask horizontally, mirroring the side mask horizontally, flipping the top mask vertically. Each test SHALL assert the exact expected change.
4. WHEN the intersection of the masks is empty, THE SYSTEM SHALL return an empty occupancy with an `empty intersection` status, not an error or crash.
5. WHEN a mask touches the image boundary, THE SYSTEM SHALL reconstruct without reading outside the array.

*Property-test ideas:* for random boxes inside the volume, reconstructed bounds equal the box within one voxel; for random non-symmetric masks, the named transformations change the result exactly when the mask is not symmetric under that transformation.

### R6. Bounded resolution and memory
**User story:** As a user on a 16 GB machine, I want the app to refuse oversized requests politely, so that it never freezes or crashes.

1. THE SYSTEM SHALL define, in the design, a peak-memory budget measured on this machine, covering the occupancy array, extraction buffers, the mesh vertex and index buffers, and the OBJ text during serialization.
2. THE SYSTEM SHALL enforce a maximum voxel count and a maximum output triangle count derived from that budget.
3. IF a requested resolution exceeds the voxel cap, THEN THE SYSTEM SHALL return an error stating the limit and the requested size, and SHALL NOT allocate the volume.
4. IF the occupancy would produce more triangles than the triangle cap, THEN THE SYSTEM SHALL stop before allocating the mesh buffers and return an error stating the cap and the count.
5. THE SYSTEM SHALL allow temporary buffers that the chosen extraction method needs, provided measured peak memory stays within the budget.

*Property-test ideas:* for any resolution above the cap the call errors before allocation; at or below the cap on a full-box fixture it succeeds; a checkerboard occupancy (worst case for triangles) at a resolution under the voxel cap is rejected by the triangle cap instead of exhausting memory.

### R7. Surface mesh
**User story:** As an artist, I want a closed surface mesh from the voxels, so that I can view and export a solid shape.

1. WHEN occupancy is non-empty, THE SYSTEM SHALL produce a triangle mesh with positions, indices and outward-facing winding.
2. THE SYSTEM SHALL produce only finite coordinates, in-range indices and no zero-area triangles.
3. THE SYSTEM SHALL produce a closed mesh for the cube fixture and the stepped fixture, including when the shape touches the volume boundary.
4. THE SYSTEM SHALL define in the design how difficult voxel configurations are handled (voxels that touch only along an edge or a corner, and thin one-voxel features), and SHALL test each rule.
5. WHEN occupancy is empty, THE SYSTEM SHALL return an empty mesh with no vertices and no triangles, without crashing, and the preview and export SHALL show a clear empty-result message.
6. THE SYSTEM SHALL produce identical mesh data for identical occupancy.
7. THE SYSTEM SHALL choose the extraction method after a short, recorded spike comparing at least two options. Face counts for specific shapes SHALL be asserted only after the method is chosen.

*Property-test ideas:* for random occupancy every index is valid and coordinates are finite; for a solid box the bounds equal the box and every edge is shared by exactly two triangles; face normals point away from occupied voxels; same input gives byte-identical output; the edge-touch and corner-touch configurations from R7.4 each produce the behavior the design specifies.

### R8. OBJ export
**User story:** As an artist, I want an OBJ file, so that I can open the shape in Blender.

1. WHEN the user exports, THE SYSTEM SHALL write the current mesh as an OBJ file using the convention's axes, with a header comment stating axes, units and scale.
2. THE SYSTEM SHALL write exactly the mesh shown in the preview.
3. WHEN the displayed result is stale because inputs changed, THE SYSTEM SHALL NOT export unless the user explicitly chooses the older result.
4. WHEN the exported OBJ is parsed again, THE SYSTEM SHALL yield the same vertex count, face count and bounds as the source mesh within float formatting tolerance.

*Property-test idea:* for random meshes, serialize then parse gives equal counts and bounds within tolerance.

### R9. Feasibility preview on localhost
**User story:** As Ramsi, I want to see the result running, so that I can judge it without reading code.

1. THE SYSTEM SHALL provide a localhost page that loads the cube and stepped fixtures with one click each.
2. THE SYSTEM SHALL show the input masks and the resulting mesh in an orbitable 3D view with solid and wireframe modes and a reset-camera action.
3. THE SYSTEM SHALL show an export button, an `underconstrained` notice when fewer than three views are used, and a visible empty-result message.
4. THE SYSTEM SHALL follow `.kiro/steering/design.md` (text at least 17px, icons at least 34px, short plain tooltips).

### R10. Development acceptance check: Blender import
This is a check performed during development, not a feature of the app. Kiro may run it through the Blender MCP. The finished app exports OBJ on its own and has no connection to Blender, MCP or AI.

1. DURING DEVELOPMENT, the exported stepped fixture SHALL be imported into Blender and checked against measured expectations.
2. THE design SHALL choose and record the conversion between the app's Y-up convention and Blender's Z-up convention: either the Blender importer's axis settings (forward and up axes) or an export-time conversion. The record SHALL name the exact settings.
3. THE check SHALL compare, in Blender world coordinates, (a) the object's dimensions to the expected dimensions, (b) the direction of each axis (the app's up, right and toward-viewer directions map to the expected Blender axes), and (c) the positions of at least three landmark vertices of the stepped fixture against independently computed expected positions, within one voxel.
4. THE check SHALL require a visible distinguishing step only in the views where the stepped fixture actually exposes one. The design SHALL list those views.
5. THE check SHALL save Blender screenshots, the measured dimensions and landmark positions, and the settings used to `docs/kiro-workflows/reconstruction-core/`.

## Out of scope for this spec
Image import, background removal, alignment UI, Web Worker, progress and cancel, smoothing, GLB, vertex colors, hosting on itch.io.
