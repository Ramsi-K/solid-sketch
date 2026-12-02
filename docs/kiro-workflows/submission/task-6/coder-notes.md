# Spec 5 submission task 6: itch.io host page text (FEAT-009)
Pre-task HEAD: ec0e5f00b53569b7ec199c95b1016a3cd4a73895
## What was added
- `docs/submission/itch-page.md`: decisions table for Ramsi, upload checklist, measured embed size, copy-ready page text (title placeholder, short description, description, judge steps, controls, limits, privacy, credits and disclosure) and a cross-check list.
- Open questions 1 to 4 use the bracketed draft answers, marked "assumed, Ramsi to confirm". Itch account, page name and publish time are marked "Ramsi decides". Host is itch.io only. `compare.html` is left out of the zip.
## Cross-check (manual)
- Judge steps 1 to 5 in `itch-page.md` are the same lines as `README.md` lines 13 to 17 (each line matched with `grep -F`: 5 of 5).
- Embed size 1280 x 800 (minimum 1280 x 720), 105 requests with 0 external, OBJ names and the 11-file, 263,732-byte zip come from `docs/kiro-workflows/submission/task-1/` and `task-2/` notes.
- Limits come from README and `docs/controls.md`.
## Commands run
- `npm run check:kiro`: passed (".kiro/ is not ignored (38 paths checked)").
## Not done
- No upload, no real-host run, no itch.io default embed size or sandbox measurement. Checkpoints G and H untouched.
