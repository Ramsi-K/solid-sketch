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

## Round 3: six shapes. Is rounding only good for heads?
Ramsi asked whether rounding helps only heads. `tools/blender/make-shape-fixtures.py` (it replaces `make-head-fixture.py`; the head is built with the same parts and window, and its silhouettes came out pixel-identical) builds six shapes, each from overlapping primitives in its own Blender scene, and renders front, side and top views plus the true shape:

| Shape | Kind | Why it is in the set |
|---|---|---|
| head | organic | the original case |
| torso | organic, a character with arms beside the body | the "ear problem" at large scale |
| bottle | round, upright | round slices with no gaps |
| mug | round with a handle | a hole the side view shows |
| crate | a box | hard surface, the hull should be exact |
| chair | hard surface with legs | thin parts and empty space under the seat |

Results (`shapes-results.json`, `npm run experiment:shapes`; chart `shapes-chart.svg` and `shapes-chart.png`). 1024 px images, 64 grid. "+" is extra volume not in the true shape, "-" is true volume that was cut away.

| Shape | Strict hull, front + side | **Strict hull, 3 views** | Round section, 3 views, exponent 2 | Round section, 3 views, exponent 4 |
|---|---|---|---|---|
| head | +36.5% | **+15.0%** | +3.7% -0.7% | +12.6% |
| torso | +53.0% | **+16.8%** | +5.7% -0.9% | +15.1% |
| bottle | +27.8% | **+4.4% -0.4%** | +0.8% -0.6% | +3.5% -0.4% |
| mug | +49.8% | **+1.6%** | +1.4% -1.9% | +1.6% |
| crate | exact | **exact** | -21.2% | -7.1% |
| chair | exact | **exact** | -19.3% | -6.1% |

What it shows:
1. **The top view is the big win for every shape that is not already exact**: head 36.5% to 15%, torso 53% to 17%, bottle 28% to 4%, mug 50% to 1.6%.
2. **Rounding helps organic shapes made of rounded parts** (head 15% to 3.7%, torso 17% to 5.7%), helps the bottle a little, is neutral to slightly worse on the mug (it shaves the handle: -1.9%), and **damages hard-surface shapes badly**: it cuts away about a fifth of the crate and of the chair, which the strict hull reconstructs exactly.
3. So rounding is an assumption about the kind of object. It belongs behind a switch for rounded shapes, off by default. This matches Ramsi's expectation.
4. The chair's empty space under the seat is reconstructed correctly here because the legs are at the corners and the front and side views both see through between them. A chair with a central pedestal or a solid skirt would not be.

Measurement notes, honestly:
- **Error floor.** A strict hull can never be smaller than the real object, so any "missing" volume in a strict-hull column is measurement error. At the 64 grid it is 0 to 0.4% (fine). At the 128 grid the chair shows 7% "missing" for the strict hull: the ground-truth raster (256 columns over the whole window) is coarser than the voxels on the chair's thin legs and seat. The 128-grid chair numbers are not reliable; the 64-grid ones are used above.
- **The head's numbers moved** from round 2 (three-view strict hull +18.5% to +15.0%) because this run fixed the streak errors in the ground truth (a ray could hit the same surface twice; such hits are now merged). The conclusion is unchanged.
- One set of six shapes, made of primitives. Real artwork will differ.
- The PNG chart is rendered at two thirds of its size inside the image because the browser used for screenshots runs at 67% zoom. The SVG is the clean source.
