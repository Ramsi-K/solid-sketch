# Solid Sketch: three drawings in, a 3D model out (built with Kiro)

**Try it:** https://ramsi-k.itch.io/solid-sketch · **Code:** https://github.com/Ramsi-K/solid-sketch

![The Rounded torso turning in the Solid Sketch viewer.](../images/itch/turntable-torso.gif)

Every character artist knows the reference sheet: the same figure drawn from the front, from the side and from above. I wanted a tool where you drop those three drawings in, press one button, and get a 3D shape you can take into Blender to sculpt and paint.

That is Solid Sketch. It runs in the browser, needs no account, sends nothing anywhere, and uses no AI at all. Every shape comes from classic geometry and image processing, so the same drawings always give the same model, byte for byte.

I built it for Kiroween 2026 in the Frankenstein category: a 2D mask editor, a 3D reconstruction engine and a 3D viewer with an OBJ exporter, stitched into one tool. And I built it with Kiro.

## What it does

1. Each drawing becomes a silhouette. You can clean it up: threshold, invert, pick the background colour, fill outlines, remove specks, flip, mirror, rotate, and upscale small drawings so slanted edges don't come out stepped.
2. You line the three views up with a frame on each drawing. A check tells you which rows of the front, side and top disagree.
3. Solid Sketch keeps only the space that falls inside all three silhouettes at once. That is a visual hull: the biggest shape that matches every view.
4. Pick a look. **Angular** gives crisp blocks, good for boxy objects and pixel-style models. **Rounded** assumes each slice is an oval, builds a smooth distance field, and extracts the surface with marching cubes, good for characters.
5. Download the OBJ and import it into Blender with Forward -Z and Up Y.

![Angular and Rounded on the same head drawings.](../images/itch/angular-rounded.gif)

## Why the third drawing matters

I started with front and side only, because that is what most sheets have. Then thin blades appeared beside my test head. The side view only knows how deep *everything* at a given height is, so a narrow ear gets the depth of the whole head. Adding the top view fixed most of it. On six test shapes made in Blender, extra volume dropped from 36.5% to 15.0% on the head, from 53.0% to 16.8% on the torso, and from 49.8% to 1.6% on the mug (`docs/kiro-workflows/reconstruction-core/checkpoint-c/`). So in Solid Sketch, three views are the default, and front-plus-side is a separate mode with a warning.

## How Kiro made it possible

This is the part I want to talk about, because I leaned on Kiro IDE for nearly everything, and the repo keeps the receipts.

### Specs: the plan I could argue with

Kiro turned my ideas into seven specs in `.kiro/specs/`: reconstruction core, image input, app, shape options, reconstruction quality, workspace layout and submission. Each has requirements written in EARS form ("WHEN … THE SYSTEM SHALL …"), a design and a task list. Every requirement comes with a property-test idea, and one requirement in every spec says: no AI at runtime, anywhere.

The specs were where I did my best thinking. When the first version of the 3D output looked blocky, I didn't just ask for "better". Kiro wrote a reconstruction-quality spec with two separate research questions (surface quality and shape quality), a small set of candidate methods, measurable gates, and an early stop/go checkpoint so a bad idea couldn't eat my week. I pushed back on its first draft five times (a weak metric, a reference it didn't really have, a smoothing scale it had changed without saying so) and it revised every point in the spec before any code was written.

### Steering: the rules it never forgot

Seven steering files in `.kiro/steering/` hold the rules that apply to everything: the product rules (no runtime AI, everything local), the axis and sampling conventions for the geometry, big readable UI (text at least 17 px, icons at least 34 px), the folder layout, how to commit safely when several agents share one working tree, and how to write the DevLog. I wrote these once, and every agent in every workflow followed them.

### Agent hooks: automation that guarded the project

Five hooks in `.kiro/hooks/`:
- **test-on-save** runs the affected tests whenever geometry code is saved.
- **guard-kiro-not-ignored** checks that `.kiro/` never gets git-ignored, so the specs stay public.
- **shell-leak-warning** and **shell-leak-guard** count leaked Git Bash shells and block commands before Windows runs out of consoles. They fired many times during long workflows and saved hours of mysterious failures.
- **devlog-after-task** asks for a factual DevLog entry after every task.

### Workflows: one agent builds, another reviews

This is the feature I relied on most. Kiro ran each spec as a workflow: a planner broke the work down, a coder agent implemented one task, a separate reviewer agent checked it, and a close-out step ticked the task, wrote the DevLog and pushed. The repo holds 67 review verdicts in `docs/kiro-workflows/`.

The reviewers caught real bugs before I ever saw them:
- After **Rotate 90°**, toggling Mirror flipped the frame the wrong way, so it no longer lined up with the mask.
- The **Escape** key listener for frame dragging leaked, and could undo a later mask change.
- Two nearly equal legs could be treated differently by Local depth, because the "main body" test had zero tolerance.
- A task tried to skip **marching cubes** even though the spec's own rule said it should be built. The reviewer sent it back, and it turned out to fix six broken meshes.

When I tested the app myself and found six bugs (an all-white image blanked the page, the aspect lock ignored typed sizes, and more), one workflow reproduced each one, wrote a test that failed first, fixed it and had it reviewed. Workflows stopped at the review checkpoints I asked for and waited for my decision before going on.

### MCP servers: Blender and a real browser

- **Blender MCP.** Kiro built my six test shapes (head, torso, bottle, mug, crate, chair) in Blender by script, rendered their front, side and top drawings, and recorded their true shapes as ground truth (`tools/blender/make-shape-fixtures.py`). Later it imported the app's own OBJ exports back into Blender and measured them, to prove the axes and sizes come out right.
- **Playwright MCP.** Kiro drove a real browser to check the app and take screenshots for the reviews. The same Playwright setup runs the browser tests and captured the README and itch.io images and the turntable GIF.

### Measured, not guessed

Kiro measured the quality work instead of eyeballing it. Against the Blender reference surfaces at the 128 grid, the 95th-percentile surface angle error dropped from 60.5° to 34.9° on the torso and from 47.3° to 26.8° on the head with the new Rounded pipeline (`docs/kiro-workflows/reconstruction-quality/task-Q5/results-s4.json`). Behind that are 108 property-test assertions (fast-check), 376 unit tests and 41 browser tests.

### Memory and the DevLog

Kiro's memory kept my standing preferences across sessions (commit and push regularly, clean up leaked shells myself, never name other products in the repo), so I didn't have to repeat them. And `DEVLOG.md` holds the whole story, newest first, including what went wrong and how it was fixed.

## What silhouettes can't do

A silhouette can't see inside a cup or the eye sockets of a face. Solid Sketch gives you an honest base form from your drawings. The sculpting is still yours, in Blender, and that is the point.

Try it at https://ramsi-k.itch.io/solid-sketch. Load the head, click Rounded, download the OBJ.
