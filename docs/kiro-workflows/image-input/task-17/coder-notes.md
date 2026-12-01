# image-input task 17: empty image crashes the editor

## Reproduction
Load the `head` example, then import an opaque all-white 96x96 PNG into Front. In `Studio.tsx` `upload` -> `onDone`, `tightFrame` on an empty mask returns `w = h = -width` (x1 = -1), and the compatibility check then throws on the negative frame.

## Regression test (written first)
`e2e/studio.spec.ts`: "an all-white image in Front keeps the editor visible and shows the empty silhouette message" (helper `whitePng` in `e2e/png.ts`). It asserts the empty silhouette message, a visible Build button and Front input, and no page errors.

**Failing before the fix:** `npx playwright test -g "all-white"` against the unfixed build: 1 failed (message "Empty silhouette in the front view..." not found).

## Fix (`src/ui/Studio.tsx`)
- Import detects an empty mask before `tightFrame`; uses the whole image as the frame, sets the existing empty silhouette message, keeps the slot so the threshold and Invert controls stay reachable.
- `bandsByView` and `CompatPanel` skip the compatibility check while any loaded view has an empty mask.

## Ran
- `npm run typecheck`: clean. `npm run build`: ok.
- `npx playwright test -g "all-white"` after fix: 1 passed.
- `npx vitest run src/input src/alignment src/ui`: 14 files, 99 tests passed.
- Not run: the property test idea (no new unit surface), full e2e, `check:deps`.
