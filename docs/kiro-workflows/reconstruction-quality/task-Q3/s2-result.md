# S2 result (spec 6, Q3)

S2 = rounded occupancy (Rounded shapes on, exponent 2) → exact 3D signed distance → Gaussian field smoothing → the existing surface nets of `distance.ts`.
Run: `npm run quality:s2` (258 s). Data: `results-s2.json` in this folder. Baseline rows: `../results-baselines.json` (Q1). Six Blender shapes at 64 and 128, six smoothing settings.

## Verdict

**Pass on the organic path, with one extractor-related failure that does not justify marching cubes (Q3b) on its own.** The renders were not made in this task, so the visual gate is untouched.

- Organic shapes (torso, head, bottle, mug): 47 of 48 meshes are finite, closed, consistently wound, manifold, no degenerate triangles. Every one has the same component count and genus as S0.
- The one failure: torso at 128, voxel-relative 0.5 (almost no smoothing). 24 edges are shared by four triangles (non-manifold, still watertight and consistently wound).
- Cause (run, counted on the field): the sign grid has 12 checkerboard faces (two diagonal corners inside, two outside). Naive surface nets joins both pairs across the face, so one mesh edge is used by two quads. Chair at 64 (physical 0.016) and chair at 128 (voxel 0.5, 1, 1.5, physical 0.008) fail the same way, 2 checkerboard faces and 4 shared edges each (chair is a mechanical diagnostic and does not gate).
- What marching cubes could fix: a case table with face-ambiguity resolution separates the two sides of a checkerboard face. That is the only extractor-related defect found. It does not occur on any organic mesh at one voxel or more of smoothing (torso 128 at 1 voxel: 0 checkerboard faces, valid). I do not treat it as a reason to build Q3b. Ramsi can overrule at Checkpoint Q if she picks the 0.5 voxel setting or wants Rounded shapes on mechanical shapes to be manifold.

## Gates for the organic shapes (R7.1), per setting, against S0

Not failing means "passes the computed check"; the visual gate is Ramsi's.

| Setting | 64: failing checks | 128: failing checks |
|---|---|---|
| physical 0.008 | outline (mug) | outline (mug) |
| physical 0.016 | outline (head, mug) | outline (mug) |
| physical 0.024 | outline (head, torso, mug); volume (torso, bottle) | outline (head, torso, mug); volume (torso, bottle) |
| voxels 0.5 | outline (mug) | outline (mug); validity (torso) |
| voxels 1 | outline (mug) | outline (mug) |
| voxels 1.5 | outline (head, torso, mug) | outline (mug) |

- Surface (lower 95th percentile normal angle than S0 on at least three of four): passes on all four shapes in every setting. Example at 128, physical 0.016: head 28.2 vs 47.3, torso 31.9 vs 60.5, bottle 18.5 vs 29.7, mug 29.9 vs 42.1 degrees.
- Topology, torso arm width (not below S0 by more than one voxel): no failure in any setting.
- Outline (95th percentile at most 0.008 model units, the value is Ramsi's to set): the mug side view is 0.0131 at 64 and 0.0111 to 0.0117 at 128 in every setting, and **S0 already has 0.0131 and 0.0111** there. So this failure comes from the rounding step and the mug's thin handle, not from smoothing or the extractor. With only that mug failure set aside, the settings physical 0.008 and voxels 0.5 and 1 (64) and physical 0.008 and 0.016, voxels 1 and 1.5 (128) pass every computed gate. Smoothing of 0.024 (physical) is too strong: torso and bottle lose volume (missing +1.67 and over 1 point against S0) and head, torso fail outline.
- Axis-aligned share is in the JSON as a diagnostic and decided nothing.

## Physical or voxel-relative

Physical keeps the same look across resolutions; voxel-relative does not (R4.2).
- Mean change of the normal-angle 95th percentile between 64 and 128, organic shapes: physical 0.016 gives 1.0 degrees (max 2.2); voxels 1 gives 4.1 (max 10.3). Physical 0.008 gives 2.4 and voxels 0.5 gives 4.2. Physical 0.024 gives 1.7 and voxels 1.5 gives 3.9.
- Example: torso normal 95th percentile is 31.3 (64) and 31.9 (128) for physical 0.016, but 35.8 and 46.1 for voxels 1. At 128 the same voxel count is half the physical width, so the smoothing weakens.
- Unit tests (`field.test.ts`) show the same on a sphere: the physical setting shifts the surface the same amount at 32 and 64, the voxel setting does not.
- Physical is the default, as R4.2 states. Anisotropy is visible in the sigmas (`sigmaVoxels` in the JSON): torso physical 0.016 at 64 is 1.18, 1.02 and 2.89 voxels on x, y, z because the torso is thin in depth.

## Cost

Typed arrays at most 34.5 MiB at 128 (field, working array, cell index, mesh); far below the 512 MiB budget. One run takes 1.0 to 2.8 s at 128 (S0 about 0.23 s, Smooth (distance) about 1.0 s) and 0.14 to 0.5 s at 64. Wall time is one run on this machine.

## Limits of this evidence

- One run per cell, scores against the six Blender shapes; no renders of S2 yet (Q4 adds them beside S3). "Visibly worse renders" was not checked.
- The reference is the union geometry of Q1 (surface error), the volume truth uses the 256-column intervals (see `../results-baselines.json` notes).
- Existing hashes: s0, blocks and smooth occupancy and mesh hashes at 64 and 128 on all six shapes equal the Q1 hashes (`hashCheck.allUnchanged` is true), so moving the surface nets into `extractSurfaceNets` changed no output.
