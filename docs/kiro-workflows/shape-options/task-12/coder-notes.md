# Task 12 coder notes

## Reproduction
Torso example, Surface = Smooth (distance), Build. The page printed the reconstruction volume size (`result.output.size`); the downloaded OBJ's vertex extents differ (depth off by 0.0019 in the test run).

## Regression test (written first)
`e2e/studio.spec.ts`: "displayed dimensions match the downloaded OBJ bounds, smooth surface (task 12)" and the voxel twin. It builds the torso, reads the displayed width, height, depth, downloads the OBJ, parses `v` lines and compares within 0.0006 (3-decimal display, 6-decimal OBJ).

Failing before the fix: the smooth test failed with `Expected <= 0.0006, Received 0.001898999999999984` (depth). The voxel test had a wrong option value on that first run (`blocks` instead of `voxel`; timed out), so it did not run against the unfixed code; the volume equals the voxel mesh bounds by construction, so no failure is expected there.

## Fix
- `src/reconstruction/bounds.ts`: `meshExtents(mesh)`, one pass over `positions`, no copy, null for an empty mesh.
- `src/ui/Studio.tsx`: the result line shows `meshExtents(mesh)` (falls back to the volume size for an empty mesh).
- `src/reconstruction/bounds.test.ts`: empty mesh, and a fast-check property that extents equal the per-axis vertex min/max.

## Ran
- `npx vitest run src/reconstruction/bounds.test.ts src/ui`: 5 files, 19 tests passed
- `npm run typecheck`: pass
- `npm run build`, then `npx playwright test -g "task 12"`: 2 passed
- `npm run check:deps`: OK
Not run: the full vitest and full Playwright suites.
