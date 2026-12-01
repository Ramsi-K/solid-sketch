# Review: task 7d (commit 11dea15)
Verdict: approved.
Evidence
- Task 7d runs are all present in `e2e/studio.spec.ts`: head example builds a mesh, transparent PNGs in the three slots build a mesh, a text file named `.png` is refused with the slot-named alert and the old file stays, an orientation-6 JPEG reads taller than wide while the untagged copy reads wider, a computed-style sweep (text 17 px or more, control svg 34 px or more), and an `afterEach` that fails on any request outside the page origin (blob and data allowed). `playwright.config.ts` is bounded (60 s per test, 300 s global, 30 s server start, strict port). `npm run e2e` builds first, so the preview serves the current code.
- I ran `npm run e2e`: 5 passed. The coder recorded e2e 5 passed, vitest 259 passed, typecheck and check:deps clean; I did not rerun those.
- The `decodeImage` change swaps the target size for orientation tags 5 to 8 only for JPEG (`sniffFormat` guard); PNG and tagless JPEG are unchanged. `readJpegOrientation` bounds-checks every read and returns 1 on anything unreadable; a property test covers random bytes.
- Mutation checks on `readJpegOrientation` (unit tests, `inputErrors.test.ts`), all killed: swapped byte order, range limit 8 to 9, EXIF marker 0xe1 to 0xe2, tag id 0x0112 to 0x0111, segment skip off by one. Mutations on the threshold in `image.ts` (rebuilt each time): `>= 7` and `>= 9` fail the e2e orientation test. `>= 6` survives (see findings). All files restored byte for byte; `git status` is clean.
- The Windows shell guard did not trigger, so `reap-shells` was not needed.
Findings (non-blocking)
- Only tag 6 is tested end to end. Tags 5, 7 and 8 reach the size swap with no test, so `>= 6` in `image.ts` passes all tests. The task text asks only for tag 6, and the swap is one comparison.
- The task text says Chromium with `npx playwright install chromium`; the config uses installed Chrome. The task's own status line records this, and it avoids a download.
