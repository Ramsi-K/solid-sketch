# Task 5: OBJ file name and Preparing state

## Changed
- `src/ui/exportName.ts` (new): `exportName(source, resolution)` gives `solid-sketch-<id>-<res>.obj`; id sanitized to `[a-z0-9-]`, `null` or empty becomes `drawing`.
- `src/ui/exportName.test.ts` (new): example name, `drawing` fallback, fast-check property that every name matches `/^solid-sketch-[a-z0-9-]+-\d+\.obj$/`.
- `src/ui/Studio.tsx`: `sourceId` ref set by `example(id)` and cleared by `upload()`. `start()` stores `source` and `resolution` on the result. `exportObj` is async: sets `exporting`, status "Preparing the file…", yields one `setTimeout(0)`, builds the Blob from the displayed result (not current controls), downloads it. On a throw it calls `console.error(e)` and shows "Export failed. <error text>". Download OBJ is also disabled while `exporting`.
- `e2e/studio.spec.ts`: the two `suggestedFilename` checks now require the new name pattern.

## Commands
- `npx vitest run src/ui src/export`: 7 files, 38 tests passed.
- `npm run typecheck`: clean.
- `npm run build` then `npx playwright test -g "displayed dimensions match"`: 2 passed.

## Limits
- The forced objParts failure path and the visible Preparing text have no automated test; only the code path exists.
- Upload sets the source to `drawing`, and stays so after a later example is not loaded; loading another example sets that id again.
- Not committed (the close step does).
