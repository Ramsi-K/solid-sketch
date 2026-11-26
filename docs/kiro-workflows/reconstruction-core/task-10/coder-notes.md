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
