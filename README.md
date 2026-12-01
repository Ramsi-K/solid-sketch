# Solid Sketch

Turn aligned 2D orthographic silhouettes (front, side, top) into a 3D mesh you can inspect in the browser and export to Blender.

Status: early development for the Kiroween 2026 Hackathon (Frankenstein category). Name is provisional.

Controls: every button and message is explained in [docs/controls.md](docs/controls.md).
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
| Path | Purpose |
|---|---|
| `src/input/` | Image import and mask extraction |
| `src/alignment/` | View alignment |
| `src/reconstruction/` | Pure geometry core (visual hull) |
| `src/workers/` | Web Worker wrapper |
| `src/preview/` | 3D viewport |
| `src/export/` | Mesh export |
| `src/ui/` | Interface |
| `public/examples/` | Built-in example silhouettes |
| `tools/` | Repo scripts |
| `docs/` | Docs, Devpost notes, saved Kiro workflow records |
| `.kiro/` | Specs, steering and hooks |
| `.agents/` | Local workflow task records (git-ignored; published copies are in `docs/kiro-workflows/`) |

## License
MIT. See `LICENSE`.
