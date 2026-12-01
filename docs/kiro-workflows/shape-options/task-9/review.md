# Task 9 review (R12), commit ba36d8c

Evidence: coder notes and commit message (22 files / 262 tests, typecheck, build, check:deps pass). I did not re-run suites.

Browser check (local Vite, Chrome, device pixel ratio 1): loaded scratch/topfrontsideviewexampels front-1 (120x116), side-1 (112x112), top-1 (122x112), ticked "Fill enclosed outlines" on all three. The alignment frames read about 97 px before and about 824 px after, so the enlarged pixels reach the preview. The front slanted edge in the mask preview is a straight smooth slope, no one-pixel staircase. The top view's slanted corner is smooth too. Before/after screenshots exist in this folder (before/after mask preview and model, four PNGs); the before shows the staircase and the after does not.

Requirement check: R12.1 enlarge to 1024 before threshold: met (decodeImage, bilinear, pixel-centre aligned). R12.2 cap and limits: met (no enlargement at or above 1024; max 1024 for enlarged images; limits.ts unchanged except the new constant). R12.3 same pixels for preview, build, export: met, since enlargement is in decodeImage. R12.4 deterministic, empty mask rejected path untouched: met. R12.5 no new dependency, no network: met (diff touches only src/input).
The test bound is 0.15 source px (about 6 working px) rather than "about one working pixel". The coder explained the constant bias (8x8 coverage and 127 threshold) and asserts a per-row step limit of 2 px, which is what proves a clean slope. Accepted.

## Findings
- minor, src/input/image.ts / src/ui/Studio.tsx:27: the "Small drawing" warning compares the tight silhouette size to 64 px on the enlarged pixels. A silhouette that is really under 64 source px on a canvas under 1024 px is scaled up and no longer warns, although its real detail is still coarse. Not required by R12 and not a correctness failure; consider measuring against the source size in a later task.
- note, src/input/image.ts: memory: a 1024 square RGBA is 4 MiB per view, well inside the existing budget.
