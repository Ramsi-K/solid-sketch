# Task 11 coder notes

## Reproduction
In `src/ui/Studio.tsx` the Rounded shapes switch and Smoothing select were disabled when Surface was Smooth but still displayed the stored values (on, Medium) while the note said they are "switched off".

## Failing before the fix
Added `e2e/studio.spec.ts` test "Smooth surface shows Rounded and Smoothing off, and Blocks restores the earlier values (task 11)". Run against the unfixed build with `npx playwright test -g "task 11"`: failed at `toHaveText(/Rounded shapes: off/)`, received "Rounded shapes: on".
(A vitest unit test was not possible for the unfixed code: there is no DOM test library, and a new helper would not fail before existing.)

## Fix
Two display expressions in `Studio.tsx`: the switch shows `false` and the select shows `0` while Surface is Smooth. State (`rounded`, `smoothing`) and the `BuildInput` are unchanged, so the earlier values return on Blocks and the worker request is the same.

## Ran
- `npm run typecheck`: pass
- `npm run build` then `npx playwright test`: 18 passed (includes the new test)
- `npx vitest run src/ui src/workers`: 5 files, 20 tests passed
