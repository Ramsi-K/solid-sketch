# Task 10 review (R13, smooth distance surface), commit b991fe7

Verdict: approved. No blocking findings.

## Evidence
- Recorded: npm test 270 passed, typecheck clean, check:deps OK, e2e 8 passed, fixture experiment closed on 24/24 (commit message and coder-notes.md). Not re-run.
- Code read: `src/reconstruction/distance.ts`, `src/workers/build.ts`, `src/ui/Studio.tsx`, `src/ui/viewControls.tsx`. The voxel path in build.ts is unchanged (the smooth branch returns early). The triangle cap (`assertTriangleCount`) runs before the mesh buffers and `cellIndex` are allocated, and `distance.test.ts` covers the over-cap case. The outer layer is forced outside, so the mesh closes. No new dependency, no network use.
- Open points are stated in coder-notes.md: default is Blocks (voxel), matching R13.1. With Smooth, Rounded shapes and Smoothing are disabled and a visible note says so. Neither is applied, so the behaviour is safe and not silent.
- Browser check (local production build, headless Chrome, 1440x1100, the user's front-1/side-1/top-1 images, Fill enclosed outlines on, 128 grid):
  - Blocks: builds, 177,096 triangles, labelled "Surface: Blocks (voxel faces)", slanted edge visibly stepped.
  - Smooth: builds, 177,088 triangles, labelled "Surface: Smooth (distance)", slanted edge is a clean flat slope with no stair steps.
  - No external requests during the run.
  - No text under 17px in selects, labels, buttons or notes.
- before-voxel-faces.png and after-smooth-distance.png exist in the task-10 folder. Their sizes match my own renders (22,988 and 28,105 bytes).
- Fixture numbers are recorded in smooth-fixtures.json. Smooth is within 0.004 IoU of the hull, and up to 0.006 better on the 128 px images.

## Findings
- minor, src/ui/Studio.tsx: the Surface select tooltip reads "Surface: voxel faces keep the blocky grid, smooth follows the silhouette edges." It is longer than the "Name: short plain action." form. Optional trim.
- minor, src/ui/Studio.tsx: Rounded shapes stays switched on (aria-checked) while disabled under Smooth. That is harmless because it is ignored and the note explains it.
- note: the Windows shell guard blocked at 28 shells. I created scratch/guard-pause, ran `npm run reap-shells` (closed 30 shells), and deleted the file. scratch/ is not committed. A modified docs/kiro-workflows/image-input/task-8/mask-controls.png in the working tree is not from this task.
