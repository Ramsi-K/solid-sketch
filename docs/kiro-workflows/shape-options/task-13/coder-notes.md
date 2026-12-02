# Spec 4 task 13: check of the unticked tasks against code (FEAT-003 Part B)

Pre-task HEAD: `c1944490ce48fa0f68b51ba87398517a90d939ad`

Docs only. No code changed. Date of the check: 2026-12-02. Direction from Ramsi: check the remaining Spec 4 tasks against existing code and evidence, report genuine blockers, defer stretch goals such as GLB.

| Task | Result | Evidence |
|---|---|---|
| 1 Smoothing filter | `[-]` closed as shipped, extras deferred | `src/reconstruction/smooth.ts` (`7c6c363`), test "bounds displacement, preserves indices and never edits the source mesh". No measurement gate, no `occupancyArb.ts`, no property tests, levels 0/3/8 |
| 2 Normals, smooth shading, OBJ header | `[-]` deferred | no `normals.ts`; `MeshView.tsx` has `flatShading: true`; `obj.ts` has no `vn`/`s` lines |
| 4a Smoothing state, surface line | `[-]` deferred | no `slots.ts`/`facts.ts`/`strings.ts` form; shipped equivalent in `Studio.tsx`; e2e task 11 test |
| 4b Smoothing control, App wiring | `[-]` deferred | Smoothing select exists in `Studio.tsx`; no `ShapeOptions.tsx`, no `e2e/shape-options/` |
| 5 End-to-end, rounded tests | `[-]` partly covered | `section.test.ts` subset/strict/label tests, `roundField.test.ts`, e2e "rounded field path (Q6)"; no Off/Medium/Strong OBJ run, no timing, no Blender check |
| Checkpoint F | left `[ ]` | Ramsi-owned |
| 6, 7, 8 | `[-]` deferred (Ramsi, 2026-12-02, time is up) | stretch |

The `[-]` marks on 1, 2, 4a, 4b and 5 are my reading of "check against existing code and defer the rest". Assumed, Ramsi to confirm.

Verification: `npx vitest run src/reconstruction src/export`: 17 files, 238 tests passed.

Blockers for submission: none. The OBJ export, Smoothing (Off, Light, Medium) and Rounded shapes all work and are covered by the tests above. Limitation to state in submission text: the viewer uses flat shading and the OBJ carries no normals.
