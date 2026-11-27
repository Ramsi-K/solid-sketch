# Task 3: Mask pipeline, invert and reset
Written by the coder subagent. No review yet.
## Done
- `src/input/pipeline.ts` (new): `buildMask(image, settings)` returns `{ mask | null, inside, share, status: 'ok' | 'empty', tight | null, small }`. It calls the existing `extractMask` (which already does invert, mirror and the optional fill), counts inside pixels, returns `mask: null` when there are none, and runs `validateMask` on non-empty masks. `small` is `max(tight.w, tight.h) < SMALL_DRAWING_PX` (64, already in `limits.ts`).
- `src/ui/Studio.tsx`: a "Reset mask" button per slot (calls the existing `settings` handler with `defaultSettings(pixels)`, so a mirror reset also flips the frame as before); the empty-mask message now comes from `buildMask` and names the view; a "Small drawing" warning shows the tight size and does not disable Build.
- `src/input/pipeline.test.ts` (9 tests, 4 property tests): invert twice is identity and counts add to the total; zero inside gives `null` and `status` 'empty'; non-empty masks pass `validateMask`; reset equals a fresh import after random setting changes; `small` iff the longer tight side is under 64; a source-text purity test over `src/input` (all files except `image.ts`, which holds `decodeImage`, and `decode.ts`, which does not exist yet).
- The purity test was checked once with a deliberate `../ui/Studio` import in `rgba.ts`: it failed on that file. The import was removed.
## Checks
- `npx vitest run src/input`: 25 passed. `npm run typecheck`: clean.
## Notes
- No `cleanup.ts`: `extractMask` applies invert before fill, so moving invert out would change existing results. Fill and specks stay in `extractMask` until task 13.
- The task text lists `settings.ts` and `extract.ts`; they do not exist, and `MaskSettings` and `defaultSettings` stay in `image.ts`.
- No browser run in this task.
