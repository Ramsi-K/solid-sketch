# Why your third drawing matters

*Draft for Ramsi to edit. Kiroween 2026. Numbers and pictures come from `docs/kiro-workflows/reconstruction-core/checkpoint-c/` in the Solid Sketch repo.*

Solid Sketch turns an artist's front, side and top drawings into a 3D base mesh you can take into Blender. Under the hood it keeps a voxel only if every drawing says it is inside the silhouette. That is all. It is easy to explain, and it is easy to get wrong in interesting ways.

## Two thin lines that should not have been there

We started with only a front and a side drawing, because that is what most character reference sheets have. On a test head, at the higher grid settings, two thin lines appeared beside the head when looked at from above. They were not there at the lower grid.

The first explanation was our own test drawing: the ears were ovals that only just touched the head, leaving a one-pixel slit. So we built the head properly in Blender, from overlapping shapes, and rendered the drawings from that one model. The lines came back. The bottom tips of the ears hang just outside the skull at one height, like ear lobes. Real ears do this.

## Why a gap turns into a blade

Look at one slice of the head from above.

![One slice of the head from above](../../kiro-workflows/reconstruction-core/checkpoint-c/slice.png)

The front drawing knows how wide the ear tip is at that height. The side drawing only knows how deep *everything* at that height is, all together, which is the whole head. Nothing tells the program that the ear is shallow, so it gives the ear the head's full depth. A narrow thing with a long depth is a blade. The gap stays empty; the blade is the ear tip, stretched from the back of the head to the face. The same thing makes the nose a ledge as wide as the face.

## The third drawing

A top drawing is the one view that knows how deep each part is at a given width. Adding it did more than any clever trick:

![Six shapes against their true models](../../kiro-workflows/reconstruction-core/checkpoint-c/shapes-chart.png)

| Shape | Front + side | Front + side + top |
|---|---|---|
| Head | +37% extra volume | +15% |
| Torso with arms | +53% | +17% |
| Bottle | +28% | +4% |
| Mug with a handle | +50% | +2% |
| Crate, chair | exact | exact |

## Rounding is a bet on what you drew

We also tried rounding every slice into an oval. With three drawings it took the head from 15% extra to about 4%, and the torso from 17% to 6%. Then we ran it on a crate and a chair. It cut away about a fifth of each, from shapes the plain method already got exactly right. Rounding is an assumption about the kind of object, so in Solid Sketch it is a switch for rounded shapes, and it is off by default.

## How Kiro helped

*Ramsi to write, with concrete examples. Candidates with evidence in the repo:*
- *The Blender MCP built six test shapes and rendered their drawings and true shapes by script (`tools/blender/make-shape-fixtures.py`).*
- *The Playwright MCP took every screenshot in this post.*
- *A separate reviewer agent checked each task and twice blocked work for missing screenshots (`docs/kiro-workflows/reconstruction-core/task-6/`, `task-11/`).*
- *Steering kept the axis convention in one place (`.kiro/steering/reconstruction.md`).*

## What silhouettes cannot do

No silhouette sees inside a cup, or the eye sockets of a face. Solid Sketch gives you an honest base form from your drawings, not a finished sculpture.
