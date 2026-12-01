# Task 15 review, pass 2 (commits fccc8b2, 084712c)
Verdict: APPROVED. Read from the diff and recorded results (084712c: typecheck clean, check:deps OK, vitest src/alignment src/ui 56 passed, e2e 12 passed and 1 failed at the known mask-controls width assertion, line 151, which fails without this change). No suites re-run.

## Prior blocker (leaked Escape listener): fixed
`src/ui/Studio.tsx:78-86`. `keyListener` is one stable function created once (`useRef(...).current`) that calls `keyRef.current`. `down` sets `keyRef.current = onKey` and adds `keyListener`. `endDrag` removes the same `keyListener`, on pointer up, pointer cancel, Escape and unmount (`stop`). No listener survives a drag, so a later Escape cannot run a stale `onFrame`. During a drag the pointer is captured, so the slot's mask and settings cannot change between `down` and Escape. The stale `onFrame` therefore only restores the start frame. The new e2e test (drag, release, Invert, drag again, Escape) covers the original trigger path.

## Checked, no blocker
- Eight handles, pointer capture, geometry frozen at drag start, `touch-action: none`, pointercancel reverts: correct.
- Aspect lock goes through the existing `resizeFrame` with the approved tolerance.
- `matchHeight` (R9.6) keeps x and w, returns a clamped valid frame, leaves the frame unchanged for empty masks, and has unit and property tests. The button is disabled with no front view.
- No new network, AI or dependency use.
Tick of Task 15 in tasks.md is left to the finish step.
