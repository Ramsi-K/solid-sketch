# Task Q7 coder notes: final check

Commit under test: `cdf0446` (code last changed in `8e894ce`). No source file was changed in this step.

## Ran (all once, results)
| Check | Result |
|---|---|
| `npm test` | 33 files, 351 tests passed |
| `npm run typecheck` | clean |
| `npm run check:deps` | OK (13 packages) |
| `npm run check:kiro` | OK (36 paths) |
| `npm run e2e` (build + Playwright, Chrome) | 24 passed, including the Q6 rounded-path tests, 17px text and 34px icon test, no-external-requests test |
| Browser verification, `q7-verify.mjs` (production preview, Playwright Chrome) | below |
| Blender 5.2.3 headless import, `q7-blender.py` | below |

## Browser verification (rounded path, resolution 128, Surface Smooth (distance), Rounded shapes on)
| Input | Build time | Vertices / triangles | Displayed W/H/D | Downloaded OBJ bounds |
|---|---|---|---|---|
| Built-in torso | 889 ms | 170,588 / 341,172 | 0.876 / 1.008 / 0.358 | 0.8756 / 1.0078 / 0.3576 |
| Built-in torso, Local depth on | 855 ms | 163,830 / 327,656 | 0.876 / 1.008 / 0.358 | 0.8756 / 1.0078 / 0.3576 |
| `scratch/topfrontsideviewexampels/` front-1, side-1, top-1 (Fill enclosed outlines on all three) | 843 ms | 161,424 / 322,844 | 0.996 / 0.999 / 1.002 | 0.9957 / 0.9992 / 1.0021 |

Displayed and OBJ bounds agree to the printed precision. Screenshots in this folder: `torso-128.png`, `torso-128-localdepth.png`, `drawn-128.png`. I looked at the torso and drawn-set screenshots: both show a smooth body, the label "Rounded field surface (assumption)", Local depth off, and a ready message. The torso shows the arms as separate rounded parts and a visible shoulder region; I did not judge the shoulder notch beyond that. The Local depth screenshot was not viewed.
Build time is from clicking Build to the ready message, one run each; it is not a memory measurement. Browser memory at 128 was not measured.

## Blender export check
`torso-128.obj` imported with Forward -Z, Up Y (confirmed as the importer defaults in 5.2.3), scene and object named `SolidSketch_torso-128`. Result: 170,588 vertices, 341,172 triangles, 0 non-manifold edges, volume 0.12656. World bounds: X 0.8756, Y 0.3576, Z 1.0078, so the model stands Z-up with the same size as the downloaded file. Used headless Blender, not the Blender MCP. The 12 MB OBJ files were deleted after the check and are not committed.

## Not done / only inspected
- Real organic drawings from Ramsi: not available, not a blocker.
- Resolutions 64 and 96 in the browser: covered only by the Q6 e2e (96 on the drawn set); not re-run here.
- Final acceptance, tasks.md tick and DevLog: left to the close step.
