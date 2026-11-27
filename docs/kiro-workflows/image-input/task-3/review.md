# Review: image-input task 3 (commit 14ef0cc)

Verdict: approved. No blockers.

Evidence
- Requirements R6.2 to R6.4, R6.7, R13.1, R13.4 are met. `buildMask` in `src/input/pipeline.ts` returns `mask: null` for zero inside pixels and runs `validateMask` otherwise. Studio sets a per-slot alert naming the view, and `ready` requires no errors on required views, so an empty slot blocks Build.
- Coder results: `npx vitest run src/input` 25 passed, typecheck clean. I re-ran only `src/input/pipeline` as a spot check.
- Mutations: changing `inside === 0` made 2 tests fail. Changing `<` to `<=` in the `small` bound still passed (see minor finding). Tree restored with `git checkout -- src/input/pipeline.ts`.
- Browser (production build, installed Chrome): a 20x30 drawing in a 100x100 PNG showed "Small drawing: the silhouette is 30 pixels at its longest..." and Reset mask appeared with title "Reset mask: restore this view's mask settings to the defaults." at 18px. Invert hid the warning, and Reset restored the default and the warning. Build stayed disabled only because the other views were missing.

Minor
- The small-drawing property test draws sizes 1 to 100 independently, so exactly 64 is rarely hit. The `<` to `<=` mutation survived. Add an explicit 63/64 case.
- `tightSmall` in `Studio.tsx` repeats the `small` rule from `buildMask`. The UI warning is not tied to the tested function, so the two could drift. Use `buildMask(...).small`.
- Empty and Reset behaviour is not covered by the browser smoke script.
- No `cleanup.ts` and no separate `settings.ts`. The coder explained why in `coder-notes.md`. This is acceptable.
