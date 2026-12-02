Draw it from three sides, get a 3D model. Front, side and top views in, OBJ out, ready for Blender.

Ever drawn a character from the front, the side and the top, and wished it would just stand up?

Solid Sketch is a 3D base-mesh maker for artists and game devs. Drop in three drawings of the same thing (front, side and top), line them up, and press Build. You get a solid 3D shape that matches all three views. Download it as an OBJ, open it in Blender, and sculpt, colour and finish it there.

No AI anywhere. Solid Sketch uses classic geometry and image processing, the same maths behind 3D scanning and CAD. Every shape comes from your drawings and nothing else, so the same drawings always give the same model. Everything runs in your browser: no account, no uploads, no server.

What you can do
Two looks in one click: Angular for crisp blocky shapes and pixel-style models, Rounded for characters and organic shapes
Load your own PNG or JPEG drawings, or start from a built-in example: head, torso, bottle, mug, crate, chair
Clean up each drawing: threshold, invert, pick the background colour, fill outlines, remove stray specks, flip, mirror and rotate
Line up the views: drag the frame on each drawing, lock its shape, match the side to the front height, with a guide grid across all three
See when your views disagree: a check marks the rows where front, side and top don't line up
Fine-tune the shape: Blocks or smooth surface, rounded cross-sections, local depth for separate arms and legs, depth, and resolution up to 128 cubed
Upscale small drawings so slanted edges come out smooth, or keep it off for pixel art
Inspect the model from the front, side, top or at an angle, solid or wireframe
Download an OBJ of exactly what you see

How it works
Each drawing becomes a silhouette. Solid Sketch keeps only the space that falls inside all three silhouettes at once (a visual hull, the same idea as a shadow that fits three walls). Rounded mode then assumes each slice is an oval, builds a smooth distance field, and extracts the surface with marching cubes. Plain, explainable steps you can check.

How to open it in Blender
File > Import > Wavefront (.obj), then set Forward to -Z and Up to Y.
The model comes in at the right size and facing the right way.

Good to know
Silhouettes show the outside of a shape. Eye sockets, nostrils, mouths and the inside of a cup can't be seen from outside, so they need sculpting in Blender. That's what the base mesh is for.
Use all three views. Without the top view, ears, arms and noses can turn into long slabs as deep as the whole model.

Made with Kiro
Solid Sketch was built with Kiro for the Kiroween 2026 hackathon (Frankenstein category): a 2D mask editor, a 3D reconstruction engine and a 3D viewer and exporter stitched into one tool. It was planned in specs, built and reviewed by Kiro agents in workflows, and checked by property tests over thousands of generated shapes.

Solid Sketch is free and open source.

Credits
3D viewer: three.js (MIT). Interface: React (MIT).
