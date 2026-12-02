# Demo video plan (Spec 5 task 11, FEAT-011)

Status: plan only. Nothing is recorded. The dry run has not been done, so the timings below are planned, not measured. Recording, narration, editing and upload are Ramsi's (see "Ramsi decides").

Rules used: the video is under 3:00 and the plan ends at 2:50, a 10-second margin (`.kiro/specs/submission/requirements.md` R13.1). Only the built-in examples are used (Head, Torso, Crate). Importing your own drawings is not shown, because the custom drawing test is deferred. Captions are at most 2.5 words per second of the shot (R13.5). Every quoted label below is a real label in `src/ui/` (checked against `src/ui/Studio.tsx`, `src/ui/viewControls.tsx` and `src/ui/examples.ts`).

## Shot list

| # | Start | End | Seconds | On screen | Click path (real labels) | Caption | Words | Cap (2.5 w/s) |
|---|---|---|---|---|---|---|---|---|
| 1 | 0:00 | 0:10 | 10 | Title card made of a square, a line and text: "Solid Sketch" | none | Three drawings in, a mesh for Blender out. | 8 | 25 |
| 2 | 0:10 | 0:30 | 20 | The app, empty. Head example loads, three masks appear, build runs, "Model ready. Inspect it and export." | Top bar, **Start with an example** menu, choose **Head**. Click **Angular**. | One click loads an example. Angular builds the strict hull in a worker. | 13 | 50 |
| 3 | 0:30 | 0:48 | 18 | Orbit the model by dragging. Camera icons, then wireframe. | Drag in the viewport. Viewport toolbar: **Left side**, **Top**, **Isometric**, **Wireframe**, then **Solid**. | Inspect it from any side, solid or wireframe. | 8 | 45 |
| 4 | 0:48 | 1:08 | 20 | Same head with the rounded surface. The note "Rounded field surface (assumption)" is visible in the Build section. | Top bar, **Rounded**. Wait for "Model ready. Inspect it and export." | Rounded assumes oval slices. It is an assumption, so it is a choice. | 12 | 50 |
| 5 | 1:08 | 1:30 | 22 | Torso. Built with three views, then **Two-view mode** switched on, the warning shown, built again. | **Start with an example**, **Torso**. **Angular**. Build section, switch **Two-view mode**. **Build model**. | Without a top view, narrow parts take the whole depth. | 10 | 55 |
| 6 | 1:30 | 1:48 | 18 | Crate. Angular keeps the box. Rounded cuts the corners away. | **Start with an example**, **Crate**. **Angular**, then **Rounded**. | On a box, rounding cuts away real shape. | 8 | 45 |
| 7 | 1:48 | 2:18 | 30 | Back to Head, Angular, then **Download OBJ**. The status bar reads "OBJ downloaded. In Blender import with Forward -Z, Up Y." Blender: import dialog with Forward -Z and Up Y, then orbit the mesh. | **Start with an example**, **Head**. **Angular**. **Download OBJ** (file `solid-sketch-head-64.obj`). In Blender: File > Import > Wavefront (.obj), Forward **-Z**, Up **Y**. | Export the OBJ. Import with Forward minus Z, Up Y, then refine in Blender. | 14 | 75 |
| 8 | 2:18 | 2:42 | 24 | Kiro segment: the `.kiro/specs/`, `.kiro/steering/` and `.kiro/hooks/` folders, a property-test run, a reviewer verdict file from `docs/kiro-workflows/`. | None in the app. Open the folders in the editor. Run `npm test` (or show a saved run). | Built with Kiro: specs, steering, hooks and property tests. | 10 | 60 |
| 9 | 2:42 | 2:50 | 8 | End card: app address and repository address. | none | (no caption) | 0 | 20 |

Arithmetic: 10 + 20 + 18 + 20 + 22 + 18 + 30 + 24 + 8 = 170 seconds = 2:50. The start of each shot is the end of the one before (0:10, 0:30, 0:48, 1:08, 1:30, 1:48, 2:18, 2:42, 2:50), so there is no gap and no overlap. 170 s is under 180 s with a 10-second margin. If the real run is longer, cut shot 3 or 6 first.

Drafting notes:
- Shot 2: examples only load. "Angular" builds straight away when all three drawings are loaded (`docs/controls.md`, presets; covered by e2e `preset Angular: label, views, settings and file name`).
- Shot 4: the assumption note is covered by `rounded field path (Q6)` in `e2e/studio.spec.ts`. Rounded builds at 128, so allow longer; cut the wait in editing if needed.
- Shot 5: the warning text is "Without a top view, narrow features may extend through the object's depth." (`src/ui/Studio.tsx`). Changing a switch marks the model out of date and disables **Download OBJ** until **Build model** is pressed (e2e `out of date: a changed control blocks Download OBJ until the model is rebuilt`). The e2e `views: side camera, swap, clear, two-view mode` covers the switch.
- Shot 7: the file name and status text are covered by e2e `preset Angular: label, views, settings and file name`. The Blender import settings are in `README.md` and `docs/controls.md`.
- Shot 8: only show folders and files that exist. Do not show private paths or user names (see the preparation list).
- Not in the plan: importing your own drawings (deferred), GLB, vertex colors, anything not shipped.

## Click-path check
Not yet followed by hand in the built app. Coverage by existing e2e tests is cited per shot above (`e2e/presets.spec.ts`, `e2e/studio.spec.ts`, `e2e/build-states.spec.ts`). The first dry run is Ramsi's or a later task; until then every timing is a plan.

## Preparation list (before recording)
- Browser zoom 100%, window 1280 x 800 (the measured embed size, `docs/submission/itch-page.md`).
- Examples chosen from the menu, so no files are needed. No folder paths, user names or notifications on screen. Close other tabs. Turn on do-not-disturb.
- Cursor easy to see. Audio level checked if there is a voice-over.
- Blender open with an empty scene, ready for File > Import > Wavefront (.obj).
- Address bar shows the real host URL only after the page is published. Before that, the local address is rehearsal only and is not shown in a published video.
- No music, stock footage or generated images. Only the app, text and title cards made of squares, lines and text. The only other product shown is Blender (the export target), plus Kiro.

## Verification list (after upload)
- Open the video in a logged-out browser: it is public.
- Read the duration on the video page: under 3:00.
- Captions are on.
- The video link is added to the Devpost form and to `docs/submission/links.json` if that file exists.

## Take log
| Date | Take | Who | Issue |
|---|---|---|---|
| | | | |

## Ramsi decides
| Decision | Draft used here | Status |
|---|---|---|
| Voice-over or captions only | captions column works as both | Ramsi decides |
| Who records and narrates, language, editing tool, recording resolution | not chosen | Ramsi decides |
| Target length | 2:50 planned, hard limit under 3:00 | assumed, Ramsi to confirm |
| Real host URL in the address bar | the itch.io page, once published | assumed, Ramsi to confirm |
| Whether to show shot 8 in the editor or as a title card | editor | Ramsi decides |
| Captions file | made in her editing tool from the Caption column | Ramsi decides |
