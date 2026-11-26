# Handoff: Kiroween 2026, second entry — Solid Sketch (Frankenstein)

Paste this whole file as the first message in a new Kiro IDE session. It is self-contained.
Solid Sketch is a working name, not a confirmed naming decision. This is a new handoff;
the original `skeleton-crew-HANDOFF.md` must remain untouched.

## Who I am and how I work

- I'm **Ramsi** (she/her). This is my second Kiroween Hackathon 2026 entry. My first is
  **WordArt Revival** (Resurrection): https://ramsi-k.itch.io/wordart-font-generator,
  repo `Ramsi-K/wordart-revival`, built in Kiro IDE.
- **Run commands yourself.** Don't hand me long command lists.
- **Take the lead, but never skip specs to save credits.** Show me pictures or a running app,
  not walls of text: "words are doing nothing for me, set up a localhost thing."
- **Never mention other AI tools or assistants anywhere:** repo, commits, DevLog or posts.
  Keep factual disclosures of reused work, dependencies and licenses accurate.
- **UI:** short plain tooltips ("Name: short plain action."). Don't paste my requests into
  the UI. Text at least 17px, icons at least 34px. Start big and accessible.
- Downloads must match the current visible result. Never export an old reconstruction while
  displaying newer input settings.
- **DevLog:** openly enthusiastic about Kiro, with concrete evidence for every claim.
  Record failures, corrections and limitations too. Newest entry first.
- **Assets:** no generated art. Use squares, lines, circles, CSS and SVG for the interface
  and procedural geometric fixtures. User-uploaded drawings are reconstruction inputs.
- **Credits are tight:** small tasks, one review pass per task, affected tests during
  iteration, full relevant suite before review. Fix actual failures without repeating broad
  reviews for unchanged work. Record credit use per phase when available; don't invent it.

## The project

**A browser tool that turns aligned 2D orthographic silhouettes into an inspectable,
exportable 3D mesh.**

Frankenstein angle: connect a 2D image/mask editor, a volumetric reconstruction pipeline,
and an interactive 3D viewport/exporter in one coherent workflow. Demonstrate the actual
connections and why they help artists prototype forms. A pile of libraries alone is not
the category story.

### Core user journey

1. Load a built-in example or import front, side and top PNG/JPEG images.
2. Extract silhouettes using transparency or a background threshold, with a visible mask
   preview and invert/reset controls.
3. Assign views and align their scale, position and common origin using a grid, guides
   and linked dimensions. Let users see and correct incompatible silhouettes.
4. Reconstruct a coarse visual hull; expose a bounded quality/resolution control.
5. Inspect the mesh by orbiting, zooming and switching between front/side/top and an
   isometric camera preset. Provide solid and wireframe views and a reset camera action.
6. Export the current mesh. Proposed first format: OBJ; add GLB only after the complete
   first-format path works and time permits. Document axes, scale and units.

**Projection distinction:** front/side/top orthographic views are the initial reconstruction
inputs. Isometric is initially a preview camera. An isometric drawing can constrain a hull
only with an explicitly supported camera direction and alignment model. Do not silently
treat an arbitrary isometric or perspective image as a front view, or promise accurate
3D recovery from one drawing. Additional calibrated orthographic directions are stretch scope.

### Reconstruction approach to prove first

- Initial proposal: a voxel visual hull. Project each candidate voxel into each aligned
  silhouette; retain only voxels consistent with every supplied view. Extract a surface
  mesh from the retained volume. Choose the extraction implementation after a small spike.
- Write down one coordinate convention, projection mapping, pixel sampling rule and
  object bounding volume before implementing. Preview and export share that convention.
- Visual hulls approximate the volume supported by silhouettes. Hidden concavities and
  internal detail cannot generally be recovered. Texture synthesis, rigging and automatic
  semantic interpretation are outside the MVP.
- Begin with a cube and an asymmetric stepped shape so swapped axes, mirrored views and
  incorrect offsets are obvious. Prove reconstruction and export before polishing the UI.
- Empty intersections, invalid inputs and memory limits need clear messages, not crashes.
  Preserve the last successful result with an explicit stale state when inputs change.

### Proposed stack and boundaries

- Vite, React, TypeScript; Canvas 2D for input masks/alignment; Three.js for mesh preview
  and export; a Web Worker for reconstruction so the interface remains responsive.
- Validate library choices and installed APIs during setup. Keep the geometry core pure
  and independent of React, the worker wrapper and the viewport.
- Local browser processing, no login or server required for the MVP. No AI features in
  the app. Uploads stay on the device; verify this before making a privacy claim.
- Static build for itch.io and/or GitHub Pages. Test worker loading, asset paths and
  downloads on the actual chosen host, including an itch iframe if used.
- No rooms, lobby, timers, bots, multiplayer transport, Supabase or second game.

## Submission checklist

Official rules checked November 26, 2026:
https://kiroween.devpost.com/rules

- Deadline: December 4, 2026, 2 PM PST / December 5, 3:30 AM IST; no extensions.
- Enter Frankenstein: combine unexpected technologies into a useful app. Separate entries
  must differ substantially. The two-app folder rule belongs only to Skeleton Crew.
- Build during the submission period using Kiro; disclose reused work and respect licenses.
- Supply a functioning app URL, feature description and judge testing instructions.
- Make GitHub public for submission, with complete source, assets, instructions and a
  detectable open-source license. Include root `/.kiro`; do not ignore it or its children.
- Provide a public YouTube demo under three minutes, showing the working app; use only
  permitted media.
- Explain actual Kiro use: specs, steering, hooks, MCP, property tests, powers and agents;
  compare environments only if tried.
- Optional blog: publish during submissions, mention Kiroween 2026, supply URL.
- Optional social: Ramsi writes it; start `#KiroweenHackathon26`, describe Kiro's impact,
  supply URL. Crew bonus requires a qualifying Crew app and repo; IDE use alone doesn't qualify.
- Keep judge access free through January 29, 2027; provide English materials or translations.
- Judging weights: impact, implementation, design, innovation and presentation, equally.

**Project preferences carried forward:** MIT license; private repository while building,
public before submission. WordArt's remaining video, blog, DevLogs and form still take
priority; check its README before assuming that work is finished. Keep this project's
submission evidence separate.

## Plan: roughly five build days plus one or two submission days

| Phase | Work and exit condition |
|---|---|
| Day 1 | Repo, steering, hooks, powers/MCP check. Spec 1: coordinate conventions and reconstruction feasibility; requirements, design and tasks approved by me. Produce a coarse mesh from deterministic masks and export it. |
| Day 2 | Spec 2: image import, mask extraction and silhouette alignment. Show the complete input-to-mesh path in localhost. |
| Day 3 | Worker integration, responsive progress/cancel, error handling, mesh inspection and first export format. |
| End of Day 3 | Checkpoint: can a judge load a sample, adjust alignment, reconstruct, inspect and export without help? If not, cut stretch features and repair this path. |
| Days 4–5 | Accessibility, visual polish, limits, meaningful property tests, sample fixtures, host checks and export re-import verification. |
| Days 6–7 | Publish, README, demo video, Kiro write-up, blog, DevLogs and Devpost form. Leave time before the deadline. |

If the feasibility spike fails, show the evidence and propose the smallest viable correction
before expanding the build. Don't silently replace reconstruction with a decorative viewer.
Cut advanced view calibration, smoothing and extra export formats before cutting alignment,
the working reconstruction, preview or one verified mesh export.

## Setup checklist — in order

1. **Repo:** inspect the current workspace first. Intended new project location:
   `C:\Users\ramsi\OneDrive\Documents\Github Projects\<confirmed-name>`.
   Create a private GitHub repo, MIT `LICENSE`, README and `DEVLOG.md`. Don't overwrite an
   existing folder or assume the working name was approved.
2. **Ignore rules:** `node_modules/`, `dist/`, `scratch/`, `.agents/`, `*.stackdump`,
   `.playwright-mcp/`; never `.kiro/` or its contents. Inspect WordArt's
   `tools/check-kiro-not-ignored.mjs`, adapt it and run it before every commit.
3. **Steering in `.kiro/steering/`:** keep files short and specific.
   - `product.md`: audience, Frankenstein combination, MVP, no runtime AI, exclusions.
   - `tech.md`: stack, commands, worker/memory budget, Vitest `maxWorkers: 6` as an upper
     limit; affected tests during iteration, full suite once before review; bound long commands.
   - `structure.md`: `src/input/`, `src/alignment/`, `src/reconstruction/`, `src/workers/`,
     `src/preview/`, `src/export/`, `src/ui/`, `public/examples/`, `tools/`, `docs/`.
   - `reconstruction.md`: axes, units, projection/sampling rules, mask transforms, volume
     bounds, resolution limits, surface extraction, determinism and known limitations.
   - `design.md`: big by default, shapes only, accessible controls and useful visual feedback.
   - `devlog.md`: evidence, failures, newest first, no invented Kiro claims.
   - `specs.md`: EARS requirements; a property-test idea for every rule over many inputs;
     small ordered tasks that each leave the app working. Select meaningful properties.
4. **Hooks in `.kiro/hooks/`:** inspect WordArt's versions before copying; verify hook
   event names and behavior in the installed Kiro IDE rather than assuming compatibility.
   - **Shell-leak guard:** carry over `tools/reap-shells.mjs` (`--guard`, `--clean`) and
     `.kiro/hooks/shell-leak-warning.json`. The original workflow reports a Windows Git Bash
     console limit of 32, warning at 24 on SessionStart and blocking at 28 on PreToolUse.
     Treat those as inherited thresholds to validate. Preserve the documented cleanup:
     create `scratch/guard-pause`, run `npm run reap-shells`, remove the pause file.
     Inspect cleanup targets and avoid terminating unrelated user processes.
   - **`.kiro` not ignored** guard before commits.
   - **DevLog reminder** after each task.
   - **Targeted tests on save** for reconstruction/alignment/export files. Debounce and
     prevent overlapping processes; don't start the full suite on every save.
5. **MCP:** use Playwright MCP for real browser flows, screenshots, keyboard operation,
   sample loading and download checks. Canvas/WebGL needs visual inspection plus geometry
   assertions; DOM checks alone are insufficient. No multiplayer or Supabase tooling needed.
6. **Powers:** check the catalogue once at the start. Use relevant frontend, testing or
   graphics powers if available and useful; record which were actually used and why.
   Don't install unrelated integrations to pad the write-up.
7. **Fixtures:** procedural silhouettes with known dimensions and asymmetric features;
   include built-in examples so judges need no account or image preparation. Record any
   third-party fixture provenance and permissions.
8. **Workflow records from task 1:** save coder notes, review and verdict to
   `docs/kiro-workflows/<spec>/task-N/`. Use repo-relative paths. The original handoff reports
   this was useful in WordArt; retain concrete evidence rather than undocumented claims.
9. **Testing:** set up Vitest and fast-check for the pure pipeline, plus a few purposeful
   Playwright end-to-end runs. Prove preview/export agreement by inspecting exported data
   and re-importing a real exported file.

## Meaningful validation

- **Mask/alignment:** known alpha and threshold inputs produce expected masks; reset
  restores transforms; corresponding shared dimensions agree. Test boundary sampling,
  non-square images, flips, offsets and out-of-range inputs.
- **Visual hull properties:** for fixed bounds/resolution, retained voxels satisfy every
  active mask; adding another constraint cannot add occupied voxels; permuting view order
  does not change occupancy; identical inputs produce identical occupancy.
- **Independent fixtures:** cube dimensions within voxel tolerance; an asymmetric shape
  catches axis swaps/mirroring. Check an empty intersection, all-empty masks, boundary-touching
  shapes and maximum supported resolution. Don't assert exact recovery of invisible concavities.
- **Mesh/export:** finite coordinates, valid indices and no degenerate faces under the
  chosen extraction contract. Check face orientation and normals. Compare bounds, scale
  and orientation after export/re-import; test watertightness only where the mesher promises it.
- **Worker/UI:** cancel or supersede a reconstruction without allowing an old result to
  overwrite a newer one; bounded memory; clear progress/error/stale states. Prevent export
  of a result that doesn't match current inputs unless the user explicitly selects it.
- **Browser acceptance:** sample → alignment change → reconstruct → orbit/isometric preset
  → download → re-import. Also test an uploaded image, an invalid file, keyboard controls,
  and the hosted build. Keep performance measurements tied to actual device/resolution.

## WordArt lessons to preserve

- **16 GB memory:** IDE crashes happened. Cap test workers, reduce further if needed, close
  finished test processes, and run the full suite with little else open. Budget voxel arrays
  and mesh buffers too; avoid unlimited resolution and duplicate allocations.
- **Shell leaks:** use the inspected guard/cleanup above. Don't redirect cleanup output.
- **Python:** don't launch bare `python` and leave a REPL hanging. Use an explicit interpreter
  and script if Python is needed. The old FontForge venv is
  `C:/Users/ramsi/Tools/fontforge-mcp/.venv/Scripts/python.exe` and reportedly has Pillow;
  don't make that unrelated venv a dependency of this browser project.
- **Git:** `git add -A` once committed personal local files. Stage specific paths and inspect
  the staged diff. Keep scratch work and local uploads out of commits.
- **UI:** start large; don't wait for repeated requests to enlarge it.
- **Judges test alone:** one-click built-in example, no account, obvious next step, useful
  output without preparing drawings. Test from a fresh browser session.

## Kiro workflow and write-up

**Default to Kiro IDE**, where I'm already comfortable. Don't switch to Crew to chase a
bonus or manufacture an IDE-versus-Crew comparison. Crew exploration is optional later.

For each spec: requirements → design → small tasks → my approval → implementation with
coder notes → targeted validation → one review → fix findings → saved verdict and DevLog.
Keep previews available at meaningful checkpoints. Use focused context and reuse verified
results; credit-saving must not remove specs or the end-to-end check.

Record concrete examples as they happen: a steering rule that prevented a coordinate bug,
a hook that caught a missing `.kiro` file, a property test that found an alignment failure,
or a browser check that exposed a broken export. Include failed approaches honestly.
Only describe features and Kiro tools actually used; mark untried tools as unused.

## First session actions and unresolved choices

Inspect the workspace and applicable local instructions. Confirm the repo/name from any
existing user decision; otherwise keep Solid Sketch provisional. Inspect reusable WordArt
workflow files, establish the specs and show a small running feasibility preview.

Resolve through the spike where possible: practical voxel resolution/memory budget,
surface extraction implementation, first export format and host compatibility. Proposed
defaults are three orthographic views, an isometric preview preset, OBJ export and a static
browser build. Ask me only for decisions that remain material; don't reopen the settled IDE
preference or add multiplayer work.
