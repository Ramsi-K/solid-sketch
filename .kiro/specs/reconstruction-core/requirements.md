# Requirements: Reconstruction core (Spec 1)

## Introduction

Prove the core of Solid Sketch: turn three aligned orthographic silhouette masks into a voxel visual hull, extract a mesh, preview it on localhost, export it as OBJ, and confirm the OBJ opens in Blender with the right orientation and size.

Inputs in this spec are procedural masks generated in code (a cube, an asymmetric stepped shape). Image import, alignment UI, the worker and smoothing belong to later specs.

A visual hull approximates the volume supported by the silhouettes. It cannot recover hidden concavities or internal detail.

## Glossary

- **Mask:** a 2D boolean grid, true = inside the silhouette.
- **Volume:** an axis-aligned box centered on the origin, size W × H × D, split into nx × ny × nz voxels.
- **Occupancy:** the set of voxels retained by the reconstruction.
- **Convention:** the single definition of axes, view mapping and sampling in `.kiro/steering/reconstruction.md`.

## Requirements

### R1. No AI at runtime
**User story:** As a judge and an artist, I want the pipeline to be plain deterministic geometry, so that results are explainable and repeatable.

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the runtime pipeline.
2. THE SYSTEM SHALL NOT make network requests during reconstruction, preview or export.

*Property-test idea:* run the reconstruction with network access stubbed to throw; for many generated masks it never calls the network and always returns the same result.

### R2. One written convention
**User story:** As a developer, I want one written coordinate convention, so that preview and export cannot disagree.

1. THE SYSTEM SHALL implement the axes, view mapping, sampling rule and volume definition from `.kiro/steering/reconstruction.md` in one module.
2. THE SYSTEM SHALL use that module for reconstruction, preview and export.
3. WHEN the spike shows the proposed convention is wrong, THE SYSTEM SHALL update the steering file and the module together before any other task continues.

*Property-test idea:* for any voxel center, projecting to a view and mapping the pixel back lands inside the same voxel footprint (round trip within one voxel).

### R3. Mask input
**User story:** As a developer, I want a simple mask type, so that every later input source feeds the same core.

1. THE SYSTEM SHALL represent a mask as width, height and a boolean array of width × height values.
2. IF a mask has a zero dimension or an array length that does not match its size, THEN THE SYSTEM SHALL reject it with a clear error naming the problem.
3. THE SYSTEM SHALL provide procedural mask generators for a rectangle, an ellipse and an L-shaped step, so that fixtures are exact and known.

*Property-test idea:* for random sizes and shapes the generated mask has the expected pixel count within rounding, and malformed masks always raise the matching error.

### R4. Visual hull
**User story:** As an artist, I want the shape that all my views agree on, so that I get a base 3D form.

1. WHEN front, side and top masks are supplied with a volume and resolution, THE SYSTEM SHALL return the occupancy where a voxel is kept only if every supplied view marks its projected center inside.
2. WHEN a voxel center projects outside a mask image, THE SYSTEM SHALL treat the voxel as empty.
3. WHEN fewer than three views are supplied, THE SYSTEM SHALL use only the supplied views and SHALL report which views were used.
4. THE SYSTEM SHALL return identical occupancy for identical inputs.
5. THE SYSTEM SHALL return identical occupancy regardless of the order the views are supplied.

*Property-test ideas:* (a) every retained voxel satisfies every active mask; (b) adding a view never adds voxels; (c) permuting views leaves occupancy unchanged; (d) running twice gives identical results.

### R5. Fixtures that expose mistakes
**User story:** As a developer, I want fixtures that make swapped axes, mirroring and offsets obvious, so that bugs show up in tests.

1. THE SYSTEM SHALL include a cube fixture whose reconstructed bounds equal the expected size within one voxel.
2. THE SYSTEM SHALL include an asymmetric stepped fixture whose reconstruction differs from the same shape with swapped axes or a mirrored view.
3. WHEN the intersection of the masks is empty, THE SYSTEM SHALL return an empty result and a clear "empty intersection" status, not an error or crash.
4. WHEN a mask touches the image boundary, THE SYSTEM SHALL reconstruct without reading outside the array.

*Property-test idea:* for random box sizes within the volume, reconstructed bounds equal the box within one voxel; swapping two view masks of the asymmetric fixture always changes the occupancy.

### R6. Bounded resolution and memory
**User story:** As a user on a 16 GB machine, I want the app to refuse oversized requests politely, so that it never freezes or crashes.

1. THE SYSTEM SHALL enforce a maximum voxel count, chosen in the design from a measured memory budget.
2. IF a requested resolution exceeds the maximum, THEN THE SYSTEM SHALL return a clear error stating the limit and the requested size, and SHALL NOT allocate the volume.
3. THE SYSTEM SHALL avoid duplicate allocations of the full volume during reconstruction and mesh extraction.

*Property-test idea:* for any resolution above the cap the call always errors before allocation; for any resolution at or below it the call succeeds on a full-box fixture.

### R7. Surface mesh
**User story:** As an artist, I want a surface mesh from the voxels, so that I can view and export a solid shape.

1. WHEN occupancy is non-empty, THE SYSTEM SHALL produce a triangle mesh with positions, indices and consistent outward-facing orientation.
2. THE SYSTEM SHALL produce only finite coordinates, in-range indices and no zero-area triangles.
3. THE SYSTEM SHALL produce a closed (watertight) mesh for the extraction method chosen in the design, or document which cases are not closed.
4. THE SYSTEM SHALL produce identical mesh data for identical occupancy.
5. THE SYSTEM SHALL choose the extraction method after a short, recorded spike comparing at least two options.

*Property-test ideas:* for random occupancy every index is valid and coordinates are finite; face normals point away from occupied voxels; a solid box has the expected face count and bounds; same input gives byte-identical output.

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
2. THE SYSTEM SHALL show the three input masks and the resulting mesh in an orbitable 3D view with solid and wireframe modes and a reset-camera action.
3. THE SYSTEM SHALL show an export button and a visible empty-result message.
4. THE SYSTEM SHALL follow `.kiro/steering/design.md` (text at least 17px, icons at least 34px, short plain tooltips).

### R10. Blender check
**User story:** As Ramsi, I want proof the file opens correctly in Blender, so that I trust the export.

1. WHEN the stepped fixture is exported and imported into Blender through the Blender MCP, THE SYSTEM SHALL show matching orientation (distinguishing step visible from front, side and top) and matching bounds.
2. THE SYSTEM SHALL record the Blender screenshots and measured bounds in `docs/kiro-workflows/reconstruction-core/`.

## Out of scope for this spec
Image import, background removal, alignment UI, Web Worker, progress and cancel, smoothing, GLB, vertex colors, hosting on itch.io.
