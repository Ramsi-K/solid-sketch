# Task 12 review (commit bb906db)

Done by a separate reviewer agent after the commit. No tracked file was edited. Browser checks used the Playwright library with installed Chrome (no Playwright MCP in this session), against the dev server on :5173 (working tree = bb906db, `git status` clean). Mutations ran on a `git archive` copy, since deleted.

**Verdict: changes requested.** Two blockers, both small.

## Findings
1. **Blocking. A mutation survives: `loadExample` returning the head for every Blender name** (`src/ui/examples.ts`, `BLENDER_LOADERS[id]()` replaced by `BLENDER_LOADERS.head()`). All 55 tests in views/hull/examples still pass. `examples.test.ts` only checks that each example has width > 0 and reconstructs with three views. Nothing ties a name to its own data. The "known counts" test covers only cube and steps. Fix: assert known counts for the six Blender shapes at 64 (head 112,022; torso 118,366; bottle 154,044; mug 133,032; crate 262,144; chair 36,416, all measured below), or assert distinct mask hashes per name.
2. **Blocking. On `/`, a failed example load is silent and shows the wrong shape.** `src/ui/App.tsx` renders `error` only inside the placeholder, which shows only when `run` is null. With the Chair chunk blocked (Playwright `route.abort`), after Torso had loaded: the Chair button is pressed, the panel still says "Torso" with 118,366 voxels, there is no message and no loading note. After a failure, `useExample` keeps `error` set until the next success, so a retry also shows no "Loading" note (`loading` requires `error === null`). A stale tab after a redeploy (chunk hashes change, old chunk 404) triggers this on a static host. This breaks the "every state visible" rule. Fix: in `App.tsx` show the `error` line whenever it is non-null, and mark the shown content as belonging to the previous example. In `useExample`, clear `error` when `id` changes. `/compare.html` does show "Could not load the example" (verified).
3. **Minor.** `/compare.html` has no loading indicator while a shape loads (only the previous result stays). Verified with a 2.5 s delayed chunk: counts did not change and no message appeared. `/` shows "Loading torso." correctly, and the previous example (Head, 112,022 voxels, 4 canvases) stayed visible.
4. **Note.** The six data chunks are about 96% `groundTruth`, which the app never reads (torso: 854 KB of 895 KB). Shape chunks gzipped: head 112.8, torso 118.6, mug 45.3, bottle 20.0, crate 5.2, chair 4.1 KB. It costs download only when a shape is picked, and it is not edited by hand (R11.1), so stripping at build time is optional.
5. **Note.** While the next example loads, `/` recomputes the previous masks with the new example's grid list (e.g. Head at 128 then Steps gives grid 8 on the head masks for one tick). It is transient and has no lasting effect.

## (1) Acceptance and requirements
| Item | Result | Evidence |
|---|---|---|
| views.ts requires top, two-view mode, error text | met | `views.ts:82-89`, error names `top` and "two-view mode"; `views.test.ts` new block |
| hull warning with R5.4 wording | met | `hull.ts` `TWO_VIEW_WARNING`, first in `warnings`; test checks "too big", "strips", "top view"; `notes` empty |
| Blender shapes on `/` and `/compare.html`, data loaded on pick | met | network log: `blender-torso.json?import` etc. requested only on click; Head is the first-load default and its chunk was not preloaded (modulepreload lists only the shared chunk) |
| Three masks, two-view toggle + warning, Rounded switch off by default, exp 2, R10.3 tooltip | met | `/` shows 3 thumbs, "Not used in two-view mode"; `ROUNDED_DEFAULT_EXPONENT = 2`; tooltip says helps characters/round, cuts away boxy |
| `/compare.html` side by side | met | strict and assumed panels, exponent buttons, shared pose |
| Tests | partly | blocker 1; the rest present and effective (mutation table) |
| Bundle check | met (build output checked by me; no automated test for it) | section 4 |
| Screenshots | met | section 7 |
| R3.1/3.2/3.5, R5.4, R10.2/10.3, R11.1, R11.6, R12.1, R12.2 | met | above |
| R12.3 | partly, as scheduled | two-view toggle, warning, switch, views used: met. Depth control, export button, empty-result message are Task 13 in tasks.md |
| R11.1 "no hand edits" | met | data files unchanged by the commit |

## (2) Call-site rewrite
Every test/tool diff read. `validateViews` without options remains only where a top is supplied (`hull.test.ts:150,151,228`, three-view experiments, `examples.test.ts`).
- (a) Helpers with `...(top ? {top} : {})` (`hull.test.ts hull()`, `obj.test.ts`, `mesh.test.ts`, `section.test.ts`, `extraction-spike.test.ts`) now pass `twoViewMode: true`. A top given is still used (verified in `views.test.ts` "still uses a top view"), so no result changed. It does mean those helpers would not catch a caller that forgot a top. Acceptable, not a blocker.
- (b) Rejection tests: the missing-front and missing-side tests got `twoViewMode: true`. They remain valid because front and side are checked before top (`views.ts`). Missing top is covered by the new tests, and mutations (a) and (b) fail them.
- (c) `blender-head-experiment`, `blender-head-slice` and `blender-shapes-experiment` still compute both: the two-view set has `twoViewMode: true` and the three-view set has top. The experiment output is identical to the committed file (below). `measure-*` and spike tools were two-view before and still are.

## (3) Mutations (copy; targeted run of views, hull, examples tests)
| Mutation | Result |
|---|---|
| a. validateViews ignores missing top | killed (2 tests) |
| b. twoViewMode ignored, always requires top | killed (12) |
| c. warning not added | killed (3) |
| d. warning added with three views | killed (2) |
| e. runExample always uses the section | killed (2) |
| f. runExample drops top even when twoViewMode false (also forced twoViewMode: true) | killed (3) |
| g. loadExample returns head for every name | **survived** (55 pass) |

## (4) Bundle (`npm run build`)
main 4.19 KB (1.71 gz), compare 4.02 KB (1.64 gz), shared vendor chunk named `styles-*.js` 804 KB (216 gz, React and Three.js). `groundTruth` count: 0 in main, compare and shared; 2 in each of the six shape chunks. The one long numeric run in the shared chunk is a Three.js `Uint16Array` table, not shape data. Each shape is its own chunk. The shared chunk holds only the `import()` URLs.

## (5) Browser (`/` at 1500 x 1101, DPR 1)
- Counts at 64: head 112,022; torso 118,366 / two-view 155,062 / rounded 106,230 / both 122,406; bottle 154,044; mug 133,032; crate 262,144 / rounded 206,592; chair 36,416; steps 218; cube 512. Torso 96: 399,650; 128: 950,510. All match the brief.
- Warning only in two-view mode; rounded label only when on; both switches `role=switch`, `aria-checked` flips; Space on a focused switch toggles.
- Camera presets, solid/wireframe, grids work. Compare: counts as above, exponent buttons 4 and 12 give 116,672 and 118,298 on the torso, two-view warning appears.
- Console errors/warnings: none. External requests: none.
- Text: no element under 17px on either page. Switch SVG 52 x 34. Camera icons at least 34px high. Tooltips all follow "Name: short plain action."
- Loading and failure states: blockers 2 and finding 3.

## (6) Other products
Searched `src`, HTML, README, task-12 notes and the spec for product and AI-tool names: none.

## (7) Screenshots
All 10 exist at 1000 x 734 (1500 CSS px). Viewed `torso-1-three-views`, `torso-2-two-view-mode-front` (warning visible, top thumb "Not used", arms as slabs) and `torso-3-rounded-on` (label visible, switch on). They show what their names say. I did not open the other seven, only confirmed they are valid PNGs of the same size.

## (8) Commands (run by me)
- `npm test`: 12 files, 184 passed. `npm run typecheck`: clean. `npm run check:deps`: 13 packages OK. `npm run build`: OK.
- `npm run experiment:shapes`: passed (14 s here, not 3 min). All 24 rows (shape x image x grid) have the same numbers as the committed `shapes-results.json` once timing fields and `when` are ignored. Row order differs. File restored with `git checkout`.

## (9) R1
No `fetch`, XHR, WebSocket or beacon in `src`. The shape data is a same-origin dynamic `import()` of a built chunk; on a static host it is one GET per shape from the same origin, with relative `./assets/` paths, and it needs no service. No AI, no new dependency (allowlist unchanged).

## (10) Coder-notes claims
Verified: 184 tests; 5 new view tests and 6 examples tests; warning first and `notes` empty; chunk sizes (746 KB / 113 KB gz head, torso 119 KB gz, chair 4 KB gz); `groundTruth` 0 in main/compare; counts; `aria-checked`; fixtureCatalog removed. "No console errors" verified. "38 call sites" is plausible from the diff but I did not count. The claims about the screenshot DPR, the Playwright MCP `require` failure and the shell-leak guard cannot be checked from the repo. Not stated in the notes: the silent load failure (blocker 2).
