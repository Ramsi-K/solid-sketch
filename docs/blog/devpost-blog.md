# Solid Sketch: three drawings in, a 3D model out, built with Kiro

**Try it:** https://ramsi-k.itch.io/solid-sketch · **Code:** https://github.com/Ramsi-K/solid-sketch

![The Rounded torso turning in the Solid Sketch viewer.](../images/itch/turntable-torso.gif)

## Why I built it

Generative AI is arriving in game development fast, and it raises real questions about creative ownership, transparency, and the role of artists. At the same time, solo developers are drowning in production work. A big studio has pipelines and technical artists. A solo developer has to make every asset themselves, and blocking out a first 3D mesh from concept art is slow, repetitive work.

I wanted to see whether AI could help me build a creative tool that takes that grunt work away while leaving every creative decision with the artist.

Solid Sketch is the result. You draw a character or an object from the front, the side and the top, the classic reference sheet, and Solid Sketch turns those three drawings into a solid 3D base mesh you can take into Blender to sculpt, colour and finish.

Kiro helped me build it. The app itself uses no AI at all. Every shape comes from classic geometry and image processing, so the same drawings always give the same model, byte for byte, and every part of it comes from the artist's own drawings. It runs in the browser with no account, no uploads and no server.

## What it does

1. **Load three drawings,** or start from a built-in example: head, torso, bottle, mug, crate or chair.
2. **Clean up each silhouette:** threshold, invert, pick the background colour, fill enclosed outlines, remove stray specks, flip, mirror, rotate, and upscale small drawings so slanted edges don't come out stepped (or keep upscaling off for pixel art).
3. **Line up the views** with a frame on each drawing: drag it, lock its shape, match the side to the front height, with a guide grid across all three. A check marks the rows where the front, side and top disagree.
4. **Pick a look.** Angular gives crisp blocky shapes for objects and pixel-style models. Rounded gives smooth shapes for characters. Fine-tune with the surface type, rounded shapes, local depth for separate arms and legs, depth and resolution up to 128 cubed.
5. **Export.** Inspect the model from any side, solid or wireframe, then download an OBJ and import it into Blender with Forward -Z and Up Y.

![Angular and Rounded on the same head drawings.](../images/itch/angular-rounded.gif)

## How it works

- **Masks.** Each drawing becomes a black-and-white silhouette: thresholding, optional bilinear upscaling, flood fill for enclosed outlines, connected-component speck removal.
- **Visual hull.** The model space is a grid of voxels. A voxel is kept only if it falls inside all three silhouettes at once. That gives the strict hull: the largest shape that matches every view.
- **Rounded.** Each horizontal slice is assumed to be an oval fitted to the front and side widths. It is built as a continuous signed distance field, smoothed with a Gaussian filter, and turned into a mesh with marching cubes.
- **Export.** An OBJ in model units, height 1, with axes that match Blender's importer.

It is a proper Frankenstein of a tool: 2D image processing, a 3D reconstruction method from computer vision, a surface method that came from medical CT and MRI imaging, a React editor and a real-time Three.js viewer, all stitched into one page.

## Why the third drawing matters

I started with front and side only, because that is what most reference sheets have. Then thin blades appeared beside my test head. The side view only knows how deep _everything_ at a given height is, so a narrow ear gets the depth of the whole head. A narrow thing with a long depth is a blade.

![One slice of the test head seen from above: the true head, the strict hull and a round section from front and side, then the strict hull from front, side and top.](../kiro-workflows/reconstruction-core/checkpoint-c/slice.svg)

The top view is the one drawing that knows how deep each part is at a given width. Kiro built six test shapes in Blender and measured the result against their true geometry:

| Shape        | Front and side      | Front, side and top |
| ------------ | ------------------- | ------------------- |
| Head         | +36.5% extra volume | +15.0%              |
| Torso        | +53.0%              | +16.8%              |
| Bottle       | +27.8%              | +4.4%               |
| Mug          | +49.8%              | +1.6%               |
| Crate, chair | exact               | exact               |

So in Solid Sketch, three views are the default, and front plus side is a separate mode with a warning.

Rounding taught me the same lesson from the other side. Oval slices took the head from 15% extra volume to about 4%. Then we ran them on the crate and the chair, and they cut away about a fifth of each, from shapes the plain method already got exactly right. Rounding is a bet on what kind of object you drew. That is why the app has two looks, Angular and Rounded, and labels rounding as an assumption.

## How Kiro made it possible

I leaned on Kiro IDE for nearly everything, and the repository keeps the receipts.

## Development with Kiro

### Specs

I like working with multiple small specs, each addressing a specific problem, and then building workflows around them with Kiro as the orchestrator.

Getting Kiro to work this way was initially a challenge. My first spec was supposed to cover the reconstruction core, but it grew considerably beyond what I had intended. I spent several hours and a substantial number of credits on planning alone.

Eventually, I developed Solid Sketch across seven specs: reconstruction core, image input, app, shape options, reconstruction quality, workspace layout and submission. One requirement remained consistent throughout: absolutely no AI at runtime.

The reconstruction quality spec was probably the most interesting one to work on. The initial rounded meshes had terrible terracing, visible ridges and arms that looked like slabs. I had already conducted some experiments offline, which I asked Kiro to investigate alongside the existing implementation.

We separated the problem into two areas: surface quality and shape quality. I went through five rounds of revisions with Kiro, questioning everything from the proposed metrics and smoothing parameters to the choice of surface extraction algorithm.

Having measurable acceptance criteria and an early checkpoint was particularly important here. I didn't want to spend the remainder of the hackathon implementing an algorithm that might not even improve the reconstruction.

### Steering

I accumulated seven steering files over the course of the project, covering product requirements, coordinate systems, sampling conventions, UI requirements, repository structure, Git practices and documentation.

Some of these came out of necessity. When multiple agents are working on the same repository, even something as mundane as committing changes needs a set of rules.

The coordinate system conventions were especially important for Solid Sketch, since the orientation and dimensions of the reconstructed mesh needed to remain consistent between the application preview, OBJ export and Blender.

### Agent hooks

One particularly annoying problem I encountered on Windows was the accumulation of Git Bash processes during longer agent workflows. This eventually led to two dedicated hooks for detecting and preventing shell leaks.

By the end of the project, I had five hooks:

- **test-on-save:** Runs relevant tests when geometry code changes.
- **guard-kiro-not-ignored:** Ensures the `.kiro/` directory remains tracked.
- **shell-leak-warning:** Detects accumulated Git Bash processes.
- **shell-leak-guard:** Prevents further commands when too many shells are open.
- **devlog-after-task:** Records development progress after each task.

### Workflows

Workflows are my favourite feature in Kiro and were a major reason I wanted to participate in this hackathon.

My preferred setup is to have a planner, a coder and a separate reviewer, with Kiro coordinating the process. The coder implements a task, the reviewer evaluates it against the spec, and any issues are addressed before moving on.

There are 67 review verdicts in `docs/kiro-workflows/` from the development of Solid Sketch.

Some interesting issues caught during these reviews were:

- Mirroring an image after rotating it by 90° caused the frame and mask to become misaligned.
- An Escape key listener persisted after frame dragging and could undo a subsequent mask change.
- Two almost identical legs could be reconstructed differently because the local depth algorithm lacked a tolerance.
- An implementation task attempted to skip marching cubes despite meeting the conditions for implementing it. Marching cubes subsequently resolved issues with six meshes.

Of course, having a separate reviewer doesn't eliminate the need to test the application myself. During one testing session, I identified six bugs, including an entirely white image blanking the page and the aspect ratio lock ignoring manually entered dimensions.

I ran a dedicated workflow to reproduce these issues, write regression tests and implement the fixes.

I also incorporated checkpoints between stages. This allowed me to test the application, experiment with the controls and decide what needed to change before starting another implementation stage.

One feature I considered was adding an isometric image as a fourth reconstruction view. I used Kiro's investigation recipe to conduct a feasibility study before committing to another spec. The estimated improvement was small enough that I decided to leave it out.

### MCP servers

I used two MCP servers extensively during development: Blender and Playwright.

**Blender MCP**

Coming from a mechanical engineering background, I wanted to evaluate the reconstruction against known geometry.

I used Blender to generate six reference models, render their front, side and top silhouettes, and establish ground-truth geometry. These silhouettes were then used as inputs to Solid Sketch.

I also imported the reconstructed OBJ files back into Blender to verify their dimensions and orientation.

**Playwright MCP**

Playwright was particularly useful for reviewing UI changes. The agents could interact with the application in a browser and capture screenshots as part of their implementation and review tasks.

I also used Playwright to capture the application screenshots and turntable GIF for the project page.

### Property-based testing

One aspect of Kiro's spec-driven development that I found particularly useful for this project was property-based testing.

There are several properties that should hold regardless of the input geometry. Changing the order of the input views should not change the reconstructed mesh, identical inputs should produce identical outputs, and the resulting meshes should be closed with consistent face winding.

Testing these properties across generated inputs was especially useful given the variety of silhouettes someone could supply to the application.

The project currently has 108 property-based assertions, 376 unit tests and 41 Playwright browser tests.

### Reconstruction quality

I spent a considerable amount of time experimenting with rounded reconstruction because I wanted the resulting meshes to be useful as starting points for sculpting.

A smoother-looking mesh isn't necessarily a more accurate mesh. This became particularly apparent when experimenting with smoothing and local depth reconstruction, where improving the surface could also distort the original shape.

Here are some of the results from evaluating the updated Rounded pipeline against the Blender reference models at a grid resolution of 128.

| Model  | Initial surface angle error | Updated |
| ------ | --------------------------: | ------: |
| Torso  |                       60.5° |   34.9° |
| Head   |                       47.3° |   26.8° |
| Bottle |                       29.7° |   15.2° |
| Mug    |                       42.1° |   30.0° |

These are 95th-percentile surface angle errors.

There are still some issues I would like to investigate further. Local depth reconstruction can produce slightly thinner limbs, and at a resolution of 64, the head and mug still fail to meet the outline accuracy target.

### Memory and documentation

I used Kiro's memory for recurring instructions, particularly around Git commits and cleaning up shell processes.

I also maintained a `DEVLOG.md` throughout development, recording implementation decisions, experiments, test results and issues encountered along the way.

## What I learned

The biggest takeaway from the reconstruction experiments was how much difference an additional orthographic view could make. I had initially been interested in exploring increasingly sophisticated reconstruction algorithms, but there is only so much information that can be recovered from two silhouettes.

I also found it interesting how differently surface quality and shape accuracy behaved during the experiments. Optimising for one could adversely affect the other, which is something I would like to explore further.

As for Kiro, I had a fairly frustrating start to the project. The amount of time and credits consumed by the initial spec was disproportionate to what I was trying to achieve.

I still prefer working with smaller specs, short workflows, independent review agents and frequent checkpoints. This gives me the opportunity to experiment with what has been built and change direction without having to revise an enormous implementation plan.

## What silhouettes can't do

There are inherent limitations to reconstructing geometry from silhouettes. You cannot determine the interior of a cup or the depth of an eye socket from its external outline alone.

My intention with Solid Sketch is to help artists create the initial base mesh, which they can then take into Blender and develop further. There is still plenty of scope for artistic interpretation and manual sculpting, which is something I specifically wanted to preserve.

## What's next

I'd love to experiment with projecting vertex colours from the input drawings, reconstructing hollow objects with adjustable wall thickness, and generating surfaces of revolution from a single profile for objects such as bottles and vases.

GLB export is also on my list.

I'm particularly interested in seeing what happens when other artists use Solid Sketch with their own reference drawings. Most of my testing so far has been conducted using controlled reference geometry, and I would love to see how it performs with different drawing styles.

You can try Solid Sketch for free at https://ramsi-k.itch.io/solid-sketch.
