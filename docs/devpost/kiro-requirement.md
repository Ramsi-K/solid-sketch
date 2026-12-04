Solid Sketch was planned, built, tested and reviewed with Kiro IDE. The finished app itself uses no AI.

**Specs.** Seven specs in `.kiro/specs/` (reconstruction core, image input, app, shape options, reconstruction quality, workspace layout, submission). Each has EARS requirements, a design and a task list. Every spec includes the requirement "no AI at runtime", and every requirement has a property-test idea.

**Steering.** Seven files in `.kiro/steering/` that every agent followed: product rules (no runtime AI, everything local), the geometry and axis conventions, UI size rules, the folder layout, safe commits when several agents share one repo, and factual DevLog writing.

**Hooks.** Five agent hooks in `.kiro/hooks/`: test-on-save (runs the affected tests when geometry code is saved), guard-kiro-not-ignored (keeps `.kiro/` committed and public), shell-leak-warning and shell-leak-guard (stop leaked Git Bash shells from breaking long Windows sessions), and devlog-after-task (asks for a DevLog entry after each task).

**Kiro workflows and agents.** Each spec ran as a Kiro workflow. Kiro's built-in planner and workflow-creator agents broke the work into small tasks. A coder agent implemented each task, a separate reviewer agent checked it, and a close-out step ticked the task, wrote the DevLog and pushed. 67 review verdicts are saved in `docs/kiro-workflows/`. The reviewers caught real bugs, for example a frame that misaligned after Rotate 90° and a leaking Escape-key listener. Workflows paused at review checkpoints for my decisions. The investigate recipe ran a read-only feasibility study of an isometric fourth view. I used Kiro's built-in agents; I did not write custom agents.

**MCP.** Blender MCP: built the six test shapes in Blender, rendered their front, side and top drawings, recorded their true geometry, and imported the app's exported OBJs back into Blender to check axes and size. Playwright MCP: drove a real browser to check the app and take screenshots for reviews.

**PBT (property-based testing).** 108 fast-check property-test assertions over generated masks, voxel grids and meshes (for example: a voxel is kept exactly when every view marks it inside, view order never changes the result, the same input gives the same mesh byte for byte, every mesh is closed and consistently wound). Plus 376 unit tests and 41 Playwright browser tests.

**Kiro tools.** Persistent memory kept my standing preferences across sessions (commit and push regularly, clean up leaked shells, never name other products in the repo). Context7 MCP was configured but not used.

**Powers.** Not used.
