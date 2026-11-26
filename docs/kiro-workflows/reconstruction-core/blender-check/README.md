# Blender check results (task 14, R13)

Run on 2026-11-27 in Blender 5.2.3 LTS through the Blender MCP, in the separate scene `SolidSketch_BlenderCheck`. How to run it again: `tools/blender-check.md`. Full measured values: `results.json`. Result: **every comparison passed.**

## Settings used

| Setting | Value |
|---|---|
| Operator | `bpy.ops.wm.obj_import` |
| `forward_axis` | `NEGATIVE_Z` (identifiers found: X, Y, Z, NEGATIVE_X, NEGATIVE_Y, NEGATIVE_Z; default NEGATIVE_Z) |
| `up_axis` | `Y` (same identifiers; default Y) |
| `global_scale` | 1.0 |
| `use_split_objects`, `use_split_groups`, `validate_meshes` | False |
| Resulting object rotation | (90, 0, 0) degrees; the mesh data stays in OBJ coordinates |

## Stepped fixture (voxel 1/8)

| Measure | Three views | Two-view mode | Expected |
|---|---|---|---|
| Dimensions X, Y, Z | 1, 1, 1 | 1, 1, 1 | 1, 1, 1 |
| Bounds | -0.5 to 0.5 on each axis | same | same |
| Axis map, measured on every vertex | X = +x, Y = -z, Z = +y (the only fit of 48) | same | X = +x, Y = -z, Z = +y |
| Vertices (imported / expected from formula, sets equal) | 282 / 282, equal | 298 / 298, equal | |
| Voxel centers wrong by ray parity (of 512) | 0 | 0 | 0 |
| Stair rises toward (x of the highest vertices) | 0.375 to 0.5 | 0.375 to 0.5 | +X |
| Top / bottom (Z) | 0.5 / -0.5 | 0.5 / -0.5 | up is +Z |
| Upper part of the L-step, Y range | -0.5 to 0 | -0.5 to 0 | front is -Y |
| Notch voxel at (0.4375, -0.4375, -0.4375) | empty | (not applicable) | empty |

Landmarks (app position, expected Blender position, measured nearest vertex; every distance below 1e-7):

| Landmark | App | Expected in Blender | Measured |
|---|---|---|---|
| Lowest back-left corner (both) | (-0.5, -0.5, -0.5) | (-0.5, 0.5, -0.5) | (-0.5, 0.5, -0.5) |
| Top of the stair, front-right corner, three views (stops at the notch) | (0.5, 0.5, 0.25) | (0.5, -0.25, 0.5) | (0.5, -0.25, 0.5) |
| Top of the stair, front-right corner, two-view | (0.5, 0.5, 0.5) | (0.5, -0.5, 0.5) | (0.5, -0.5, 0.5) |
| Inner corner of the L-step, right side (both) | (0.5, 0, 0) | (0.5, 0, 0) | (0.5, 0, 0) |
| Inner corner of the top-view notch, bottom (three views) | (0.25, -0.5, 0.25) | (0.25, -0.25, -0.5) | (0.25, -0.25, -0.5) |

## Blender head (three views, 64 grid) against its own model

Model `docs/fixtures/blender-head-model.obj`, bounds (-0.102, -0.135, -0.01) to (0.102, 0.108, 0.282) Blender units, scaled to height 1.

| Measure | Measured | Expected from the model | Error |
|---|---|---|---|
| Dimensions X, Y, Z | 0.698072, 0.832976, 1 | 0.69863, 0.832192, 1 | 0.051, 0.060, 0 voxels |
| Axis map, measured on 16,636 vertices | X = +x, Y = -z, Z = +y | X = +x, Y = -z, Z = +y | |
| Front layer (-Y) height range | -0.0156 to 0 | nose band -0.0096 to 0.0027 | middles 0.28 voxel apart |
| Back layer (+Y) height range | 0.0469 to 0.1875 | skull band 0.0602 to 0.1727 | middles 0.05 voxel apart |
| Front lower than back | yes | yes | |

The head OBJ itself is not committed (about 1 MB); `npm run check:blender-export` writes it to `scratch/blender-check/head-64.obj` (SHA-256 `74d359fa486a12d323f40806a8c37b01734a66d553dfabe88dde1c493498ff39`).

## Screenshots

Orthographic Workbench renders, one object each, in `screenshots/`:

- `steps-three-view-front.png`: the stair rising to the right. `steps-three-view-right.png`: the L-step with the face on the left. `steps-three-view-top.png`: the notch at the bottom right (+X, -Y). `steps-three-view-three-quarter.png`.
- `steps-two-view-front.png`, `-right.png`: the same stair and L-step. `steps-two-view-top.png`: a full square, as design section 12 says (no step required from the top in two-view mode). `steps-two-view-three-quarter.png`.
- `head-64-front.png`, `head-64-right.png` (upright, nose on the left, the front), `head-64-top.png`, `head-64-three-quarter.png`.
