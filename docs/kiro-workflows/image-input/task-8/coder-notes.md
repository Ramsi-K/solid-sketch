# Task 8: Mask controls
## Done
- `src/input/image.ts`: `MaskSettings.background` (optional RGB); `extractMask` uses it instead of the corner average when set.
- `src/ui/Studio.tsx` (no `SlotCard.tsx` exists; controls live in Studio): Transparency option disabled with a note when the image has no alpha below 255 (R4.3); threshold number field next to the slider, marked `aria-invalid` with "Use a whole number from 0 to 255. Kept N." and the last valid value kept (R5.6); Pick background (click the mask picture, or Enter on it for the top-left pixel) and Auto background (R5.4); tooltips in "Name: short plain action." form; Reset mask clears the picked background and keeps Mirror and Fill.
- `src/ui/styles.css`: picking outline and invalid-field border.
- `e2e/studio.spec.ts`: one test, "mask controls": JPEG made in the page (`canvas.toBlob`) with a black and a grey block on white; Transparency disabled; threshold via number field (grey joins the shape, tight width grows); invalid values marked, last valid kept; Invert; Reset mask; Pick and Auto background; empty silhouette names the front view and disables Build; keyboard-only run (type, Tab to slider, ArrowRight, Space on Invert, Enter on Reset). Screenshot: `docs/kiro-workflows/image-input/task-8/mask-controls.png`.
## Checks
- `npm run e2e`: 6 passed. `npm run typecheck`: clean. `npx vitest run src/input src/ui`: 39 passed.
## Notes
- First e2e run failed: the invalid-value alert vanished on blur and shifted the Invert box under the click. The test now restores a valid value first. A second failure was a mouse click off screen; replaced with a locator click.
- Not done (other tasks): fill outline and speck size (task 13). Default threshold is still 128 and the background is the corner average, not the border median of R5.2/R5.3 (default 40); not in Task 8's list.

## Fix pass (review.json, 2 findings)
- Reset mask now restores `defaultSettings` with `background` and `fill` cleared and Mirror off (the settings patch merges, so `fill:undefined` is passed explicitly). Tooltip updated. e2e checks Mirror and Fill checked before Reset and unchecked after.
- Pick background by keyboard: focus moves to the picture when picking starts, a red crosshair starts at the centre, arrow keys move it (Shift = 10 pixels), Enter picks that pixel. Status text says so. e2e: Enter on Pick button, focus on canvas, Shift+arrows, Enter, Auto background enabled and the tight width spans the paper (>55).
- Checks: `npm run typecheck` clean; `npm run e2e` 6 passed.
