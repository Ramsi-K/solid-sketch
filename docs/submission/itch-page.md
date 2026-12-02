# itch.io host page text (Spec 5 task 8a, text part)

Status: text only. Nothing has been uploaded to itch.io and no real-host run has been done. Every item marked "Ramsi decides" is open. Items marked "assumed, Ramsi to confirm" use the bracketed draft answer from `.kiro/specs/submission/requirements.md`, Open questions 1 to 4.

## Decisions for Ramsi

| Decision | Draft used here | Status |
|---|---|---|
| Hosting target (Open question 1) | itch.io only | assumed, Ramsi to confirm |
| itch.io account | not chosen | Ramsi decides |
| Page name and URL slug (Open question 2). The product name is provisional | not chosen. The title below is a placeholder | Ramsi decides |
| Draft or password-protected until the final check (Open question 2) | draft until 3 December, public before submitting | assumed, Ramsi to confirm |
| Publish time | not chosen | Ramsi decides |
| Embed or fullscreen launch (Open question 3) | embed at 1280 x 800, fullscreen launch as the fallback | assumed, Ramsi to confirm |
| `compare.html` in the zip (Open question 4) | left out | assumed, Ramsi to confirm |

## Upload checklist for Ramsi

1. Run `npm run build`, then `npm run itch:build`. It writes `scratch/itch/solid-sketch-itch.zip` (git-ignored). The last recorded zip was 263,732 bytes, 11 files, `index.html` at the root, a worker file in `assets/`, no `compare.html` (`docs/kiro-workflows/submission/task-1/coder-notes.md`).
2. On itch.io, create a new project. Kind of project: HTML. Upload the zip and tick "This file will be played in the browser".
3. Set the embed size to **1280 x 800** (measured, see below). If the page looks clipped on the real host, use the fullscreen launch option instead (assumed, Ramsi to confirm).
4. Keep the page a draft (or password-protected) until the final check.
5. Open the draft in a fresh browser profile with no itch.io login. Follow the judge steps below, including the OBJ download. Record the result. Not yet done; the itch.io frame attributes and the default embed size are not measured.
6. Paste the text below. Fill in the repository and DevLog links after Ramsi decides the repository goes public (Checkpoint H).
7. Set the visibility and publish time (Ramsi decides).

## Embed size (measured, local harness)

Source: `docs/kiro-workflows/submission/task-2/coder-notes.md` and `harness-report.json` (`node tools/itch-harness.mjs` after `npm run itch:build`).

- With the head example built, the page fits the frame with no page scroll at 1280 x 720, 1280 x 800 and 1440 x 900.
- Below 1280 px wide the layout becomes one column about 3,300 px tall, so the frame scrolls vertically.
- Recommended embed: **1280 x 800** (minimum 1280 x 720).
- Not measured: itch.io's default embed size and the real itch.io frame's sandbox attributes. The harness used `sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-popups"`, which is the design's assumption. The OBJ download worked in that frame.

## Page text (copy-ready)

**Title (placeholder, Ramsi decides):** Solid Sketch

**Short description (under 100 characters):** Turn front, side and top silhouettes into a 3D base mesh in your browser.

**Description:**

Solid Sketch turns front, side and top silhouettes into an editable 3D base form in the browser. You export it as an OBJ and refine it in Blender. It builds the strict visual hull of the drawings, so it gives an exterior base mesh and cannot recover hidden shape. There is no AI anywhere in the app, no account and no server.

### Try it in one minute
1. In the top bar, open **Start with an example** and choose **Head**. It loads the front, side and top drawings. It does not build yet.
2. Click **Angular** (blocky strict hull, 64 grid) or **Rounded** (assumed round sections, smooth surface, 128 grid). With all three drawings loaded, a preset builds straight away. You can also click **Build model** after changing any setting.
3. Wait for the status bar to read "Model ready. Inspect it and export." Orbit the model in the viewport, or use the camera icons, **Solid** and **Wireframe**.
4. Click **Download OBJ**. The head files are named `solid-sketch-head-64.obj` (Angular) and `solid-sketch-head-128.obj` (Rounded).
5. In Blender, use File > Import > Wavefront (.obj) with Forward **-Z** and Up **Y**.

(Steps 1 to 5 are copied from the README section "Try it in one minute". On the page, the app is already open, so the README's "Run the app locally" lead-in is not needed.)

Built-in examples: Head, Torso, Bottle, Mug, Crate, Chair, Steps and Cube. You can also load your own front, side and top PNG or JPEG drawings.

### Controls
- **Start with an example**: loads ready-made front, side and top masks.
- **Angular**: Surface Blocks, Rounded shapes off, 64 grid, then builds.
- **Rounded**: Surface Smooth with Rounded shapes on (an assumption about the object, not something the drawings show), 128 grid, then builds.
- **Build model** and **Cancel build**: the build runs in a cancellable worker.
- **Download OBJ**: enabled only when the model matches the current inputs.
- Camera icons, **Solid** and **Wireframe**: inspect the model.
- Selecting a drawing opens its mask and frame controls in the Properties panel.

Every control and message is explained in `docs/controls.md` in the repository.

### Limits
- A silhouette cannot show hidden shape: eye sockets, nostrils, mouth detail or the inside of a cup are not recovered.
- Front and side alone do not say how wide an object is from above. Two-view mode warns about this. With the top view added, the strict hull's extra volume on the six Blender test shapes drops (for example head +36.5% to +15.0%, `docs/kiro-workflows/reconstruction-core/checkpoint-c/shapes-results.json`, 1024 px, 64 grid).
- Rounded shapes is an assumption. It can cut away parts of boxy objects.
- Projects are not saved or reopened by the app.
- Images are limited to 20 MiB and 8192 pixels on either axis.
- The layout is made for a desktop window at least 1280 px wide.
- Only Chrome (Playwright Chromium) has been tested. Other browsers are not claimed.
- The Blender import step was not re-run for the README.

### Privacy
Image files are processed locally in the browser. The app has no upload endpoint and uses no AI service. The built-in examples and app files are loaded from the page's own host. In a local run of the same files, the browser made 105 requests, 0 of them to another origin (`docs/kiro-workflows/submission/task-2/harness-report.json`). This was not measured on itch.io itself, so the page makes no claim about itch.io's own requests.

### Credits and disclosure
- Made for the Kiroween 2026 Hackathon, Frankenstein category: a 2D mask editor, a visual-hull reconstruction core and a 3D viewport and exporter in one workflow.
- Built with Kiro (specs, steering, hooks, subagents). The finished app contains no AI and does not depend on Kiro, MCP servers or Blender.
- Uses React, React DOM and three.js (all MIT). Reused work, including Ramsi's earlier project WordArt Revival, is listed in `docs/submission/licenses.md`.
- Solid Sketch is MIT licensed (`LICENSE`). The name is provisional.
- Repository and DevLog links: to be added after Ramsi decides the repository goes public.

## Cross-check (done when written)

- Judge steps 1 to 5 compared with `README.md` lines 13 to 17: identical wording.
- Embed size, request count and OBJ names compared with `docs/kiro-workflows/submission/task-2/` notes: match.
- Description sentence and limits compared with README "What it is" and the controls paragraph: match.
- Not checked: itch.io's own settings and wording, which may differ from the checklist.
