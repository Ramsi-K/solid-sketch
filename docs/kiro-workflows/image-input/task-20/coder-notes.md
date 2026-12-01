# Task 20 coder notes: top-aspect warning

## Reproduction
`CompatPanel` rendered `dims.warning` (which already contains the percentage and "The top view is stretched to fit.") and then appended `({n}% off). The top view is stretched to fit.` So the percentage and the stretch sentence each showed twice. Typing a Depth did not change this.

## Failing before the fix
Added three tests in `src/ui/CompatPanel.test.tsx` ("task 20"). Run on the unfixed code: `npx vitest run src/ui/CompatPanel.test.tsx` gave 3 failed, 4 passed (duplicate sentence count 2, missing typed-Depth note).

## Fix
- `src/ui/CompatPanel.tsx`: render `dims.warning` once with no suffix. New optional prop `depthTyped`: when true, show the note "Top view stretched to match your depth." instead.
- `src/ui/Studio.tsx`: pass `depthTyped` when Depth is non-blank and valid.

## Ran after the fix
- `npx vitest run src/alignment src/ui src/reconstruction/sizing.test.ts`: all pass.
- `npm run typecheck`: clean.
