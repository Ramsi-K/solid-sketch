# Task 7d: Playwright setup and first runs
## Done
- `playwright.config.ts`: `vite preview` web server on 127.0.0.1:4189 (strict port), installed Chrome (`channel: 'chrome'`, so no browser download), one worker, 60 s per test, 300 s global limit, 30 s server start limit.
- `npm run e2e` = `npm run build && playwright test`. `tools/studio-smoke.mjs` is left as it was.
- `e2e/png.ts`: tiny RGBA PNG encoder (`node:zlib`, CRC table) and an EXIF orientation splicer for JPEGs.
- `e2e/studio.spec.ts` (5 tests): head example in one step builds a mesh; transparent PNGs into Front, Side and Top build a mesh; a text file named `.png` is refused with the slot-named message and the old file stays; a JPEG with orientation tag 6 reads taller than wide while the untagged copy reads wider than tall; computed-style sweep (button, input, label, select at least 17 px; control svg at least 34 px). An `afterEach` fails any test that made a request outside the page origin (blob and data allowed).
## Bug found by the orientation test, fixed
`decodeImage` passed the unrotated header size as the resize size, so a JPEG with tag 5 to 8 was squashed (a 48 x 16 shape came out 32 x 24). Added `readJpegOrientation` (`src/input/imageHeader.ts`) and swapped the target size for tags 5 to 8 in `src/input/image.ts`. Tests: 2 added in `src/input/inputErrors.test.ts` (one property test over both byte orders and leading segments, one over random bytes).
## Checks
- `npm run e2e`: 5 passed. `npx vitest run src/input`: 27 passed. Full `npx vitest run` and `npm run typecheck`, `npm run check:deps` (13 packages): clean.
## Notes
- First e2e run: port 4175 was already in use (config moved to 4189); two test assertions were wrong (message wording) or exposed the orientation bug above.
- The sweep sees the controls visible after a head build. It does not cover states reached only by later tasks.
- Request log covers each test's whole session, not a separate mask-edit and frame-edit run (tasks 8 and 10 add those).
