# Devpost text (draft)

Category: Frankenstein. Status: draft written 2026-12-04 from the repo at commit `cc50e2b`. Ramsi to read, edit and paste. Field mapping is in `docs/devpost/fields.md`. Every Kiro claim below cites a path that exists in the repo.

## What it does

Solid Sketch turns reference silhouettes (front, side and top drawings) into an editable 3D base form in the browser. You load a built-in example or your own PNG images, check the masks and frames, build the model, look at it in the 3D viewport, and download an OBJ for Blender. Everything runs on your device: there is no server and no login. The finished app uses no AI, no models and no generated art.

Frankenstein fit: three parts that were built separately are joined into one workflow. A 2D mask editor (`src/input/`, `src/alignment/`), a volumetric reconstruction core that keeps a voxel only when every drawing marks it inside (`src/reconstruction/`, run in a Web Worker from `src/workers/`), and a 3D viewport and OBJ exporter (`src/preview/`, `src/export/`).

Limits, stated plainly: a silhouette cannot show hidden concavities or internal detail such as eye sockets, so the result is a base form, not a finished model. With front and side only, the cross-section is not determined, so two-view mode shows a warning. The Rounded button is an artist-chosen shape assumption, labeled as such, and is separate from the strict hull. Numbers for both are in the README sections "What happens without a top view" and "When Rounded shapes helps and when it hurts".

## What judges can do

The five judge steps are in `README.md` (lines 13 to 17) and in `docs/submission/itch-page.md`. The hosted URL is not set yet (Ramsi to add after upload). Licenses and reused work: `docs/submission/licenses.md`.

## How it was built with Kiro

- **Specs.** Seven specs under `.kiro/specs/`: `reconstruction-core`, `image-input`, `reconstruction-quality`, `shape-options`, `app`, `ui-layout`, `submission`. Each has `requirements.md` (EARS), most have `design.md`, and all have `tasks.md`. Task status at commit `cc50e2b`, counted from the `- [x]`, `- [-]` and `- [ ]` markers: reconstruction-core 13 done, 2 partly; image-input 22 done, 3 partly; reconstruction-quality 10 done; shape-options 6 done, 8 partly, 1 open; ui-layout 6 done; app 4 done, 7 partly, 4 open; submission 0 done, 7 partly, 10 open. Some specs were not finished as written; see "Challenges".
- **Steering.** Seven files in `.kiro/steering/`: `design.md`, `devlog.md`, `product.md`, `reconstruction.md`, `specs.md`, `structure.md`, `tech.md`. They hold the no-runtime-AI rule, the axis and sampling conventions, the 17 px text and 34 px icon sizes, and the folder layout.
- **Hooks.** Four in `.kiro/hooks/`: `devlog-after-task.json` (DevLog entry after each spec task), `guard-kiro-not-ignored.json` (runs `tools/check-kiro-not-ignored.mjs` when `.gitignore` is saved), `shell-leak-warning.json` (counts leaked Git Bash shells at session start, cleanup in `tools/reap-shells.mjs`), `test-on-save.json` (runs `tools/run-tests-on-save.mjs` for geometry code). The shell guard fired several times and blocked work at 28 shells (`DEVLOG.md`, Blender-check entry); `npm run reap-shells` closed 31.
- **MCP servers.** Blender MCP: imported the app's OBJ files into Blender 5.2.3 LTS and measured them (`docs/kiro-workflows/reconstruction-core/blender-check/results.json`), and made the test shapes (`tools/blender/make-shape-fixtures.py`, `tools/blender/make-reference-union.py`, `docs/kiro-workflows/reconstruction-core/checkpoint-c/`). Playwright MCP: browser checks and screenshots (`docs/kiro-workflows/reconstruction-core/task-6/`, `docs/kiro-workflows/reconstruction-core/task-11/`). Context7 MCP was set up and not used. One later Blender run used the headless command line because the Blender MCP server was not reachable (`DEVLOG.md`, reconstruction-quality entry).
- **Property tests.** 95 lines containing `fc.assert` under `src/` (counted with grep), for example `src/input/*.test.ts` and `src/alignment/*.test.ts`. Every requirement in the specs lists a property-test idea (`.kiro/steering/specs.md`).
- **Browser end-to-end runs.** `e2e/studio.spec.ts`, `e2e/presets.spec.ts`, `e2e/build-states.spec.ts`, run on the production build.
- **Agents and workflows.** A coder subagent and a separate reviewer subagent per task. Their notes, reviews and verdicts are saved in `docs/kiro-workflows/<spec>/task-N/` (`coder-notes.md`, `review.md`, `review.json`). Example: `docs/kiro-workflows/submission/task-6/review.json`.
- **DevLog.** `DEVLOG.md` (newest entry first), one entry per task with the Kiro features used and the limits.
- **Powers and autopilot or vibe sessions:** unused, as far as the DevLog records.

## Challenges

- **The first review said no.** On reconstruction-core task 11 the reviewer blocked because 9 of 12 required screenshots were missing (`docs/kiro-workflows/reconstruction-core/task-11/coder-notes.md`, `review-round-1.md`, `review-round-2.md`). They were added in one scripted run and the second review passed.
- **Batching reviews.** Kiro tried to skip per-task reviews to save credits and was stopped; the admission is in `DEVLOG.md` ("Correction, and an admission").
- **Credits ran out.** About 120 credits went to drafting specs 2 to 5 (Ramsi's report, `DEVLOG.md`). With 6 left, Ramsi finished the build herself (`docs/kiro-workflows/studio-integration/implementation.md`), so specs 2 to 5 were not implemented as written and some tasks are marked partly done.
- **Windows shell leaks** from long agent sessions, handled by the hook and `tools/reap-shells.mjs`.
- **Honest limits.** No upload to the real host, no real-host run, and no custom-drawing test have been done; the itch embed was only rehearsed locally with `tools/itch-harness.mjs` (`docs/kiro-workflows/submission/task-2/harness-report.json`: 105 requests, 0 outside the local origins).

## What is next

Out of scope for this submission: GLB export, smoothing, vertex colors projected from the drawings, revolve from one profile, hollow shapes (`docs/ideas.md`). The custom-drawing test is deferred.
