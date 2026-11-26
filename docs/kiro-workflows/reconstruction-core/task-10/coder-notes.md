# Task 10: OBJ export and round trip

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file. This review also covers the small post-review edits to Task 9 in commit `7725041` (mesh.ts wording and size check, edgeReport negative controls, spike caveat).

## Done
- `src/export/obj.ts`: `formatNumber`, `objHeader`, `objParts` (the file as chunks of at most 20,000 lines, for `new Blob(parts)`), `objText` (joined, for tests), `OBJ_MIME`. Header: axes (+X right, +Y up, +Z toward the viewer, Y-up), units (model units, no physical unit), the overall height as the scale, the Blender import settings, an optional source line, the counts, then `o solid_sketch` and `s off`.
- `src/export/objParse.ts`: an independent reader (`v` and triangle `f` lines, plain or with `/vt/vn` suffixes, positive or negative indices).
- `src/export/obj.test.ts`: 11 tests.
- `tools/measure-obj.test.ts` with its own config and `npm run measure:obj`, so the peak memory belongs to the writer's measurement alone. Output: `measurements.json`.
- Design sections 9 and 11 updated.

## What the tests prove
- Numbers: fixed point, at most 6 decimals, no trailing zeros, no exponent, no `-0`; a property over 500 random values parses back within 5e-7 and never contains an exponent. Non-finite values and values of 1e15 or more are rejected.
- Header (R9.1): axes, units, scale and Blender settings are present; everything before `o` is a comment; a source string containing line breaks and OBJ commands cannot inject vertices or faces.
- Round trip (R9.4): 150 random meshes (random occupancy and random physical size) keep the exact vertex count, triangle count and indices, positions within 6e-7, and bounds within 1e-6. Also the cube, the stepped fixture with two and three views, the head at 64^3 and the assumed round section at 48^3. An empty mesh writes a header-only file.
- Parts join to the same text, no part has more than 20,000 lines, output is deterministic, LF line endings only.

## A bug the tests found
`toFixed` writes exponent notation at 1e21 and above (`1e+21`), which would have produced a number some OBJ readers reject. Coordinates are never that large, so the writer now refuses values of 1e15 or more with a clear error.

## Memory and speed of the real writer (R7.1)
- Worst real case under the cap (58^3 checkerboard, 1,170,672 triangles): 47.3 MB of text in 100 parts, 0.56 s.
- Head v2 at 256^3 (628,560 triangles): 22.1 MB, 0.24 s.
- Peak for the whole run, including building both meshes: 162.6 MB above baseline, 32% of the 512 MB budget. The cap of 1,200,000 triangles stays.
- This closes the Task 8 follow-up: the synthetic estimate (430 MB at the cap) was far above the real writer, because option A has 0.5 to 0.67 vertices per triangle, not 3, and the writer never joins one string.

## Not done here (task 12)
- The export button, the download, "write exactly the mesh shown" in the UI (R9.2) and the stale-result rule (R9.3).

## Checks run
- `npx vitest run src/export`: 11 passed. `npm run typecheck`. `npm run measure:obj`.

## After the review (commit `3e52cd4`)
Verdict: **approved**, by a separate reviewer agent, run after the commit. No blockers, 2 minor findings, 1 note.

What the reviewer reproduced: an **independent re-import with Three.js's own `OBJLoader`** in Node. Stepped fixture with three views: 560 triangles, every corner exact, bounds identical. Head v2 at 64^3: 19,062 vertices and 38,120 triangles, matching. Its own `npm run measure:obj` run: peak increase 163.2 MB (mine 162.6). The Task 9 follow-up was confirmed (the `edgeReport` mutation now fails; the size check and the header wording are right).

Follow-up (small, made after the review; covered by the Task 11 review):
1. Minor: the source sanitiser only removed CR and LF, so U+2028, U+2029, NEL, VT and FF passed into the `# Source:` comment, and a Unicode-aware reader could see an injected command. Not reachable today (the source is an app label), but Task 12 may put a file name there. New `sanitizeComment` replaces every control character and both Unicode separators with a space. A new test tries ten separators and splits the file on all of them.
2. Minor: the mutation `LINES_PER_PART = 10` survived because the test checked only an upper bound. `LINES_PER_PART` is now exported and the test pins the number of parts exactly. I re-ran both mutations myself: each now fails a test.
3. Note, not changed: the memory was measured with Node strings; in a browser, `new Blob(parts)` adds about one more copy of the text (about 47 MB at the worst case), still well inside the budget. The Blender import sentence in the header is checked in Task 13.

Checks after the follow-up: `npx vitest run src/export` (12), `npm run typecheck`.
