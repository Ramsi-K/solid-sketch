# Task 9b coder notes: Upscale toggle (R12.6, R12.7)

## Changes
- `src/input/image.ts`: `decodeImage` now returns the source pixels (downscale cap only). New pure `workingPixels(source, upscale)`: off returns the source untouched (no interpolation); on applies the task 9 enlargement (`enlargeSize`, `enlargeBilinear`).
- `src/ui/state/upscale.ts`: `changeUpscale(current, value, revision)`. The revision moves only when the value changes.
- `src/ui/Studio.tsx`: "Upscale" switch (default off, exact tooltip) beside Overlay grid. Toggling rebuilds every loaded slot's pixels and mask from `slot.source`, scales the frame by the size ratio, and calls `invalidate()` so the result shows Out of date. New uploads read the current value through a ref.
- Minor finding (task 9): "Small drawing" warning now measures the silhouette in source pixels (`tightSmall(mask, source)`).
- Minor finding (task 10): Surface tooltip shortened to "Surface: blocks keep the grid, smooth follows edges."
- Tests: `src/input/upscaleToggle.test.ts` (off equals pre-task-9 pixels and mask; on equals R12.1 enlarged mask), `src/ui/state/upscale.test.ts` (revision rule), Playwright `Upscale off shows a stepped mask, on a smooth one` in `e2e/studio.spec.ts`.

## Evidence
- `upscale-off.png`: front-1.png, stepped diagonal. `upscale-on.png`: smooth diagonal. Frame width goes from under 200 px to over 5x larger.

## Ran
- `npx vitest run src/input src/ui`: all pass (the first run of the new on-test timed out on a 4M-element array compare; fixed with a Buffer compare and 5 runs).
- `npm run typecheck`, `npm run build`, `npm run check:deps`: pass.
- `npx playwright test -g "Upscale off"`: 1 passed.
- Full `npm test`: 25 files / 273 tests pass.

## Limits
- Toggling scales frames proportionally, so hand-edited frames survive but may shift by a pixel from rounding.
- The empty-silhouette error text is not refreshed on toggle.
- Not committed, task not ticked (close step).
