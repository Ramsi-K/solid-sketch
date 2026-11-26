# Reconstruction conventions (proposed; the Spec 1 spike confirms or changes them)

Write the convention once. Preview and export share it.

- **Axes:** right-handed, +X right, +Y up, +Z toward the viewer (out of the front face). The character faces +Z. Matches Three.js and glTF.
- **Volume:** an axis-aligned box centered on the origin, size W (X) by H (Y) by D (Z), divided into nx × ny × nz voxels.
- **Physical size:** overall height H is set (default 1 unit). W = H × (front frame width / height). Default D = H × (side frame width / height). Front and side represent the same physical height; their pixel heights and framing may differ, and tight silhouette bounds are only the starting default (alignment controls come later). D is adjustable: changing D scales Z only, which stretches or compresses the side profile horizontally. It preserves the silhouette pattern, not the original proportions, and leaves occupancy unchanged.
- **Frame:** the pixel rectangle of a mask mapped to the view's physical extents. Default: the tight bounding box of the silhouette.
- **View mapping** (u right and v down in image pixels):
  - Front (camera at +Z looking toward -Z): u → +X, v → -Y.
  - Left-side view (camera at +X looking toward -X; the character's left side): u → -Z, v → -Y. The face (+Z) is on the image left. This is the canonical side orientation.
  - Right-side view (camera at -X looking toward +X): u → +Z, v → -Y. Convert to canonical by horizontal mirroring.
  - Top (camera at +Y looking down, image top is -Z): u → +X, v → +Z.
- **Independent constraints:** front, one side and top. Front and side alone only in an explicit two-view mode, with a warning. An opposite side view is mirrored and used only for a consistency warning.
- **Sampling:** project each voxel center to a view; sample the mask nearest-pixel. A center outside the mask image is outside the mask. A voxel is kept if and only if every independent view marks it inside.
- **Mask:** boolean, true = inside the silhouette. A mask with no true pixels is rejected.
- **Determinism:** same inputs produce identical occupancy and identical mesh bytes. View order does not change occupancy.
- **Limits:** resolution has a hard cap tied to a measured memory budget. Over-limit requests return a clear error, not a crash.
- **Known limits:** hidden concavities and internal detail cannot be recovered. With front and side only, each horizontal slice is the product of the front and side extents, so the cross-section is not determined.
