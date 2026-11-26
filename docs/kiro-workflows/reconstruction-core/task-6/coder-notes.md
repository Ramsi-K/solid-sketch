# Task 6: Fixed head fixture and voxel diagnostic page

Written by the orchestrator session. The independent review is `review-round-1.md` and `review-round-1.json` (first pass) and `review-round-2.md` and `review-round-2.json` (follow-up) next to this file. **Checkpoint A** (Ramsi's look at the page) comes after the review.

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

## After review round 1 (commit `db325d2`)
Verdict: **changes-requested**, by a separate reviewer agent. One blocker, one minor, two notes. The reviewer reproduced the detached nose (side mask 28,836 + 475 pixels; voxels 108,678 + 2,056), confirmed the hash test has teeth, confirmed the 0.40 to 0.38 pre-v1 change is honestly described, and confirmed that the coder did not change the fixture and waited for Ramsi.

Follow-up work (this commit):
1. **Blocker fixed:** screenshots added for Cube and Steps with 3 views (`cube-iso.png`, `stepped3-iso.png`, `stepped3-top.png`). The three-view top view shows the notch at the +X, +Z corner, matching its top mask.
2. **Minor fixed:** `VoxelView.tsx` now disposes everything on rebuild and on unmount through `clearGroup` (InstancedMesh, line and mesh geometry and materials, including the arrow helpers).
3. **Note fixed:** the Steps tooltips now start with the same names as the button labels.
4. **Head fixture v2, approved by Ramsi:** the nose wedge's back vertices moved into the face. v1 is kept in code and tests. Hashes: v1 `4bf5bfb0`, v2 `4faaf036` (recorded from the first generation). Tests assert the v1 side mask has two pieces and v2 has one, and that the reconstruction code is unchanged (v1 still gives two voxel pieces, v2 gives one). No gap-filling was added. New `connectivity.ts` with tests.
5. **Wide-nose limit kept visible:** the head example shows a note, "the nose is as wide as the head at nose height", covered by a catalog test.

## Mistakes I made in this follow-up
- My proposed v2 coordinates from the last turn would not have connected the nose: the face edge at nose height is x 0.19 to 0.245, and my example back edge was at 0.17 to 0.20. I caught it by calculating before editing, then by a connectivity test. The log says so.
- A regex edit of `head.test.ts` swallowed the Vitest import, and the suite failed to load. I restored the import. No effect on committed code.
- v2's depth changed from 0.9013 to 0.8970 because the nose wedge's tip pixel changed by one pixel. Noted, not a problem.

## Checks run
- `npm test`: 8 files, 106 tests passed. `npm run typecheck`, `npm run build`, `npm run check:deps` pass.
- Browser: v2 head from the left and iso views (screenshots `v2-head-left.png`, `v2-head-iso.png`).

## After review round 2 (commit `41c26c5`)
Verdict: **approved**, by a separate reviewer agent, run after the commit. No blockers; nothing from round 1 remains open. The reviewer rendered my first, wrong v2 example itself and confirmed it still leaves two pieces (side 28,836 + 652; voxels 109,118 + 2,878), and found no tuning in the v2 change.
- Note taken: the log said the wrong example was "caught before anything was committed", but it was committed in the log as a proposal (`db325d2`). The log now says so.
- Note taken: the wide-nose note was below the fold at 1400x900. It now sits directly under the description.
- Both are small edits made after the review; the Task 7 review covers them.
