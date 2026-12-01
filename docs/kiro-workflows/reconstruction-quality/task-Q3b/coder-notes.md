# Q3b coder notes

Q3b skipped: `task-Q3/s2-result.md` records "Pass on the organic path, with one extractor-related failure that does not justify marching cubes (Q3b) on its own."

- The only extractor-related defect: torso at 128, voxel-relative 0.5 (24 edges shared by four triangles from 12 checkerboard faces). It does not occur on any organic mesh at one voxel or more of smoothing (torso 128 at 1 voxel: 0 checkerboard faces, valid). The result file states: "I do not treat it as a reason to build Q3b."
- The other failures (mug outline) are already present in S0 and come from the rounding step and the thin handle, not from the extractor. The chair case is a mechanical diagnostic and does not gate.
- The Q3 review was APPROVED with the same conclusion (tasks.md, Q3 status).
- Ramsi can overrule at Checkpoint Q (if she picks the 0.5 voxel setting, or wants Rounded shapes on mechanical shapes to be manifold). Q3b can then be run.

Nothing was built or run. No code changed.
