# Review task 2 (FEAT-002): APPROVED
- validateBuildInput (src/workers/build.ts:38-58) throws the exact message for every case in the spec; extra fields such as limits are ignored; build() untouched, so mesh bytes for valid input are unchanged (test compares positions and count 218).
- Worker (reconstruct.worker.ts) validates before build, console.error then posts {error}; stage message and buffer transfer unchanged.
- Studio.tsx: only console.error(e) added in onerror; text unchanged. Studio's real request (masks as Uint8Array, frames, integer resolution/smoothing, boolean rounded/twoView, surface set, depth Number) passes the validator.
- Existing four build tests unchanged; vitest src/workers re-run: 6 passed. Typecheck clean per implementation.md.
- No new dependency (fast-check already in use), no UI text/size/tooltip changes, no AI references, no unrelated edits.
- Minor (not blocking): localDepth is not validated, as the spec says to add no unspecified rules.
