# Task 10 review (OBJ export and round trip)

Done by a separate reviewer agent after commit `3e52cd4`. It also covers the Task 9 follow-up edits in `7725041`. No tracked file was edited. Mutations ran on a `git archive 3e52cd4` copy in `scratch/rv10/` (deleted afterwards; `git status` is clean).

**Verdict: approved.** No blockers. Two minor findings and a few notes.

## Findings
1. **Minor. `src/export/obj.ts:56` (source sanitiser).** `meta.source.replace(/[\r\n]+/g, ' ')` handles `\r`, `\n` and `\r\n`, but not U+2028, U+2029, U+0085, `\v` or `\f`. I confirmed they pass through into the `# Source:` line. Readers that split on `\n` (Three's OBJLoader, and the repo's parser) are unaffected: OBJLoader still read 36 vertices for a cube whose source held `a<U+2028>v 9 9 9`. A reader that uses a Unicode-aware line splitter (for example Python `str.splitlines`) would see `v 9 9 9` as a command. Today `source` is an app-written label, so nothing is reachable. It becomes reachable if Task 12 puts a user filename in it. Fix: use `/[\r\n\u2028\u2029\u0085\v\f]+/g` (or `/[^\x20-\x7e]/g`) and add a test with U+2028.
2. **Minor. Mutation (d) survives.** `LINES_PER_PART = 10` still passes all 11 tests, because the parts test only checks an upper bound (<= 20,000 lines) and `parts.length > 2`. The chunking size is not pinned. Fix: assert the part count for a known mesh (for example `ceil(lines / 20000)`), or assert that the head 96^3 parts are all full except the last of each section.

Notes (not blockers):
- R9.2 and R9.3 are deferred to Task 12. The notes say so, and no code or test claims them.
- Blender sentence, `Forward -Z and Up Y` giving Z-up with the front facing -Y: reasoning is consistent with Blender's convention (file -Z maps to Blender +Y, so file +Z maps to -Y, the Blender front). Unverified without Blender; Task 13 owns it.
- The measurement runs Node strings, not `new Blob(parts)`. In a browser the Blob holds roughly one more copy of the 47 MB text, which the 350 MB of remaining budget covers.

## Checks
1. **R9.1 and R9.4.** Header has axes, units, scale (`Overall height`), and Blender settings (`obj.test.ts`, header tests). Round trip (150 random meshes, cube, stepped with 2 and 3 views, head 64^3, round section 48^3) compares counts, exact indices, positions and bounds. Faces are 1-based (`obj.ts:75`), `o` and `s off` are valid, header lines before `o` all start with `#`.
2. **Independent re-import (reproduced).** Three.js `OBJLoader.parse(text)` runs in Node. Stepped fixture, three views, 8^3: 560 triangles in source and loader, max corner error 0, bounds identical (+-0.5). Head v2 64^3: 19,062 vertices, 38,120 triangles in both, max corner error 5.07e-7, bounds match within 1e-6 (loader x +-0.386266 vs source 0.3862661). OBJLoader unrolls to non-indexed geometry, so I compared per-corner positions, not the vertex list.
3. **Format.** LF only, trailing newline, no `\r`, no exponent, no `-0`. `formatNumber` at boundaries: 5e-7 gives `0`, -5e-7 gives `0`, 0.9999995 gives `1`, 1e15-1 gives `999999999999999`, 1.5e-6 gives `0.000002`, 0.1234565 gives `0.123456`. Error is at most 5e-7 (up to float noise about 1e-17; the test adds 1e-9 slack). The bound is right. Distinct positions can print the same value only below 1e-6 spacing. The grid caps at 256 cells, so spacing is at least H/256, far above that. Faces use indices, so topology is unaffected either way.
4. **Header injection.** `\r`, `\n`, `\r\n` are neutralised. U+2028/2029: see finding 1.
5. **Mutations (each run with `npx vitest run src/export/obj.test.ts`).**

| Mutation | Result |
|---|---|
| a: 0-based face indices | killed (3 tests) |
| b: drop `-0` fix | killed (formatNumber test) |
| c: no trailing-zero trimming | killed (formatNumber test) |
| d: LINES_PER_PART = 10 | **survived** (finding 2) |
| e: skip last face flush | killed (3 tests) |
| f: swap y and z in `v` lines | killed (2 tests) |
| g: remove 1e15 guard | killed (rejects test) |
| h: remove source sanitising | killed (injection test) |

6. **Memory (reproduced, `npm run measure:obj` once, JSON restored with `git checkout`).** Checkerboard 58^3: 1,170,672 triangles, 47.3 MB text, 557 ms, peak 191.5 MB (recorded 188.8). Head 256^3: 22.1 MB, 243 ms. Peak increase 163.2 MB (recorded 162.6), about 32% of 512 MB. The number is process RSS (`maxRSS`), so it counts V8's real string storage. V8 stores these ASCII strings at 1 byte per character, and 47.3 MB equals the character count, which fits. Even at 2 bytes per character the figure measured is real. Keeping 1,200,000 is justified.
7. **Task 9 follow-up.** With `watertight` forced true, the removed-triangle and flipped-triangle negative controls fail (2 tests). Removing the three `assertPositiveFinite` calls fails the size-validation test. The new `mesh.ts` header no longer claims manifold for all occupancy: it says always watertight, manifold except self-touch, and the duplicated-pair test supports that. `spike.md` caveat is present and accurate.
8. **Suite (reproduced).** `npm test`: 12 files, 176 tests passed. `npm run typecheck`: clean. `npm run build`: built (only the chunk-size warning). `npm run check:deps`: OK, 13 packages.
9. **R1.** No new dependencies, no network or AI in `src/export/`. `package.json` only adds the `measure:obj` script.
10. **Coder-notes claims.** 11 tests: true. 20,000-line parts, 100 parts, 47.3 MB, 0.56 s, 162.6 MB: match (my re-run is within 1%). The `toFixed` 1e21 bug note matches the guard and its test. "Round trip bounds within 1e-6" matches the test.
