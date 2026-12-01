# Task 7: browser tests for presets, label and file name

## Changed
- `e2e/presets.spec.ts` (new, 7 tests, same no-external-request beforeEach/afterEach as `e2e/studio.spec.ts`). No app change.
  1. Blocky on the head example: label "Blocks, strict hull", views "Views used: Front, Side, Top", Resolution 64, Smoothing Off, Rounded shapes off, download `solid-sketch-head-64.obj`.
  2. Rounded: label "Rounded field (assumption)", Resolution 128, Local depth off, download `solid-sketch-head-128.obj`.
  3. After Blocky, Smoothing set to Light: out-of-date warning, Download OBJ disabled, label still "Blocks, strict hull".
  4. Rounded with no drawings: controls set, status "Preset set. Add the missing drawings, then Build.", no result, no alert, Build disabled.
  5. Three uploaded PNGs, build: download `solid-sketch-drawing-64.obj`.
  6. "Preparing the file…": an init script in the test delays `URL.createObjectURL` by 1.5 s and records whether the status text was on screen; the test asserts it was, then the "OBJ downloaded" message.
  7. Blocky and Rounded preset buttons have font size >= 17px.

## Commands
- `npm run build`: ok.
- `npx playwright test e2e/presets.spec.ts`: 7 passed.
- `npx playwright test -g "meet the size rules"`: 2 passed (existing studio test plus the new preset one).

## Limits
- The "Preparing the file…" check reads the page text inside the delayed call, so it proves the text was rendered before the blob was made, not how long it stays visible.
- Not committed (close step does that). Review checkpoint E untouched.
