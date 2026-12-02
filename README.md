# Solid Sketch

Turn aligned 2D orthographic silhouettes (front, side, top) into a 3D mesh you can inspect in the browser and export to Blender.

Status: early development for the Kiroween 2026 Hackathon (Frankenstein category). Name is provisional.

Controls: every button and message is explained in [docs/controls.md](docs/controls.md).

## What it is
Solid Sketch turns front, side and top silhouettes into an editable 3D base form in the browser. You export it as an OBJ and refine it in Blender. It builds the strict visual hull of the drawings, so it gives an exterior base mesh and cannot recover hidden shape. There is no AI anywhere in the app, no account and no server.
## Try it in one minute
Run the app locally (see "Run it locally" below), then:
1. In the top bar, open **Start with an example** and choose **Head**. It loads the front, side and top drawings. It does not build yet.
2. Click **Angular** (blocky strict hull, 64 grid) or **Rounded** (assumed round sections, smooth surface, 128 grid). With all three drawings loaded, a preset builds straight away. You can also click **Build model** after changing any setting.
3. Wait for the status bar to read "Model ready. Inspect it and export." Orbit the model in the viewport, or use the camera icons, **Solid** and **Wireframe**.
4. Click **Download OBJ**. The head files are named `solid-sketch-head-64.obj` (Angular) and `solid-sketch-head-128.obj` (Rounded).
5. In Blender, use File > Import > Wavefront (.obj) with Forward **-Z** and Up **Y**.

Steps 1 to 4 were followed in the production build with Playwright (`tools/submission/readme-shots.mjs`). The head downloaded 16,636 vertices and 33,268 faces at Angular, and 116,106 vertices and 232,208 faces at Rounded; the torso downloaded 24,658 vertices and 49,312 faces at Angular, and 170,588 vertices and 341,172 faces at Rounded. The run reported no browser errors. The Blender import step was not re-run for this README.

Built-in examples are Head, Torso, Bottle, Mug, Crate, Chair, Steps and Cube.

| Angular | Rounded |
| ------- | ------- |
| ![Solid Sketch with the head example built with the Angular preset: three drawings on the left, the blocky head in the 3D viewport.](docs/images/readme-head-angular.png) | ![Solid Sketch with the head example built with the Rounded preset: three drawings on the left, the smooth head in the 3D viewport.](docs/images/readme-head-rounded.png) |
| ![Torso example, Angular preset.](docs/images/readme-torso-angular.png) | ![Torso example, Rounded preset.](docs/images/readme-torso-rounded.png) |

The pictures are 1440 by 900 screenshots of the production build, written by `tools/submission/readme-shots.mjs`.
## Run it locally
Run `npm install`, then `npm run dev` and open the address Vite prints. For the production build use `npm run build` and `npx vite preview`.
## Which settings to use
- Boxy or mechanical objects: **Angular** (Surface Blocks, Rounded shapes off).
- Characters and organic shapes: **Rounded** (Surface Smooth, Rounded shapes on). This is an assumption about the object, not something the drawings show.
- Separate arms or legs: also turn on Local depth (an assumption, off by default).

The full list, with defaults and known limits, is in [docs/controls.md](docs/controls.md).
## Licenses and reused work
Solid Sketch is MIT licensed (`LICENSE`). Dependencies and reused work are listed in [docs/submission/licenses.md](docs/submission/licenses.md).
## Use the editor

Run `npm install` and `npm run dev`, then open the local address printed by Vite.

1. Choose an example, or load a PNG/JPEG into Front, Side and Top. Two-view mode permits Front and Side alone, with an ambiguity warning.
2. Check the black mask. Use transparency or background difference, threshold, invert and mirror. For closed line drawings, opt into **Fill enclosed outlines**; it also fills intentional holes.
3. Adjust each blue frame using its pixel fields. **Fit silhouette** crops tightly; **Use full image** keeps common framing. Front and side should describe the same physical height. The top image has the front at its bottom.
4. Choose resolution, optional assumed rounding, smoothing and depth. Click **Build model**. Reconstruction runs in a cancellable worker.
5. Inspect the result and **Download OBJ**. Input changes mark the previous result stale and disable export until rebuilt.
6. In Blender, import the OBJ with Forward **-Z**, Up **Y**.

PNG/JPEG inputs are limited to 20 MiB and 8192 pixels on either axis, with a 2048-pixel working image. Image files are processed locally; no AI service or upload endpoint is used. Built-in examples and app assets are loaded from the serving host. This is an exterior base mesh, not inferred hidden anatomy or an animation-ready character. Background extraction estimates the background from the four corners; complex backgrounds require preparing the drawing first. Projects are not yet saved/reopened by the app.

`compare.html` retains the strict/rounded diagnostic comparison. It uses the existing synchronous example pipeline; the main editor uses the worker.

## What happens without a top view

Front and side alone do not say how wide an object is from above. A narrow part in the front view (an ear) takes the depth of everything at that height from the side view, so the strict hull fills the ear's width times the whole head's depth. The ear becomes a thin strip running front to back.

![One slice of the Blender-made head seen from above: the true head, then the strict hull and a round section from front and side, then the strict hull from front, side and top.](docs/kiro-workflows/reconstruction-core/checkpoint-c/slice.svg)

Ears example: on the test head at the 128 grid, row 55 of the front view splits into 3 pieces (ear, head, ear). Source: `docs/kiro-workflows/reconstruction-core/checkpoint-c/slice.json`. Adding the top view gives the strip the ear's own front-to-back depth, so the strips shrink a lot but a short strip remains.

Extra volume (volume that is not in the true shape) of the strict hull, six test shapes, 1024 px images, 64 grid. "+" is extra, "-" is true volume cut away. Source: `docs/kiro-workflows/reconstruction-core/checkpoint-c/shapes-results.json`.

| Shape  | Front and side | Front, side and top |
| ------ | -------------- | ------------------- |
| head   | +36.5%         | +15.0%              |
| torso  | +53.0%         | +16.8%              |
| bottle | +27.8%         | +4.4% -0.4%         |
| mug    | +49.8%         | +1.6%               |
| crate  | exact          | exact               |
| chair  | exact          | exact               |

![Bar chart of extra and cut-away volume for six shapes: strict hull from front and side, strict hull from three views, and round sections.](docs/kiro-workflows/reconstruction-core/checkpoint-c/shapes-chart.svg)

On the head alone (`docs/kiro-workflows/reconstruction-core/checkpoint-c/blender-head-results.json`, 1024 px, 64 grid), the top view takes the strict hull from IoU 0.709 and 41% extra to IoU 0.841 and 18.9% extra. Image size from 1024 px down to 64 px moves the two-view strict hull IoU by about 0.01 (0.707 to 0.716) and the three-view strict hull IoU by about 0.02 (0.828 to 0.850).

Limits of these numbers, as recorded in `docs/kiro-workflows/reconstruction-core/checkpoint-c/README.md`:

- One set of six shapes made of primitives in Blender. Real artwork will differ.
- A strict hull cannot be smaller than the real object, so the small "-" value in the strict-hull column (bottle) is measurement error.
- The 128-grid chair numbers are not reliable and are not used.

That is why two-view mode shows a warning. A visual hull cannot recover hidden concavities or internal detail.

## When Rounded shapes helps and when it hurts

Rounded shapes is an assumption about the object, not something the drawings show. The app labels such a result "assumed round section" and keeps it apart from the strict hull. It is off by default.

Measured with front, side and top views, 1024 px images, 64 grid, using the round-section experiment with exponent 2 (`docs/kiro-workflows/reconstruction-core/checkpoint-c/shapes-results.json`, column `threeRound2`). This experiment is not the shipped Rounded field; the shipped setting was not re-measured for this README.

| Shape  | Strict hull | Rounded (experiment) |
| ------ | ----------- | -------------------- |
| head   | +15.0%      | +3.7% -0.7%          |
| torso  | +16.8%      | +5.7% -0.9%          |
| bottle | +4.4% -0.4% | +0.8% -0.6%          |
| mug    | +1.6%       | +1.4% -1.9%          |
| crate  | exact       | -21.2%               |
| chair  | exact       | -19.3%               |

- It helps organic shapes made of rounded parts (head, torso) and helps the bottle a little.
- It is neutral to slightly worse on the mug: it shaves the handle.
- It cuts away about a fifth of a crate and of a chair, which the strict hull rebuilds exactly. Leave it off for boxy objects.

## Validate

- `npm test`, `npm run build`, `npm run check:deps`, `npm run check:kiro`.
- Serve the production build with `node node_modules/vite/bin/vite.js preview --port 4175` and run `node tools/studio-smoke.mjs` (installed Chrome required). Set `STUDIO_URL` if using another address.
- `tools/studio-blender-check.py` checks the browser-downloaded `scratch/studio-check/head.obj` in a separate background Blender process. It does not modify the open Blender scene.

## Goal

Load front/side/top drawings, align them, reconstruct a coarse voxel visual hull, preview it, and export a mesh to color in Blender.

## Principles

- Runs locally in the browser. No server, no login.
- No AI anywhere in the runtime pipeline.
- Visual hulls approximate shape from silhouettes. Hidden concavities cannot be recovered.

## Repository layout

| Path                  | Purpose                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------- |
| `src/input/`          | Image import and mask extraction                                                          |
| `src/alignment/`      | View alignment                                                                            |
| `src/reconstruction/` | Pure geometry core (visual hull)                                                          |
| `src/workers/`        | Web Worker wrapper                                                                        |
| `src/preview/`        | 3D viewport                                                                               |
| `src/export/`         | Mesh export                                                                               |
| `src/ui/`             | Interface                                                                                 |
| `public/examples/`    | Built-in example silhouettes                                                              |
| `tools/`              | Repo scripts                                                                              |
| `docs/`               | Docs, Devpost notes, saved Kiro workflow records                                          |
| `.kiro/`              | Specs, steering and hooks                                                                 |
| `.agents/`            | Local workflow task records (git-ignored; published copies are in `docs/kiro-workflows/`) |

## License

MIT. See `LICENSE`.
