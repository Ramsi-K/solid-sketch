# Reconstruction conventions (proposed; the Spec 1 spike confirms or changes them)

Write the convention once. Preview and export share it.

- **Axes:** right-handed, +X right, +Y up, +Z toward the viewer (out of the front face). Matches Three.js and glTF.
- **Units:** model units are arbitrary and unitless in the core. Export documents scale. 1 unit = 1 voxel edge at the chosen resolution is not assumed; the bounding box is given explicitly.
- **Bounding volume:** an axis-aligned box centered on the origin, size W (X) by H (Y) by D (Z), divided into nx × ny × nz voxels.
- **View mapping** (u right and v down in image pixels):
  - Front (camera at +Z looking toward -Z): u → +X, v → -Y.
  - Side (camera at +X looking toward -X): u → -Z, v → -Y.
  - Top (camera at +Y looking down, image top is -Z): u → +X, v → +Z.
- **Sampling:** project each voxel center to a view; sample the mask nearest-pixel. A voxel outside the image is empty. A voxel is kept only if every active view marks it inside.
- **Mask:** boolean, true = inside the silhouette. Mask transforms (flip, offset, scale) apply before sampling.
- **Determinism:** same inputs produce identical occupancy and identical mesh bytes. Supplying views in a different order does not change occupancy.
- **Limits:** resolution has a hard cap tied to a memory budget. Over-limit requests return a clear error, not a crash.
- **Known limits:** hidden concavities and internal detail cannot be recovered. Surface extraction and smoothing choices are decided after the spike.
