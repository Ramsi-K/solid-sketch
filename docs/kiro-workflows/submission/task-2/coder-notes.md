# Spec 5 submission task 2: itch embed harness (FEAT-005)

Pre-task HEAD: 2012188e9f122244f64f99609fa8f9da35be0810

## What was added
- `tools/itch-harness.mjs`: serves `scratch/itch/site/` at `/html/12345/` on 127.0.0.1 (random port), serves a second page on another port holding an iframe with `sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-popups"`, and drives the app in the frame with Chrome via `@playwright/test` (already installed). Not part of `npm run e2e`.
- Reduced scope as agreed: one sandbox variant (design variant B); variant C, the negative runs and the 1024x768 requirement are cut. The sandbox list is the design's variant B; it is not measured from the real host (host probe, task 0, is not done).

## Commands run
- `npm run build`, `npm run itch:build` (zip 11 files, unchanged), then `node tools/itch-harness.mjs`.
- Result: all steps PASS, exit 0. Record: `harness-report.json` in this folder (request list, steps, layouts). Screenshot: `harness-layout-1280x800.png`.

## Results (measured)
- Worker loads: every build ran through the worker in the frame (5 examples head, torso, bottle, crate, chair built with default settings).
- Rounded preset on head, then Resolution 64 and 128: `solid-sketch-head-64.obj` 28,884 vertices / 57,764 faces (980 ms click to ready); `solid-sketch-head-128.obj` 116,106 vertices / 232,208 faces (1,977 ms). Label "Rounded field (assumption)". Download works inside the sandboxed frame. Checked: file name, `v` and `f` line counts above zero. Not checked here: counts against the on-screen summary.
- Requests: 105 recorded, 0 outside the two local origins (blob: and data: excluded), all game requests under `/html/12345/`. No console error, page error or failed request. This is a local measurement only. It says nothing about the real host.

## Layout in the frame (head built; no scrolling = page fits the frame)
| Frame | Page scroll size | Scrolls | 3D canvas |
|---|---|---|---|
| 1440x900 | 1440x900 | no | 555x532 |
| 1280x800 | 1280x800 | no | 448x328 |
| 1280x720 | 1280x720 | no | 448x316 |
| 1024x768 | 1024x3299 | yes (vertical) | 970x485 |
| 960x600 | 960x3266 | yes | 906x453 |
| 640x480 | 640x3334 | yes | 586x316 |
No horizontal scroll at any size. The one-screen layout applies from 1280 px wide (CSS breakpoint `@media (max-width: 1279px)` in `src/ui/styles.css`); below it the page is one column about 3,300 px tall and scrolls inside the frame. Build button was inside the frame at every size.

## Recommended embed size (itch page setting)
- 1280 x 720 or larger (1280 x 800 recommended; measured no scroll at both). Below 1280 px wide the frame scrolls vertically.
- Fullscreen: advised, as a fallback for judges whose browser window is narrower than 1280 px (the itch frame size follows the page setting, so a fixed 1280-wide frame needs a window that wide). Assumed, Ramsi to confirm. The itch default embed size was not measured (no host probe), so no claim about it is made.

## Limits
- Harness imitates the frame; the real host was not used. Sandbox attributes are the design's variant B, not measured.
- Pre-existing unrelated: `git status` shows regenerated screenshots under `docs/`; not committed.
