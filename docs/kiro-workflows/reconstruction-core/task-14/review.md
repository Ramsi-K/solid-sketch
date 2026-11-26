# Task 14 review

Reviewed HEAD 362707f against requirements R13 and R11.4 and design section 12. I did not re-run any suites.

Evidence:
- The importer enums are read from the installed Blender (`rna.properties[...].enum_items`). `forward_axis` NEGATIVE_Z and `up_axis` Y are chosen from that list and recorded in `results.json` and the README.
- The expected values are independent of the code under test. `blender-check.py` rewrites the occupancy formula in Python. It computes the expected boundary lattice corners and the landmarks from that formula and the (x, -z, y) mapping. The TypeScript export test computes no expected values. The expected set is compared with the imported vertices. Occupancy is measured by ray parity in Blender at 512 voxel centers.
- There are four landmarks for three views and three for two-view mode, all within 1e-7 (the allowed tolerance is one voxel). The README tables match the script and results.json.
- The axis map is measured over all 48 signed permutations. The head's dimensions are checked against its model's bounds (within 0.06 voxel), along with its axis map and the front and back layers.
- All 12 screenshots are committed. The README places the step only in views where design section 12 exposes it. The two-view top shows a full square.
- The head OBJ is correctly kept out of git (its SHA-256 is recorded). No `.research/`, `scratch/` or `.agents/` files are committed. The DEVLOG entry is newest first, backs its claims with paths and numbers, and records the failures (the shell hang, the Blender window scene, the criterion changed after seeing the data). It names no other AI tools. No app code changed.

Notes (not blocking):
- The screens script leaves the Blender window on `SolidSketch_BlenderCheck`. Step 4 of `tools/blender-check.md` switches it back. No default scene data is altered.
- The head's back-band criterion was changed after seeing the data. The coder disclosed this in the notes, and the middles are 0.05 voxel apart.

Verdict: approved.
