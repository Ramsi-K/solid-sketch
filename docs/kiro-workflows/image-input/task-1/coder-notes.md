# Task 1: Input errors, file sniffing, header sizes and limits
Written by the coder subagent. No review yet.
## Done (only the parts the Status audit of `7c6c363` listed as missing)
- `src/input/errors.ts`: `InputError(code, message, field)` with the seven codes of design section 4.
- `src/input/imageHeader.ts`: `sniffFormat`, `readImageSize` (PNG IHDR, JPEG start-of-frame `C0` to `CF` except `C4`, `C8`, `CC`). Throws only `InputError`.
- `src/input/limits.ts`: `MAX_FILE_BYTES`, `MAX_LONG_SIDE_PX` 8192, `MIN_SHORT_SIDE_PX` 16, `WORKING_SIZE_PX` 2048, `SMALL_DRAWING_PX` 64, `checkFile`, `checkSize`.
- `src/input/rgba.ts`: `RgbaImage`, `downscaleSize`.
- `src/input/image.ts`: `imageSize` now calls `readImageSize`; `decodeImage` throws `InputError` (empty, too large, unsupported, corrupt, too small, `decode-failed` with `console.error` of the cause). `Studio.tsx` shows `e.message`, so it needed no change. Behaviour change: images with a short side under 16 px are now refused (design section 4 step 4).
- `src/input/inputErrors.test.ts`: 9 tests. Property tests for PNG and JPEG headers (random sizes, random leading segments, several frame markers), random and truncated bytes, signature-prefixed random bytes, downscale aspect and cap. Example tests for GIF, WebP, BMP, text bytes, boundaries 16, 8192, 20 MiB. A dependency test against `package-baseline.json` in this folder (baseline of `package.json` dependencies and devDependencies).
## Checks
- `npx vitest run src/input`: 16 passed. Full `npx vitest run` passed. `npm run typecheck`: clean. `npm run build`: built.
## Notes
- First run: two of my own tests failed (the aspect check used a rounded ratio, the JPEG generator lacked the component-count byte). Both were test bugs, fixed.
- I ran two stray bare `python3` commands by mistake (one hung until the timeout, one was a version check); neither changed anything.
- Not done here: `decode.ts` split (later task), `useSlots` wiring.
