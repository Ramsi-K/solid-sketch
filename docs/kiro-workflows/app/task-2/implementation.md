# Task 2: request validation (FEAT-002)

## Changed
- `src/workers/build.ts`: new exported `validateBuildInput(data: unknown): BuildInput`. Throws `Error("The build request was not valid.")` for a non-object, `masks` or `frames` not plain objects, a mask that is not `{width, height, data}` (positive integer sizes, array or typed array of length width*height), non-integer `resolution` or `smoothing`, non-boolean `rounded` or `twoView`, `depth` present but not a finite number > 0, or an unknown `surface`. Extra fields (for example `limits`) are ignored. `build()` is unchanged and keeps its own checks.
- `src/workers/reconstruct.worker.ts`: calls `validateBuildInput(event.data)` before `build()`; the catch block calls `console.error(e)` then posts `{error}`. The `{stage}` message and buffer transfer are unchanged.
- `src/ui/Studio.tsx`: `w.onerror` also calls `console.error` with the event; text stays "Build failed. Try a lower resolution."
- `src/workers/build.test.ts`: two new tests (valid input passes through and gives the same mesh, 18 malformed requests throw the exact message, extra `limits` field ignored) and a fast-check property over `fc.jsonValue()` (300 runs).

## Commands
- `npx vitest run src/workers`: 6 passed (4 existing unchanged, 2 new).
- `npm run typecheck`: clean.

## Limits
- Mask `data` values are not scanned element by element; only the length and container type are checked. Mask contents are still validated by `validateMask` inside `build()`.
- Entries of `frames` are not checked here; `build()` handles them as before.
- Not committed (the close step does that). No e2e run (UI change is only a console call).
