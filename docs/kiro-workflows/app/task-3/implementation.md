# Task 3 coder notes: worker, limit and determinism tests

## Changed
- Added `src/workers/worker.test.ts` (tests only). No source file changed.

## Tests (18 passing in `src/workers`, 12 new)
- Limit: odd-parity 128x128 checkerboard masks on front, side and top at resolution 128 (blocks, strict) need 6,291,456 triangles. `build()` throws `LimitError` (limit 1,200,000, requested 6,291,456). The message contains both numbers (formatted `1,200,000`, `6,291,456`) and "Lower the resolution". The worker posts `{stage}` then `{error: <same message>}` and calls `console.error` once (spy).
- Worker vs direct, for blocks strict, blocks rounded + smoothing 3, smooth, rounded-field and rounded-field + localDepth at resolution 8: `self` is stubbed with `vi.stubGlobal`, the worker is imported after `vi.resetModules()`, `self.onmessage` is called, and the posted positions and indices are compared byte for byte. Counts, triangle count, path, views, warnings and notes are compared too.
- Determinism, same five paths: a repeat `build()` and a build with the keys of `masks` reordered give identical bytes. A separate test reorders the keys of explicit `frames` and `masks` for all five paths.

## Commands
- `node node_modules/vitest/vitest.mjs run src/workers`: 2 files, 18 tests passed (about 0.5 s; the limit test is the slowest).
- `npm run typecheck`: clean.

## Limits
- The limit test is a blocks-path test only. It relies on how the 128 resolution maps pixels to voxels; if the sampling convention changes, the checkerboard parity may need to change (the probe showed parities 001, 010, 100 and 111 hit the cap, the others give an empty hull).
- Posted messages go through `structuredClone`, so transfer-list behaviour is not tested.
- Not committed (the close step commits).
