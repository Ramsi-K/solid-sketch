# Blender check (development only)

Spec 1, task 14, requirement R13, design section 12. This checks that an OBJ from the app lands in Blender the right way up, the right size and facing the right way. It is a development check. The app has no connection to Blender or to any MCP server; it writes the OBJ on its own.

## Steps

1. Write the OBJ files from the app's own code (`reconstructHull`, `buildMesh`, `objText`):

   ```
   npm run check:blender-export
   ```

   This writes `docs/kiro-workflows/reconstruction-core/blender-check/steps-three-view.obj` and `steps-two-view.obj` (the stepped fixture, 8 grid), and `scratch/blender-check/head-64.obj` (the Blender head, three views, 64 grid; about 1 MB, so it stays in the git-ignored scratch folder).

2. In Blender 5.2.3 LTS (through the Blender MCP `execute_blender_code`, or the Python console), run the check:

   ```python
   REPO = "C:/Users/ramsi/OneDrive/Documents/Github Projects/solid-sketch"
   exec(open(REPO + "/tools/blender/blender-check.py").read())
   ```

   It reads the importer's `forward_axis` and `up_axis` enum identifiers from the installed Blender, creates the scene `SolidSketch_BlenderCheck` (it never touches other scenes), imports each OBJ with `bpy.ops.wm.obj_import(forward_axis="NEGATIVE_Z", up_axis="Y", global_scale=1.0)`, measures, and writes `docs/kiro-workflows/reconstruction-core/blender-check/results.json`.

3. Render the screenshots (orthographic, Workbench engine, one object at a time):

   ```python
   exec(open(REPO + "/tools/blender/blender-check-screens.py").read())
   ```

   They go to `docs/kiro-workflows/reconstruction-core/blender-check/screenshots/`.

4. Switch the window back to the scene that was shown before (the check script prints it as `previous scene`):

   ```python
   bpy.context.window.scene = bpy.data.scenes["<previous scene>"]
   ```

## What is compared

The expected values come from the fixture formulas in design section 6, written again in Python inside `blender-check.py`. Nothing is taken from the app's TypeScript or from the imported mesh. The expected mapping is app `(x, y, z)` becomes Blender `(x, -z, y)`.

Stepped fixture (H = W = D = 1, voxel 1/8), both the three-view and the two-view result:

- **Dimensions** and bounds in Blender world coordinates against 1 x 1 x 1, centered on the origin.
- **Axis mapping, measured:** every vertex in Blender world space against the same vertex in the OBJ text, for all 48 signed axis permutations. Exactly one must fit, and it must be `X = +x, Y = -z, Z = +y`.
- **Axis directions, from the shape:** the stair rises toward Blender +X; the top of the stair is at max Z; the upper part of the L-step is on the front (Blender -Y); in the three-view result the notch is at +X, -Y.
- **Vertex set:** every lattice corner that touches both an occupied and an empty cell of the formula, mapped to Blender, against the imported vertices.
- **Occupancy:** each of the 512 voxel centers tested inside or outside the imported mesh by ray parity, against the formula.
- **Landmarks:** at least three named corners, nearest imported vertex within one voxel (1/8).

Blender head (64 grid) against its own model `docs/fixtures/blender-head-model.obj` (Blender Z-up):

- **Dimensions:** the model's bounds scaled to height 1 against the imported mesh, error in voxels per axis.
- **Axis mapping:** measured the same way as above.
- **Front and back:** the height range of the model's front-most band (the nose) and back-most band (the back of the skull) against the hull's front and back layers, middles within one voxel, and the front below the back.

## Where the step must be visible (design section 12, R13.4)

| View | Three-view result | Two-view result |
|---|---|---|
| Front (from -Y) | stair rising to the right | stair rising to the right |
| Right (from +X, the app's left-side view) | L-step, face on the left | L-step, face on the left |
| Top (from +Z, back at the image top) | notch at the bottom right (+X, -Y) | full square, no step required |

## Importer facts found by the check

- In Blender 5.2.3 LTS, `NEGATIVE_Z` and `Y` are the importer's defaults, so a plain File > Import > Wavefront (.obj) gives the same result.
- The importer keeps the mesh data in the file's coordinates and puts the axis change in the object's rotation (+90 degrees about X). World positions are right; tools that read local mesh data (for example `BVHTree.FromObject`) see the file's Y-up coordinates.
