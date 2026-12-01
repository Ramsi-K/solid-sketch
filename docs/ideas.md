# Ideas and backlog

Ideas that came up during the build. Not scheduled until Ramsi picks them.

## Shape options (candidate for a later spec)

Decided at Checkpoint C (2026-11-27): the "Rounded shapes" switch, off by default, exponent 2. Evidence: `docs/kiro-workflows/reconstruction-core/checkpoint-c/`.

Further options raised by Ramsi (lathe tools seen online):

- **Revolve from one profile.** The user draws one outline and marks the object as round. Every horizontal slice becomes a circle with the profile's half-width as radius. Our round section with exponent 2 already gives this when a row has one piece and front width equals side depth (the bottle came out within 1% of the true shape), so this is mostly an input shortcut: one drawing instead of three.
- **Hollow with a wall thickness.** Silhouettes cannot see inside a cup or a vase, so the strict hull is always solid. A wall-thickness setting (or a drawn inner profile) would carve the inside out for vessels. This is the part silhouettes cannot do on their own.
- Lathe tools that ask for an isometric view and drawn lines are probably placing the axis or the inner profile. A thickness number covers most cases with far less input.

- **Isometric view as a fourth input** (Ramsi, checkpoint D, instead of an opposite-side slot): feasibility check only. Question: can an isometric silhouette be used as an extra visual-hull constraint (oblique projection of voxel centres), and does it cut volume the front, side and top miss? Nothing built.

## Blog posts to write

- **"Why your third drawing matters"**: the Checkpoint C story. The ear blades, why a gap in one view becomes a full-depth blade, what the top view fixes, and why rounding helps a head but cuts a fifth off a crate. Draft: `docs/blog/drafts/third-drawing.md`. Pictures: `checkpoint-c/slice.png`, `checkpoint-c/shapes-chart.svg`.
