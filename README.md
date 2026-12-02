# Solid Sketch

Draw it from three sides, get a 3D model. Front, side and top views in, OBJ out, ready for Blender.

**Try it:** https://ramsi-k.itch.io/solid-sketch (runs in your browser, no account)

![The Rounded torso turning in the Solid Sketch viewer.](docs/images/itch/turntable-torso.gif)

Ever drawn a character from the front, the side and the top, and wished it would just stand up?

Solid Sketch is a 3D base-mesh maker for artists and game devs. Drop in three drawings of the same thing (front, side and top), line them up, and press Build. You get a solid 3D shape that matches all three views. Download it as an OBJ, open it in Blender, and sculpt, colour and finish it there.

**No AI anywhere.** Solid Sketch uses classic geometry and image processing. Every shape comes from your drawings and nothing else, so the same drawings always give the same model. Everything runs in your browser: no account, no uploads, no server.

Built with Kiro for the Kiroween 2026 hackathon, Frankenstein category: a 2D mask editor, a 3D reconstruction engine and a 3D viewer and exporter stitched into one tool.

## Try it in one minute

1. Open **Start with an example** and choose **Head**. It loads the front, side and top drawings.
2. Click **Angular** (blocky, 64 grid) or **Rounded** (smooth, 128 grid). The model builds straight away.
3. Orbit the model with the mouse, or use the camera buttons above the viewer, **Solid** and **Wireframe**.
4. Click **Download OBJ**. You get `solid-sketch-head-64.obj` or `solid-sketch-head-128.obj`.
5. In Blender: File > Import > Wavefront (.obj), Forward **-Z**, Up **Y**.

Other built-in examples: Torso, Bottle, Mug, Crate, Chair, Steps and Cube. To try your own art, load PNG or JPEG drawings into the Front, Side and Top panels. Sample head drawings are in `docs/samples/`.

![Angular and Rounded on the same head drawings.](docs/images/itch/angular-rounded.gif)

| Angular                                                                                                                          | Rounded                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![Head example, Angular preset: three drawings on the left, the blocky head in the viewer.](docs/images/readme-head-angular.png) | ![Head example, Rounded preset: the smooth head in the viewer.](docs/images/readme-head-rounded.png) |
| ![Torso example, Angular preset.](docs/images/readme-torso-angular.png)                                                          | ![Torso example, Rounded preset.](docs/images/readme-torso-rounded.png)                              |

## What you can do

- **Two looks in one click:** Angular for crisp blocky shapes and pixel-style models, Rounded for characters and organic shapes.
- **Clean up each drawing:** mask from transparency or from the background colour, threshold, invert, pick the background, fill enclosed outlines, remove stray specks, flip, mirror and rotate.
- **Upscale small drawings** so slanted edges come out smooth, or keep it off for pixel art.
- **Line up the views:** drag the frame on each drawing, lock its shape, match the side to the front height, with a guide grid across all three.
- **See when your views disagree:** a check marks the rows where front, side and top don't line up.
- **Fine-tune the shape:** Blocks or Smooth surface, Rounded shapes, Local depth for separate arms and legs, Depth, Smoothing, and resolution up to 128 cubed.
- **Inspect and export:** front, side, top and angled views, solid or wireframe, and an OBJ of exactly what you see.

Every button, default and message is explained in [docs/controls.md](docs/controls.md).

## Which settings to use

- **Boxy or mechanical objects:** Angular (Surface Blocks, Rounded shapes off). This is the strict hull, exactly what the drawings agree on.
- **Characters and organic shapes:** Rounded (Surface Smooth, Rounded shapes on). Each slice is assumed to be an oval. That is an assumption, not something the drawings show.
- **Separate arms or legs:** also turn on Local depth (an assumption, off by default). Arms can come out slightly thinner than drawn.
- **Faster previews:** lower the resolution; raise it again for the final export.

## How it works

1. **Masks.** Each drawing becomes a black-and-white silhouette (image thresholding, optional bilinear upscaling, flood fill for enclosed outlines, connected-component speck removal).
2. **Visual hull.** The model space is a grid of voxels. A voxel is kept only if it falls inside all three silhouettes at once. This is the strict hull: the largest shape that matches every view.
3. **Surface.** Blocks shows the voxel faces. Smooth follows the silhouette edges with signed distance fields.
4. **Rounded.** Each horizontal slice is assumed to be an oval fitted to the front and side widths, built as a continuous field, smoothed with a Gaussian filter and turned into a mesh with marching cubes.
5. **Export.** The mesh is written as an OBJ in model units, height 1, axes matching Blender's importer at Forward -Z, Up Y.

The same inputs always give the same mesh, byte for byte. All of it runs in a Web Worker in your browser.

## Good to know

Silhouettes show the outside of a shape. Eye sockets, nostrils, mouths and the inside of a cup can't be seen from outside, so they need sculpting in Blender. That is what the base mesh is for.

### Why the third drawing matters

Front and side alone do not say how wide an object is from above. A narrow part in the front view (an ear) takes the depth of everything at that height from the side view, so the ear becomes a thin strip running front to back. The top view fixes most of it.

![One slice of the test head seen from above: the true head, the strict hull and a round section from front and side, then the strict hull from front, side and top.](docs/kiro-workflows/reconstruction-core/checkpoint-c/slice.svg)

Extra volume of the strict hull (volume that is not in the true shape) on six test shapes made in Blender, 1024 px images, 64 grid. "+" is extra, "-" is true volume cut away. Source: `docs/kiro-workflows/reconstruction-core/checkpoint-c/shapes-results.json`.

| Shape  | Front and side | Front, side and top |
| ------ | -------------- | ------------------- |
| head   | +36.5%         | +15.0%              |
| torso  | +53.0%         | +16.8%              |
| bottle | +27.8%         | +4.4% -0.4%         |
| mug    | +49.8%         | +1.6%               |
| crate  | exact          | exact               |
| chair  | exact          | exact               |

That is why front and side alone is a separate two-view mode with a warning.

### When rounding helps and when it hurts

Rounding with Blocks (exponent 2 oval sections, same test shapes and settings, column `threeRound2` in the same file):

| Shape  | Strict hull | Rounded shapes |
| ------ | ----------- | -------------- |
| head   | +15.0%      | +3.7% -0.7%    |
| torso  | +16.8%      | +5.7% -0.9%    |
| bottle | +4.4% -0.4% | +0.8% -0.6%    |
| mug    | +1.6%       | +1.4% -1.9%    |
| crate  | exact       | -21.2%         |
| chair  | exact       | -19.3%         |

Rounding helps rounded, organic shapes and cuts away about a fifth of a crate or a chair, which the strict hull rebuilds exactly. Use Angular for boxy objects.

The smooth Rounded surface was measured against the Blender reference surfaces at the 128 grid (95th percentile of the angle between the mesh's surface direction and the reference, lower is smoother and closer; `docs/kiro-workflows/reconstruction-quality/task-Q5/results-s4.json`):

| Shape  | Old rounding (Blocks + Smoothing Medium) | Rounded preset |
| ------ | ---------------------------------------- | -------------- |
| torso  | 60.5°                                    | 34.9°          |
| head   | 47.3°                                    | 26.8°          |
| bottle | 29.7°                                    | 15.2°          |
| mug    | 42.1°                                    | 30.0°          |

These are six shapes made of primitives in Blender. Real artwork will differ.

## Built with Kiro

The whole project was planned, built and checked with Kiro:

- **Specs** in `.kiro/specs/`: reconstruction core, image input, app, shape options, submission, reconstruction quality and the workspace layout, each with requirements, design and tasks.
- **Steering** in `.kiro/steering/`: product rules (no runtime AI), the geometry conventions, UI and DevLog rules.
- **Hooks** in `.kiro/hooks/`: run affected tests on save, guard against leaked shells, keep `.kiro/` committed, and remind a DevLog entry after each task.
- **Workflows:** every task was implemented by one Kiro agent and reviewed by another. The records (coder notes, reviews, verdicts, screenshots) are in `docs/kiro-workflows/`.
- **MCP servers:** Playwright for browser checks and screenshots, Blender for building the test shapes and checking exported OBJs.
- **Property tests** with fast-check over generated masks, grids and meshes, plus browser tests with Playwright.

The full story, including what went wrong, is in [DEVLOG.md](DEVLOG.md).

## Run it locally

```
npm install
npm run dev
```

Open the address Vite prints. Production build: `npm run build`, then `npx vite preview`. The itch.io zip: `npm run itch:build` (writes `scratch/itch/solid-sketch-itch.zip`).

Checks: `npm test`, `npm run typecheck`, `npm run e2e`, `npm run check:deps` (dependency allowlist), `npm run check:kiro`.

`compare.html` (local builds only) shows the strict hull and the round sections side by side for the built-in examples.

## Repository layout

| Path                  | Purpose                                              |
| --------------------- | ---------------------------------------------------- |
| `src/input/`          | Image import and mask extraction                     |
| `src/alignment/`      | View alignment                                       |
| `src/reconstruction/` | Pure geometry core (visual hull, fields, meshes)     |
| `src/workers/`        | Web Worker build                                     |
| `src/export/`         | OBJ export                                           |
| `src/ui/`             | Interface                                            |
| `tools/`              | Repo scripts, checks, Blender scripts                |
| `docs/`               | Controls guide, Devpost notes, Kiro workflow records |
| `.kiro/`              | Specs, steering and hooks                            |

## Credits and license

3D viewer: three.js (MIT). Interface: React (MIT). Dependencies and reused work: [docs/submission/licenses.md](docs/submission/licenses.md).

Solid Sketch is MIT licensed. See `LICENSE`.
