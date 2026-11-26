# Checkpoint C: Blender head experiment

Ramsi asked for (1) a head made in Blender instead of hand-placed ellipses, tested at the 64, 96 and 128 grids, and (2) a test of small against large image sizes.

## How it was made
- `tools/blender/make-head-fixture.py`, run in Blender 5.2 through the Blender MCP. A head built by script from overlapping primitives (skull, jaw, chin, two ears sunk into the skull, neck, nose cone with its base inside the face). No AI generation, no downloaded assets.
- Front and canonical left-side silhouettes at 1024 x 1024: one orthographic ray per pixel through the same model, same scale in both views.
- The model's true inside intervals on a 256 x 256 raster of columns, used as ground truth.
- Outputs: `src/reconstruction/fixtures-data/blender-head.json` (masks and ground truth), `docs/fixtures/blender-head-model.obj` (the model).
- Smaller images (512, 256, 128, 64 px) are made from the 1024 one by shrinking: a pixel is inside when at least half of the pixels it covers are inside, the way a smaller image file would look.

## Results (`blender-head-results.json`, `npm run experiment:blender-head`)
IoU is the overlap with the true head (1 = identical). "Extra" is reconstructed volume that is not in the true head, as a share of the true head.

| Image px | Grid | Front rows split into pieces | Strict hull IoU / extra | Round section (exp 2) IoU / extra |
|---|---|---|---|---|
| 1024 | 64 | 0 | 0.709 / 41% | 0.889 / 11.7% |
| 1024 | 96 | 1 | 0.711 / 41% | 0.894 / 11.2% |
| 1024 | 128 | 1 | 0.712 / 40% | 0.894 / 11.0% |
| 256 | 128 | 1 | 0.710 / 41% | 0.893 / 11.3% |
| 128 | 128 | 1 | 0.709 / 41% | 0.891 / 11.5% |
| 64 | 64 | 0 | 0.707 / 41% | 0.880 / 12.1% |
| 64 | 128 | 0 | 0.708 / 41% | 0.883 / 11.7% |

Findings:
1. **Image size barely matters** for this head: from 1024 px to 64 px the IoU moves by about 0.01. A minimum image size would not fix the lines. Very small images even hide the split row, because shrinking merges the ear tip into the head.
2. **The clean Blender head splits too.** Its front silhouette is one connected piece, yet at the 96 and 128 grids one height row splits into 3 pieces (ear, head, ear): the lowest tip of each ear hangs just outside the skull's outline at that height, like an earlobe. So the split is real geometry, not only a drawing defect.
3. **Why a split makes a blade** (`slice.png`, one slice seen from above at that row): the true ear tip is a small blob beside the head. The front view knows the ear's width there, but the side view only knows the depth of everything at that height together, which is the whole head. The strict hull fills width times depth, so each ear tip becomes a thin strip running the full depth of the head. The round section draws one oval per front piece, each as deep as the side view says, so each ear tip becomes a thin full-depth oval: the blade. The gap itself stays empty; the blade is the ear tip stretched front to back.
4. **The round section is much closer to the true head overall**: about 0.89 IoU against 0.71 for the strict hull (11% extra volume against 40%).

## Limits of this experiment
- One head, one set of shapes. Numbers for other drawings will differ.
- The ground truth has a few thin streak errors where the ray-interval method misses at overlapping surfaces (visible as white lines inside the true slice in `slice.png`). They are a few columns out of 65,536 and shift the IoU only slightly, but they are not exact.
- Nothing in the app was changed. The Blender head is not in the UI yet.

## Round 2: front, side AND top (Ramsi's decision)
The Blender script now also renders the top view (camera above, back of the head at the image top). Same model, same scale. The experiment runs every image size and grid with two views and with three.

| Image px | Grid | Strict hull, 2 views: IoU / extra | Round section, 2 views | **Strict hull, 3 views** | Round section, 3 views |
|---|---|---|---|---|---|
| 1024 | 64 | 0.709 / 41% | 0.889 / 11.7% | **0.841 / 18.9%** | 0.927 / 7.1% |
| 1024 | 128 | 0.712 / 40% | 0.894 / 11.0% | **0.845 / 18.2%** | 0.931 / 6.6% |
| 256 | 128 | 0.710 / 41% | 0.893 / 11.3% | **0.840 / 19.1%** | 0.929 / 7.0% |
| 64 | 128 | 0.708 / 41% | 0.883 / 11.7% | **0.830 / 19.9%** | 0.911 / 8.1% |

(Full table: `blender-head-results.json`. Missing volume is under 1% everywhere except the 64 px images, 0.4 to 1.8%.)

What it shows:
1. **The top view more than halves the extra volume of the strict hull: 41% down to about 19%.** IoU goes from 0.71 to 0.84, at every image size and grid.
2. **The ear blades shrink a lot but do not vanish** (`slice.png`, purple panel). The top view knows the ear's front-to-back extent, so the strip is now as deep as the ear, not as deep as the head. It cannot know that the ear is smaller at its lowest tip, so a short strip remains.
3. **The head is no longer a rectangle from above but an octagon**: the top view cuts the corners. This is the known limit of three-view silhouettes: three views of a sphere give the shape where three cylinders cross, about 12% bigger than the sphere. Our 18 to 19% extra is in that range for an egg-shaped head with ears.
4. **Rounding would still help**: round section with three views reaches 0.93 IoU and 7% extra. So "we won't need the rounding" is not confirmed by these numbers. It is a question of whether 19% extra (an octagon-ish skull) is acceptable for a base form that the artist refines in Blender.
5. Image size still barely matters.
