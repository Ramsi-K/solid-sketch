# Coder notes: Spec 6 (reconstruction-quality), task Q2
Same-camera renders (R3.4). No file under `src/` changed, so the existing occupancy and mesh hashes are unchanged. No new dependency (Playwright and Three.js were already there).
## What was built
- `tools/quality/exportRenderData.test.ts`: runs the three baseline candidates (S0, strict Blocks, Smooth (distance)) on the six shapes at 64 and 128 with the Q1 code, maps the reference surface (the `-union.obj`, or the original for the crate) into the model frame with Q1's `referenceToModel`, and writes one manifest and one binary mesh per tile to `scratch/quality-renders/` (git-ignored).
- `tools/quality/render/` (dev only): `index.html` + `page.ts` (Three.js page), `vite.config.ts` (its own dev server config), `capture.mjs` (starts that server, drives installed Chrome with Playwright, screenshots `#sheet`).
- Sheet layout per shape and resolution: columns reference, S0, Blocks, Smooth; rows iso, front (from +Z), left side (from +X). Orthographic cameras, framing from the model box (same for every tile of a shape), flat shading, lights attached to the camera so each view is lit alike. Each tile is labelled with its candidate name and triangle count; the page shows its loading state and any error in a visible status box.
- npm scripts: `quality:render-data`, `quality:sheets`.
## Regenerate
```
npm run quality:render-data   # about 30 s, writes scratch/quality-renders
npm run quality:sheets        # about 1 min, writes docs/kiro-workflows/reconstruction-quality/task-Q2/sheets/<shape>-<resolution>.png
```
Later candidates: add them to `CANDIDATES` in the export test; the page draws whatever tiles the manifest lists.
## Run
- `npm run quality:render-data`: passed (12 manifests, 48 meshes).
- `npm run quality:sheets`: 12 PNGs captured (1920 x 1328), no page error.
- `npm run typecheck`: clean. `npm run check:deps`: allowlist OK (13 packages).
- `npm run build`: passed. `dist/` holds only index.html, compare.html, examples and assets; no file from `tools/quality/render` and no render page. (`dist/assets/main-*.js` contains the word "quality" as ordinary app text; the render page is not an input of `vite.config.ts`.)
## Only inspected
- Viewed torso-128, mug-128 and chair-128 PNGs by eye; the other nine sheets were produced by the same code but not opened.
- Not run: `npm test`, e2e, `quality:test` (no `src/` or metric change).
## Limits
- The renders are flat-shaded, so voxel terraces show as they are. They are evidence for a reader, not a score.
- Software WebGL (swiftshader) is forced in capture.mjs; pixels may differ slightly on other machines.
