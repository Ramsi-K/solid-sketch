# Task 12 review, round 2

Done by a separate reviewer agent after commits `b140a55` and `8cc3886`. Working tree equals `8cc3886` (clean). Browser: Playwright library with installed Chrome (the Playwright MCP was not available), viewport 1500 x 1101, against the dev server on :5173. Verdict: **approved**. No blockers.

## Round 1 blockers

**Blocker 1 (survivable mutation): fixed.** On a `git archive 8cc3886` copy:
- Mutation (g), `loadExample` always loading `blender-head.json`: 2 tests fail ("each Blender button loads its own shape...", "known voxel counts at the 64 grid...").
- Subtler swap of the torso and mug loaders (`src/ui/examples.ts` lines 46 and 48): the same 2 tests fail (`expected [ 'torso', 133032 ] to deeply equal [ 'torso', 118366 ]`).
- Unmutated copy: all 8 tests in `examples.test.ts` pass, so the pinned counts (head 112022, torso 118366, bottle 154044, mug 133032, crate 262144, chair 36416) match what the code produces.

**Blocker 2 (silent load failure): fixed.** In Chrome, with `page.route(/blender-chair\.json/, abort)`, on both `/` and `/compare.html`:
- Pressing Chair shows `role="alert"`: "Could not load chair. Still showing torso. Pick it again to retry." The Chair button is pressed, and on `/` the heading and content stay "Torso". The message names both examples, so the state is not misleading.
- No raw URL, file name or exception text on the page (body text checked for `blender-`, `.json`, `http`, `import`, `fetch`). The technical error goes only to the console.
- Picking Bottle clears the alert. Picking Chair again after Bottle gives "Still showing bottle". Picking Torso after a failed Chair clears it.
- Picking Chair again while still blocked keeps the alert (retries and fails again).
- After `unroute`, picking Chair loads it (heading "Chair" on `/`, 36,416 voxels on `/compare.html`). The retry works in the browser, including the `attempt` path when the id equals the pressed one.
- Delaying `blender-mug.json` by 2.5 s: `role="status"` "Loading mug. Showing chair until it is ready." appears on both pages and clears when the file arrives. This also fixes the round 1 minor finding on `/compare.html`.

Code read: `useExample.ts` keys the error by example id, so it cannot show for a different pick, and clears it when the effect reruns. `LoadStatus.tsx` is used by both pages.

## Data split
- `grep -l groundTruth dist/assets/*` finds nothing. Chunks: crate 26.6 KB, mug 29.6, bottle 29.7, head 33.7, chair 36.5, torso 40.9 KB (0.6 to 5.7 KB gzip); main 4.2 KB, compare 4.1 KB, shared three.js chunk 805 KB (216 KB gzip, unchanged by this task).
- Tests and experiments read the truth: `src/reconstruction/blenderFixtures.ts` imports the six `-truth.json` files into `BLENDER_TRUTH`; `blenderInside` uses `insideFromData(BLENDER_TRUTH[name], ...)`. Only `blenderHead.ts` and `tools/blender-shapes-experiment.test.ts` call it. The app (`src/ui/examples.ts`) imports only the view files.
- Comparing every `blender-<name>.json` at `bb906db` and `8cc3886`: `front`, `side`, `top` (rows and pixels) are byte-identical for all six. Only `version` and the removal of `groundTruth` differ. Each truth file's `groundTruth` and `window` equal the old file's.

## False alarm claim
`npm run experiment:shapes` run once, then the tracked results file restored with `git checkout`. Keyed by shape, image size and grid: 24 rows, 0 differ. Row order does differ from the committed file, as the coder said (`BLENDER_SHAPE_NAMES` order). The claim is correct.

## OBJ face order
`docs/fixtures/blender-head-model.obj` and `blender-torso-model.obj`: the `v` lines are identical (checksum) between `bb906db` and `8cc3886`, and the sorted set of the other lines (faces, 41,156 `f` lines in the head) is identical. The claim is correct.

## Checks
`npm test` 186 passed (12 files); `npm run typecheck` clean; `npm run build` succeeds (only the existing large-chunk warning for the three.js chunk); `npm run check:deps` OK (13 packages).

## Claims in "After review round 1"
All hold: the per-shape and pinned-count tests, `LoadStatus` wording and roles, error clearing, same-example retry, compare-page loading note, data split sizes (27 to 41 KB), the false alarm, the OBJ face-order note. The accepted note (previous masks recomputed once with the new example's grid list while loading) is unchanged and transient; I did not see a wrong result from it.

## Still open from round 1
Nothing blocking. The round 1 transient-recompute note is intentionally left as is.
