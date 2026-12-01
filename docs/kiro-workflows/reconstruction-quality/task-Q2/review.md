# Review: Spec 6 Q2, same-camera renders

Verdict: APPROVED. No blockers.

Checked against R3.4 and the fixed decisions, using the diff `ad04893..6d70de8` and the coder's recorded results (nothing re-run).

- Dev-only page: `tools/quality/render/` has its own `vite.config.ts`. The root `vite.config.ts` lists only `index.html` and `compare.html` as inputs. The coder recorded that `npm run build` passed and `dist/` has no render page. Nothing in `src/` imports the page.
- Same camera, framing and lighting: `page.ts` uses fixed orthographic cameras and fixed view directions. Framing comes from the model box `size`, which is the same for every tile of a shape. Lights are attached to the camera. Material and shading are identical except for the reference tile's colour. Candidate name and triangle count are drawn on every tile, and the reference tile shows its source file.
- One sheet per shape and resolution: 12 PNGs, 6 shapes at 64 and 128.
- No app changes: the diff touches only `tools/`, `package.json` scripts and `docs/`. The existing hashes cannot change. `check:deps` reported no new dependency (Playwright, Three.js and Vite were already installed).
- Neutral wording: a grep of the new tool files for AI tool or assistant names found nothing.
- Run vs inspected: the notes list what ran (render data, 12 captures, typecheck, deps, build). They also state that only the torso-128, mug-128 and chair-128 sheets were opened by eye. This matches the required distinction.
- Visible states: the page shows a loading box and a visible error box, and `capture.mjs` exits non-zero on failure. `scratch/` is git-ignored.
- `exportRenderData.test.ts` is outside the root `npm test` include (`src/**`), so it does not slow the normal suite.

Non-blocking observation: nine of the 12 sheets were not inspected. They come from the same code path as the three that were.
