# Task 15 review (commit fccc8b2)

Verdict: CHANGES_REQUESTED. Read from the diff and recorded results (vitest src/alignment src/ui 56 passed, typecheck, check:deps, e2e 11 passed and 1 failed at the known mask-controls line 151). No suites re-run.

## Blocker 1: Escape listener is never removed after a normal drag, and a leaked one can overwrite the mask

`src/ui/Studio.tsx:78-79, 85-90`. `onKey` and `endDrag` are re-created on every render of `MaskCanvas`. `down` adds the `onKey` of render A. Each pointer move calls `onFrame`, which re-renders, so `onPointerUp={endDrag}` is the `endDrag` of render B, and it calls `removeEventListener('keydown', onKey, true)` with render B's `onKey`. That is a different function, so render A's listener stays attached. The only path that removes it correctly is Escape during the drag.

The leaked `onKey` reads the shared `drag` ref and calls its stale `onFrame`, which is `frame(n, ...)` from render A (line 217). That function builds `{...slot, frame}` from the stale `slots[n]` captured at render A.

Trigger: drag a frame and release. Change a mask control (threshold, invert, rotate, mirror) so the slot's mask or settings change. Start a second drag and press Escape. The leaked listener runs first and `drag.current` is set, so it calls `onFrame(start)` with the stale slot. The view silently goes back to the old mask and settings, and the new frame is clamped against the old mask. The controls and the mask disagree, and the next Build uses the wrong mask. Even without the stale write, every drag leaks one document-level listener.

The e2e test does not catch this. It presses Escape in the first drag, where the registered listener is the one that gets removed.

Correction: keep the listener in a ref (`const keyHandler = useRef<...>()`) and remove that same function reference in `endDrag`. Or add one `keydown` listener in an effect that reads the latest `onFrame` and `drag` through refs. Add an e2e step: drag, release, change a mask control, drag again, press Escape, and check the mask and control are unchanged and the frame is back at its start.

## Checked, no blocker
- Eight handles, pointer capture, drag geometry frozen at drag start, `touch-action: none`, cancel on pointercancel: correct.
- `resizeFrame` aspect lock was already in the tree. Wiring through `lockAspect` is correct.
- `matchHeight` (R9.6): uses mask rows, keeps x and w, returns a clamped frame, and has unit and property tests. Button is disabled without a front view.
