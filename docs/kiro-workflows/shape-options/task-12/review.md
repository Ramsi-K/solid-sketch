# Task 12 review (commit ac28066): APPROVED

- Requirement met: `src/ui/Studio.tsx:361` now shows `meshExtents(result.output.mesh)` (new `src/reconstruction/bounds.ts`, one pass over `3*vertexCount` floats, no copy, null for empty mesh with fallback to the volume size). Both surfaces use the same mesh that the OBJ download writes (`Studio.tsx:288`), so the numbers match.
- Regression test: `e2e/studio.spec.ts` "displayed dimensions match the downloaded OBJ bounds" for smooth and voxel. The coder recorded the smooth case failing before the fix (depth off by 0.0019) and passing after. The voxel case was not seen failing, which is expected because the volume equals the voxel mesh bounds. Unit tests in `bounds.test.ts` cover empty mesh and a fast-check property.
- Scope: 5 files, only this fix and its notes. No new dependency (`check:deps` OK, no package.json change). The text sits in the existing `<p>`, so font size is unchanged.
- The pre-build "Size in model units" in `CompatPanel.tsx:32` describes the planned volume before any mesh exists. It is not the post-build result line, so it is out of scope.
- Evidence: coder recorded targeted vitest, typecheck, build, playwright task 12 and check:deps passing. The full suites were not run; that is acceptable for this one-line UI change with targeted coverage.

No blockers.
