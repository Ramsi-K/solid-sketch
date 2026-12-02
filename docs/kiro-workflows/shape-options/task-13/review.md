# Review: Spec 4 task 13, check of unticked tasks (FEAT-003 Part B)

**Verdict**: NEEDS_CHANGES

Docs-only commit `0522895` (3 files: tasks.md, DEVLOG.md, coder-notes.md). The status lines are mostly accurate, but one claim is unverified, one sentence is garbled, and the DevLog entry is out of order.

## Checked and fine
- Every previously unticked task has a dated status line and either `[-]` or an explicit left-unticked note (checkpoint F, Ramsi-owned). Blockers are stated as none.
- Cited commits `7c6c363`, `90225c8`, `8dc4a20`, `996e9b2` exist. Cited tests exist: smooth.test.ts "bounds displacement...", section.test.ts (subset, strict, label), and e2e/studio.spec.ts ("rounded field path (Q6)", "Smooth surface turns Smoothing off...", "smooth distance surface builds..."). `normals.ts` and `ShapeOptions.tsx` are absent, `flatShading: true` is in MeshView.tsx, and obj.ts has no `vn` or `s` lines. The Smoothing select offers Off, Light and Medium (0, 3, 8).
- Verification (238 tests passed) is recorded and was not re-run. No code, dependency or `.research/` change. No forbidden names or other AI tools in the diff. The `[-]` marks on tasks 1 to 5 are labeled "assumed, Ramsi to confirm".

## Findings
1. Unverified claim (confirmed). The task 2 status line says "the OBJ opens in Blender without normals". The task 5 line says the Blender check of smoothed OBJs was not done, and no evidence is cited. Remove the claim or cite a recorded check.
2. Garbled sentence (confirmed). The task 2 status line ends with "and the Smooth surface has its own surface". Rewrite it or delete it.
3. DevLog order (confirmed). The new 2026-12-02 entry is inserted above 2026-12-04 and 2026-12-03. The DevLog rule is newest first, so move it down next to the other 2026-12-02 entries.
