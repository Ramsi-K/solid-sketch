# Task 4 review (commits ee12190, b4039c6)

Verdict: approved. No blockers.

## Evidence
- Read: `src/alignment/{frames,grid,mirror,dimensions}.ts`, both test files, the `Studio.tsx` diff, R3.9, R8, R9 and the Task 4 text.
- Targeted run: `npx vitest run src/alignment/frames.test.ts src/alignment/views.test.ts` gave 20 of 20 passing. The coder recorded 72 passing across `src/alignment src/ui src/input`, plus typecheck, build, check:kiro and check:deps.
- Mutations (each restored with `git checkout -- <file>`, tree clean):
  - clamp lower bound `-(w-1)` to `-w`: caught.
  - croppedShare `c >= frame.x` to `c >`: caught by 2 tests.
  - mirrorFrame drops `frame.w`: caught.
  - depth pairing `(n-i)/n` to `i/n`: caught by 2 tests.
  - relative difference loses `/ wanted`: caught.
  - `resizeFrame` no-flip guard on `e` removed: NOT caught (see minor note).
- Browser (production build, installed Chrome, 1440 px wide), head example:
  - Linked dimensions panel shows W/H/D, frame pixel sizes and the shared-height and proportions text (R9.1, R9.3).
  - Top width set to 1200 gives one top-aspect warning with the core text and "84% off". After a build the result list does not repeat it (R9.4).
  - Narrowing the front frame shows "Part of the silhouette is outside the frame (99%)". A 1x1 frame at the corner shows "Frame contains nothing..." and Build stays enabled. The build then reports "no shared volume" (R8.6, R8.8).
  - Typing 99999 into a frame field is ignored, and the value stays in range.
  - Overlay grid switch exists with the tooltip "Overlay grid: show matching guide lines on each frame."
  - No text under 17 px in the input grid or the dimensions panel. No page errors in the first run.

## Findings
- Minor: `src/alignment/frames.test.ts` does not pin the `resizeFrame` no-flip guard for the east/south handles, so removing it passes. `resizeFrame` is not used by the UI yet (the task says so).
- Note: the aspect warning shows the percentage twice ("by 84% ... (84% off)"), because the core text already includes it.
- Note: handle dragging, keyboard resize and the aspect lock control are not in the UI. The task Status line states this, and they are Stretch or later tasks.
