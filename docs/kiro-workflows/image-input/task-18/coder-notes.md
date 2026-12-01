# image-input task 18: Lock aspect ratio for numeric frame fields

## Reproduction
In `src/ui/Studio.tsx` the numeric frame inputs called `frame(n,{[key]:value})`, which patches only the typed field. `lockAspect[n]` was only passed to `MaskCanvas` (pointer resize). Locked 200x300, typing width 100 gives 100x300.

## Regression test (written first)
`src/alignment/frames.test.ts`, `setFrameSize (numeric width and height fields)`: 200x300 width 100 -> height 150; height 90 -> width 60; lock off changes only the typed field; property test over 1..500 sizes (ratio within one pixel when locked, only typed field changes when unlocked).

## Failing before the fix
`npx vitest run src/alignment/frames.test.ts`: 3 failed, 6 passed (`setFrameSize` did not exist, TypeError: not a function).

## Fix
`setFrameSize` in `src/alignment/frames.ts` (pure). Studio's width/height fields call it with `!!lockAspect[n]`; x/y fields unchanged. The result still goes through `clampFrame`.

## Ran after the fix
- `npx vitest run src/alignment src/ui`: 8 files, 62 tests passed (one property-test bound corrected: 1 px minimum can give just under 1 px of ratio error).
- `npm run typecheck`: clean. `npm run build`: ok. `npm run check:deps`: OK (13 packages).
- Not run: browser check of the numeric field in the UI.
