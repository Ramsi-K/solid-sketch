# Task 6: Fixed head fixture and voxel diagnostic page

Written by the orchestrator session. The independent review is `review.md` and `review.json` next to this file. **Checkpoint A** (Ramsi's look at the page) comes after the review.

## Done
- Head fixture v1 in `src/reconstruction/fixtures.ts`: construction data, `HEAD_FIXTURE_VERSION = 1`, `hashMasks`, recorded hash `4bf5bfb0`. `docs/fixtures/head-fixture-log.md` records the parameters, the revision rule and the findings.
- `src/reconstruction/head.test.ts`: 9 tests (hash, one-pixel change changes the hash, bounding boxes against the written description, front and side tops and bottoms agree, ink amount, two-view reconstruction, determinism, nose reaches further toward the face than the cranium, head wider at ear height than at the neck).
- Diagnostic page: `src/ui/App.tsx`, `VoxelView.tsx` (Three.js `InstancedMesh` of cubes, orbit controls, four camera presets, axis arrows drawn on top), `MaskThumb.tsx`, `fixtureCatalog.ts` (+ 3 tests), `styles.css` (18px text, 52px buttons, 34px icons, short tooltips in the form "Name: short plain action."). Fixtures: Head (64^3), Steps with 2 views, Steps with 3 views, Cube (8^3).
- Added `src/vite-env.d.ts` and an empty favicon link (the only console error was a missing favicon).
- 97 tests pass across 7 files; typecheck and build pass.

## Browser check (Playwright MCP, Chromium, 1400x900)
Screenshots are in `screenshots/`.
- Head from the front matches the front mask (ears, jaw, neck). Red arrow right, green up, blue toward the camera.
- Head from the left side matches the side mask: face on the left, nose, chin bump, neck. Blue +Z arrow points left, red +X points at the camera.
- Head from the top: +Z points down the image (toward the front), +X right.
- Stepped fixture, two views: front shows the staircase rising to the right, left side shows the L step with the top-right empty. Both match their masks.
- Axes and mirroring pass for the stepped fixture and the head.

## Honest findings from looking
1. **The v1 head fixture has a defect:** the nose wedge floats, detached from the face, in the side mask. In 3D it becomes a separate 2,056-voxel slab (the head is 108,678 voxels). I did not change the fixture. The finding and a proposed v2 are in `docs/fixtures/head-fixture-log.md` for Ramsi to approve.
2. **Two-view boxiness is visible:** from above the head is a rounded rectangle, and the nose slab is as wide as the head. This is the documented ambiguity, and not a bug.
3. First screenshot: the axis arrows were hidden inside the mesh. Fixed by drawing them on top (`depthTest` off).

## Not done here
- No surfaced mesh yet (task 9 and later). Cubes are a diagnostic only, as agreed.
- The three-view stepped fixture and the cube were not screenshotted from every side. They are covered by the catalog tests (218 and 512 voxels).

## Dev server
Started with `npm run dev -- --port 5173 --strictPort`. It is left running for Checkpoint A.
