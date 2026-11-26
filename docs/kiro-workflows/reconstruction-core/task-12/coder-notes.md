# Task 12: Three views by default, Blender examples and the Rounded shapes switch

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file. This is the Checkpoint C revision that Ramsi approved (requirements R3, R5.4, R6.4, R10, R11, R12).

## Done
- `src/reconstruction/views.ts`: `validateViews(input, { twoViewMode })`. Front, side and top are required; the missing-top error names `top` and mentions two-view mode. Two-view mode makes the top view optional (a top view, if given, is still used).
- `src/reconstruction/hull.ts`: `TWO_VIEW_NOTE` became `TWO_VIEW_WARNING`, in `warnings` (first), with the R5.4 wording: too big, narrow parts become strips as deep as the whole object, a top view fixes most of it. `notes` is now empty from the hull.
- 38 test and tool call sites that build views without a top now pass `{ twoViewMode: true }`, changed by a small script that matched brackets rather than a regex. Calls with an explicit top were left as they were.
- `src/reconstruction/blenderData.ts` (new): the data format and helpers with no data imports. `blenderFixtures.ts` keeps the static imports for tests and experiments. `blenderHead.ts` re-exports for the older experiments.
- `src/ui/examples.ts` (new): the example list (Head, Torso, Bottle, Mug, Crate, Chair, Steps, Cube), `loadExample` (Blender data by dynamic `import()`, R11.6), `runExample` (strict hull, or the round section when the switch is on, then the mesh), the switch tooltips. `src/ui/useExample.ts` loads an example and keeps the previous one on screen while the next loads.
- `src/ui/App.tsx` and `src/ui/Compare.tsx` rewritten on top of `examples.ts`: three mask thumbnails (top marked "Not used in two-view mode"), a **Rounded shapes** switch (off by default, exponent 2) and a **Two-view mode** switch drawn as on/off switches with `role="switch"`, the two-view warning, a label when rounding is on, the grid choice for Blender shapes.
- `src/ui/fixtureCatalog.ts` and its test removed (replaced). The hand-placed head v1 and v2 remain in `fixtures.ts`, `head.test.ts` and the fixture log.
- Tests: 5 new in `views.test.ts`, the hull tests now check the warning, `src/ui/examples.test.ts` (6). 184 in total.

## Checks
- `npm test` (184), `npm run typecheck`, `npm run build`.
- **Bundle:** each Blender shape is its own chunk (`blender-head-*.js` 746 KB, 113 KB gzipped; the largest gzipped is the torso at 119 KB; the chair is 4 KB gzipped). `main-*.js` and `compare-*.js` contain no shape data (`groundTruth` appears 0 times in them). The chunks include the ground truth, which the app does not need; it costs download only when a shape is picked.
- **Browser** (Playwright MCP, no console errors or warnings). Torso at 64^3: three views 118,366 voxels; two-view mode 155,062 voxels with the warning; Rounded shapes on 106,230 voxels with the label. Crate: strict hull 262,144 voxels (a full block), rounded 206,592. Both switches report `aria-checked` correctly.
- Screenshots in `screenshots/`. The pair that shows the point: `torso-2b-two-view-mode-top.png` (from above, a full rectangle: the arms became slabs as deep as the body) against `torso-1c-three-views-top.png` (the real outline of the body and arms).

## Problems hit
- **Screenshot size.** The screenshot browser runs at a device pixel ratio of 0.667 (67% zoom), and Ctrl+0 does not reset it. Setting the window to 1000 x 734 gives a 1500 x 1101 CSS layout, which is what the app is designed for; the new screenshots use that. Earlier screenshots taken at "1500 x 1100" in this session were really a 2250-wide layout shown small. This also explains the small chart from Checkpoint C.
- The first scripted browser run failed: `require` is not available in the Playwright MCP's code runner. I made the folder from the shell instead.
- The shell-leak guard fired again during this task; I ran the cleanup myself (30 shells closed).
- Two of my tool calls ran in parallel again (a test run and writing `examples.test.ts`), so I re-ran the tests afterwards.

## Not done here
- Depth control, export button, stale state: task 13.
