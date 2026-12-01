# Task Q6 coder notes: app integration of the rounded field path

## Design decision (reported; the brief left the control details open)
No new Surface option. The path sits behind the existing controls: **Surface = Smooth (distance) with Rounded shapes on** runs the rounded field path. Everything else is unchanged:
- Blocks (any Rounded / Smoothing setting): unchanged (`build.ts` branches only when `surface === 'smooth' && rounded`).
- Smooth (distance) with Rounded off: unchanged distance surface.
- Before this task the Rounded switch was disabled and shown off under Smooth (distance). It is now enabled there; that is the visible behaviour change. Under Smooth the Smoothing select stays disabled (the path has its fixed physical radius 0.016; the old Smoothing levels 0/3/8 relate only to Blocks).
- Resolution: entering the path (turning Rounded on under Smooth, or choosing Smooth with Rounded on) sets 128; loading an example or an upload while the path is active also gives 128 (8-grid examples stay 8). 64 and 96 stay selectable. Other paths keep 64.
- New **Local depth** switch, off by default, enabled only on the rounded field path (disabled and off otherwise). Turning it on shows an assumption warning; the result page shows the notes returned by the pipeline (`ROUND_FIELD_NOTE`, plus `LOCAL_DEPTH_NOTE` when on). The result says "Surface: Rounded field (assumption)". Page text explains the path and that the shape is not shown by the drawings.
- The OBJ `# Source:` line records "assumed rounded field surface (marching cubes, smoothing radius 0.016, local depth on/off)". The existing OBJ writer is unchanged.
- Not claimed: that marching cubes looks better (the page text does not say so). The known limitations of local depth (torso arm thinner than drawn; notch at the arm top) are in the Q5 notes; the warning says "Thin parts can come out slightly thinner than drawn".

## Changes
- `src/workers/build.ts`: `localDepth` input, `BuildOutput.path` (`'blocks' | 'smooth' | 'rounded-field'`) and `notes`; rounded field branch calls `reconstructRound` with `extractor: 'mc'`, `COMBINED_SMOOTHING`. Runs in the existing worker; no worker file change.
- `src/ui/Studio.tsx`: controls, labels, default resolution, result labelling.
- `src/workers/build.test.ts`: new test (path label, notes, local depth off equals default bytes, smoothing level ignored on the path, other paths still label blocks/smooth).
- `e2e/studio.spec.ts`: two existing tests adjusted for Rounded now enabled under Smooth; new tests for torso, head, bottle (default 128, labels, local depth off by default, displayed dimensions match downloaded OBJ bounds within 0.0006, the torso with Local depth on: stale state after the toggle, assumption text, OBJ bounds) and for `scratch/topfrontsideviewexampels/` front-1, side-1, top-1 with Fill enclosed outlines at 96 (bounds match; screenshot `drawn-set-rounded-field.png`, opened: a plausible rounded shape).

## What I ran
- `vitest run src/workers src/ui src/export`: 6 files, 36 tests passed.
- `npm run typecheck`: clean. `npm run check:deps`: OK (13 packages).
- `npm run e2e` (build + Playwright, Chrome): first the subset (8 passed), then `playwright test` full: 24 passed, including the size-rule test (text 17px, icons 34px) and the no-external-requests check.
- Shell guard: hook reported leaked shells once; ran the guard-pause procedure and `npm run reap-shells` (closed 30 shells), then continued.
## Not run / only inspected
- Not run: full `npm test` (Q7), `quality:s4` (no reconstruction change in this task), Blender import (Q7). Hashes untouched because no file in `src/reconstruction/` changed.
- Not measured: browser worker time and memory at 128 (the e2e builds passed within the 30 s expect timeout; torso at 128 test took 3.2 s in total including the second build for local depth). Only the drawn-set screenshot was opened; the torso, head and bottle previews were checked by assertions (labels, bounds), not by eye.
- The torso shoulder notch and the thinner arm with local depth on remain Q5 limitations; I did not look at them in the app view.
