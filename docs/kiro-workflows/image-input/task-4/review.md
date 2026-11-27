# Task 4 review (commit ee12190)

Verdict: changes requested (one blocking finding).

## Evidence
- `npx vitest run src/alignment`: 39 passed. Mutations checked and caught, files restored: grid depth pairing `(n-i)/n` to `i/n` (2 failures), `clampFrame` lower bound `-(w-1)` to `-w` (2 failures).
- Requirements R8.1 to R8.3, R8.5 to R8.9, R9.1 to R9.5 are implemented as specified. Depth guide colours match the 1-f pairing.
- Browser check not run in this review. The coder also ran none (stated in the commit message), so the UI is verified only by reading the code.

## Blocking
- `src/ui/Studio.tsx:115`: `dims` is computed during render with `depth!==''&&Number(depth)>0 ? Number(depth)`. Typing `Infinity` or `1e999` into the Depth field gives `Number(...) = Infinity`, which passes `>0`. `linkedDimensions` then calls `sizeFromFrames`, whose `assertPositiveFinite` throws (`src/reconstruction/errors.ts:23`). The code has no error boundary, so the page goes blank and every imported image and mask is lost. Before this commit, the same input only produced the "Depth must be a positive number" message through `depthValid`. Fix: derive the depth override from `depthValid` (the regex and `<= 100` check at line 119, defined before use), or use `Number.isFinite`, so an invalid depth gives `undefined`.
