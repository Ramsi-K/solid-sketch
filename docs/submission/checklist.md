# Submission checklist

Updated 2026-12-03.

## Done

- itch.io: published at https://ramsi-k.itch.io/solid-sketch (2026-12-03).
- README: rewritten in the itch.io page style with the live link, GIFs, how it works, the measurements and a Built with Kiro section.
- App: built, tested (376 unit tests, 41 browser tests), no AI at runtime, no new dependency.
- itch.io zip: `scratch/itch/solid-sketch-itch.zip` (run `npm run itch:build` to rebuild). Tested in a local itch-style frame: examples build, OBJ downloads, no outside requests. Embed size 1280 x 800.
- itch.io page text: `docs/submission/itch-page.md` (first line = short description, the rest = description).
- itch.io images and GIFs: `docs/images/itch/`.
- Devpost text: `docs/devpost/text.md`; what goes in each field: `docs/devpost/fields.md`.
- Video shot list: `docs/submission/video-plan.md`.
- Licenses and reused work: `docs/submission/licenses.md`.
- Repository scan (no `.research/`, no competitor names), DevLog, controls guide (`docs/controls.md`).

## Left

1. **Video.** Record from the shot list, edit to under 3:00, upload to YouTube.
2. **Devpost.** Paste from `docs/devpost/fields.md`, add the itch.io, repository and video links, submit before 2026-12-04 14:00 PST.
3. **Blog** (optional). Drafts in `docs/blog/drafts/`.

Regenerate media after any change: dev server on port 5173, then `node tools/submission/itch-media.mjs` and `tools/submission/make-gifs.py` (Python with Pillow).
