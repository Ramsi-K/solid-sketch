# Head fixture log

The head fixture is a fixed, versioned test input (requirement R11.6, R11.7). Its construction data lives in `src/reconstruction/fixtures.ts`. A test (`src/reconstruction/head.test.ts`) fails if the generated masks change without a version bump.

## Revision rule
- Change the fixture only to fix a defect in the fixture itself, for example a mask that does not match its written description.
- Never change it to make an algorithm, a mesh method or a section assumption look better.
- Every revision gets an entry here: date, what changed, why, and the results from the previous version kept next to the new ones. Bump `HEAD_FIXTURE_VERSION` and the recorded hash together.

## v1 (2026-11-27)
Two masks, 256 x 256, shapes in fractions of the image, v measured from the top. A pixel is inside when its center is inside a shape.

| View | Shape | Center (x, v) or bounds | Half-axes |
|---|---|---|---|
| Front | Head ellipse | (0.50, 0.38) | (0.30, 0.34) |
| Front | Jaw ellipse | (0.50, 0.62) | (0.20, 0.22) |
| Front | Neck rectangle | x 0.42 to 0.58, v 0.78 to 0.95 | |
| Front | Left ear ellipse (image left) | (0.19, 0.42) | (0.04, 0.08) |
| Front | Right ear ellipse (image right) | (0.81, 0.42) | (0.04, 0.08) |
| Side (canonical left-side view, face on the image left) | Cranium ellipse | (0.52, 0.38) | (0.34, 0.34) |
| Side | Jaw ellipse | (0.42, 0.62) | (0.18, 0.18) |
| Side | Nose wedge (triangle) | (0.12, 0.45), (0.04, 0.55), (0.16, 0.58) | |
| Side | Chin bump ellipse | (0.24, 0.74) | (0.08, 0.06) |
| Side | Neck rectangle | u 0.44 to 0.66, v 0.78 to 0.95 | |

Recorded hash (FNV-1a 32-bit over the front mask bytes, then the side mask bytes): `4bf5bfb0`.

### What was settled before v1 was recorded
The design first sketched the front head ellipse at center v 0.40. Before any reconstruction result had been looked at, it was moved to 0.38 so that the top of the head in the front view (v 0.04) lines up with the top of the cranium in the side view (v 0.04). Both views are mapped to the same physical height by their tight frames, so a 2% mismatch in the top would have been a defect in the fixture itself and not an algorithm result. `design.md` section 6 was updated to match. This is a pre-v1 correction and not a revision.

### Known properties of v1 (recorded, not tuned)
- The fixture has no ground-truth occupancy. It is checked for matching its description, a deterministic hash, a nose that reaches further toward the face than the cranium does, and a head wider at ear height than at the neck.
- Eye sockets, nostrils and the mouth are not part of the silhouette and cannot be recovered from it.

## Finding after the first look at v1 (2026-11-27), no revision made yet
Looking at the voxel diagnostic page (task 6, Checkpoint A) showed that the side mask of v1 has two separate pieces: the cranium and neck (28,836 pixels) and the nose wedge on its own (475 pixels). The wedge spans x 0.04 to 0.16, while the cranium's face edge at nose height is about x 0.20, so a gap of roughly 0.04 separates them. A nose that floats in front of the face does not match the written description "nose wedge" on a face, so this is a defect in the fixture itself and not an algorithm result.

Effect on the v1 reconstruction (front and side only, 64 x 64 x 64): the voxel result has two 6-connected pieces, 108,678 voxels for the head and 2,056 voxels for a detached slab in front of the face. The slab is as wide as the head at nose height, because the front silhouette is wide there.

Evidence kept for v1: screenshots in `docs/kiro-workflows/reconstruction-core/task-6/screenshots/`.

Proposed v2 (as first written, before checking it): `(0.17, 0.45), (0.04, 0.55), (0.20, 0.58)`. **That example was wrong.** The face edge at nose height is at about x 0.19 (v 0.45) to 0.245 (v 0.58), so those back vertices would still have left a gap of roughly 0.03 to 0.045. That wrong example was committed in the log as a proposal (commit `db325d2`). It was caught before any fixture code was changed, when the v2 coordinates were checked against the face edge and then against a connectivity test. The reviewer rendered it independently and confirmed it still leaves two pieces.

## v2 (2026-11-27), approved by Ramsi
Ramsi approved the correction: connect the nose triangle to the face by overlapping them, keep v1 and its evidence, and add no automatic gap-filling. The correction fixes the sample drawing, not the reconstruction algorithm.

What changed: only the two back vertices of the nose wedge in the side mask, moved into the face.

| | v1 | v2 |
|---|---|---|
| Nose wedge | `(0.12, 0.45), (0.04, 0.55), (0.16, 0.58)` | `(0.22, 0.45), (0.04, 0.55), (0.27, 0.58)` |
| Front mask | unchanged | unchanged |
| Hash (front then side) | `4bf5bfb0` | `4faaf036` |
| Side mask pixels | 29,311 | 29,491 |
| Side mask pieces (4-connected) | 2: 28,836 and 475 | 1: 29,491 |
| Voxels at 64 x 64 x 64, front and side only | 110,734 | 111,904 |
| Voxel pieces (6-connected) | 2: 108,678 and 2,056 | 1: 111,904 |
| Size (width, height, depth) | 0.77, 1.00, 0.90 | 0.77, 1.00, 0.90 |

The v2 hash was recorded from the first generation of the v2 masks, with no tuning. The only reason for the change is that a nose floating in front of the face does not match the description. Screenshots: v1 in `docs/kiro-workflows/reconstruction-core/task-6/screenshots/head-*.png`, v2 in `v2-head-*.png`. Both versions are in code (`headMasks(1)`, `headMasks(2)`) and tested.

### What v2 does not fix, on purpose
With front and side only, the nose is still as wide as the head at nose height: the side view gives its depth, the front view gives its width, and the strict hull combines them into a wide ledge across the face (visible in `v2-head-iso.png`). That is the two-view ambiguity, not a fixture defect. The voxel page keeps this limitation visible for the head, and it stays on the table for Checkpoints B and C.

## Finding at Checkpoint C (2026-11-27): thin lines at the 96 and 128 grids, caused by v2's ears
Ramsi spotted two thin lines beside the head in the assumed round section, on every exponent, at the 96 and 128 grids and not at 64 (`/compare.html`, top view).

Cause, measured: v2 draws each ear as a separate ellipse that only just touches the head ellipse. At a few rows near the bottom of the ears they do not meet, leaving a gap of one or two pixels in the front mask. Counting front rows where an ear is a separate stretch of pixels from the head: **0 rows at the 64 grid, 1 at 96, 3 at 128**. At 64 a voxel is wider than the gap, so the gap disappears. At 96 and 128 the ear in those rows is its own piece, and the assumed round section shapes it as a thin, full-depth blade (explanation in the DevLog). The strict hull has the same ear slab, hidden inside its boxy outline.

This is a defect in the drawing, the same kind as the v1 nose: shapes placed by numbers and never checked for overlap. Ramsi asked for the drawings to be made in Blender instead. Plan: build the head from overlapping primitives by script in Blender, render exact orthographic front and side silhouettes from that one model, add it as a new fixture next to v2, test it, and report before anything replaces v2.

## Blender head, version 1 (2026-11-27), an experiment next to v2, not a replacement yet
Made in Blender as Ramsi asked (`tools/blender/make-head-fixture.py`); results and pictures in `docs/kiro-workflows/reconstruction-core/checkpoint-c/`. Its front silhouette is one connected piece, but at the 96 and 128 grids one row still splits into ear, head, ear, because the ear's lowest tip hangs outside the skull at that height. Image size from 1024 to 64 px changed the overlap with the true head by about 0.01. v2 stays the app's head fixture until Ramsi decides.
