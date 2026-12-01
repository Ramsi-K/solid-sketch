# Task 6: Blocky and Rounded presets

## Changed
- `src/ui/presets.ts` (new): `PRESETS` with Blocky (voxel, rounded off, smoothing 0, 64, local depth off) and Rounded (smooth, rounded on, smoothing 0, 128, local depth off).
- `src/ui/presets.test.ts` (new): 3 tests (values, and keys are only existing controls; twoView and depth are never set).
- `src/ui/Studio.tsx`: `start(o?)` takes optional preset values and derives resolution, rounded, smoothing, surface, localDepth and roundedField from them (no argument behaves as before; the Build button now calls `start()` explicitly so the click event is not read as an override). New `applyPreset(name)`: `invalidate()`, sets the five controls, then builds if `ready`, otherwise says "Preset set. Add the missing drawings, then Build.". Two buttons "Blocky" and "Rounded" (class `btn`, tooltips as specified) sit in the Examples section above the comparison link.

## Commands
- `npx vitest run src/ui`: 7 files, 29 tests passed.
- `npm run typecheck`: clean.
- `npm run build` then `npx playwright test -g "Smooth surface turns Smoothing off"`: 1 passed.

## Limits
- No new e2e test for the presets; the acceptance criteria (head at 128 with path rounded-field, no-drawings case) were not exercised in a browser here.
- Preset buttons are not disabled during loading or busy; a click during a build cancels it (invalidate) and restarts.
- Not committed (close step does).
