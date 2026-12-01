# Task 16 review: bands, percentages, almost-full warning, pixel counts

Commit reviewed: f7b820a. Verdict: APPROVED. No blockers.

Evidence (no suites re-run; recorded results are in the commit message):
- R10.3 bands: `bandsForView` (`src/alignment/consistency.ts`) uses only failing pairs (more than 3 of 64 lines), the same rule as the panel. Height maps to rows on both views and width to columns on front and top. Depth maps top lines to top rows and side lines to `63 - i` side columns. This matches `compareViews`, which reverses `side.cols` before comparing. Canvas strips use the same 64-band extents as `lineProfiles`. Each strip is hatched and carries a text label, so it does not rely on colour alone. Two-view mode leaves top out of the comparison, so top gets no bands. `src/alignment/bands.test.ts` covers rows, the empty case, and a fast-check depth mirroring and count property.
- R6.5: `maskStats` flags a share of 0.95 or more (`ALMOST_FULL_SHARE`). `Studio.tsx` shows the warning with the Invert/threshold advice and leaves the mask usable.
- R6.6: the "Inside: N of M pixels (x.x% of the image)" line is shown per slot, covered by an e2e test.
- R8.6 percentage: the cropped-share percentage was already in `Studio.tsx` (line 326). Task 16 adds nothing there and no regression is visible.
- Screenshots `almost-full.png`, `bands-front.png` and `bands-side.png` are saved.
- Verification recorded: vitest src/alignment src/input 86 passed, typecheck clean, check:deps OK, e2e 13 passed and 1 failed. The failure is the mask-controls width assertion at line 151. Tasks 11, 14 and 15 recorded the same failure before this change.

Note (not a blocker): the inside count and almost-full warning sit in the mask-controls block, so built-in example slots, which have no controls, do not show them. R6.6 is Stretch, and an example mask is not an imported image.
