# Review: Spec 2 task 1 (commit 61cd09e)

Verdict: approved. No blocking findings.

Evidence
- Read errors.ts, imageHeader.ts, limits.ts, rgba.ts, the image.ts diff and inputErrors.test.ts against R1.4, R2.2 to R2.5 and the task text. The behavior matches: signature sniffing (not file name), header-only size read, 20 MiB / 8192 / 16 px limits before any decode, 2048 working size, only InputError thrown from the header reader. Bounds checks guard every DataView read. The task adds no UI, so no browser check applies.
- `npx vitest run src/input`: 16 passed. Typecheck, build and the full suite are recorded in the commit message and coder notes (224 passed).
- Mutation checks (each restored, tree clean): `>=` for the 20 MiB cap and `<=` for the 16 px floor each failed a test. Removing the C4 (DHT) exclusion and removing the third JPEG signature byte (FF) were not caught.

Findings (non-blocking)
- Test gap: the JPEG frame-marker generator never uses C4/C8/CC, and no test requires `FF D8 FF` over `FF D8`. R2.2 names the three-byte signature.
- The `downscaleSize` test tolerance of one pixel does not distinguish round from floor.
- `decode-failed` wraps every error in the decode block with a generic message. Acceptable for this task.
