# Task 9b review: Upscale toggle

Verdict: APPROVED. No blockers.

Checked against the diff and the coder's recorded runs (vitest src/input src/ui, typecheck, build, check:deps, the Playwright test, full npm test with 273 passing). I did not re-run the suites.

- Label "Upscale", default off and the exact tooltip are in `src/ui/Studio.tsx`. The initial state and `upscaleRef` are both false.
- Off: `workingPixels` returns the source untouched, so the mask matches pre-task-9 behaviour. On: it uses the task 9 `enlargeSize` and `enlargeBilinear`. `decodeImage` now returns source pixels only.
- Toggling goes through `changeUpscale`. It returns early when the value is unchanged, so the revision moves only on a real change. Otherwise `invalidate()` bumps the revision and the result shows Out of date. Masks are rebuilt from `slot.source` with the existing settings, and frames are scaled by the size ratio and clamped. Uploads still loading read the ref when they finish, so they use the current value.
- "Small drawing" now measures in source pixels via `tightSmall(mask, source)`. The Surface tooltip is shortened to the "Name: short plain action." form.
- The tests cover R12.6 (`upscaleToggle.test.ts`) and R12.7 (`upscale.test.ts`). The screenshots `upscale-off.png` and `upscale-on.png` are saved in the task folder.

Noted limits, not blockers: frames may shift by a pixel after rounding on toggle. The empty-silhouette error text is not refreshed on toggle. Both are disclosed in the coder notes.
