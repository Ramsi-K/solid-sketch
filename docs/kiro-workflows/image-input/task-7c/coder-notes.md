# Task 7c: Drag and drop, queue, loading and invalid states
## Done
- `src/ui/state/importQueue.ts`: pure serial queue (`enqueue`, `cancel`, `idle`). Latest request per slot wins; a queued import that was superseded or cancelled is never decoded; results of superseded requests are ignored.
- `src/ui/Studio.tsx`: uses the queue with `decodeImage`; slot states Waiting ("Waiting for an earlier image…") and "Reading the image…"; drop zone on each slot (`dragover`/`drop` with `preventDefault`, thick dashed outline and "Drop to use as the <view> view" while dragging); "Used the first file only." for multi-file drops; errors start with the slot name ("Front view: ..."); loading an example cancels queued imports. File input was already cleared after each pick.
- `src/ui/state/importQueue.test.ts`: superseded queued import is decoded zero times (fake decoder counts calls); cancel; failure only for latest; property test (100 runs) that each slot ends with its last file and at most one decode runs at once.
## Checks
- `npx vitest run src/ui src/input`: 37 passed. `npm run typecheck`: clean. `npm run build`: built. `npm run check:deps`: OK.
## Problems
- First run: 1 failure, a mistake in my cancel test (cancel before enqueue). Fixed.
## Not done
- Manual run with screenshots for each state (no browser run, to save credits). Reducer-level tests for `src/ui/state/slots.ts` belong to 6b, which is not planned.
