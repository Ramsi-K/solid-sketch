# Submission checklist (Spec 5 task 14, preparation only)

Status as of 2026-12-02. Nothing is uploaded, recorded, published or submitted. Each item has one status:

- **done**: finished and recorded in the cited file.
- **ready for Ramsi**: prepared; only Ramsi can do the last step.
- **waiting on Ramsi**: blocked on a decision or an action by Ramsi.

Checkpoints G and H are not ticked. They are Ramsi's. Items marked "assumed, Ramsi to confirm" use the bracketed draft answer from `.kiro/specs/submission/requirements.md`, Open questions.

## Required

| # | Item | Status | Evidence or next step |
|---|---|---|---|
| R1 | Working app, no AI at runtime, no new dependency | done | `npm run check:deps` passed in the task records (`docs/kiro-workflows/submission/task-9/coder-notes.md`) |
| R2 | itch.io zip builds | done | `npm run itch:build` writes `scratch/itch/solid-sketch-itch.zip` (259,012 bytes, 10 files, `index.html` at root, no `compare.html` and no link to it). Notes: `docs/kiro-workflows/submission/task-1/coder-notes.md` |
| R3 | Local itch-style frame run | done | `node tools/itch-harness.mjs` after the build: 5 examples build, 105 requests, 0 external. Notes: `docs/kiro-workflows/submission/task-2/` |
| R4 | Upload the zip to itch.io | ready for Ramsi | Steps in Part 1 below |
| R5 | Real-host run (download, layout, embed size) | waiting on Ramsi | Needs the upload. Not measured: the host's default embed size and frame attributes (`docs/submission/itch-page.md`) |
| R6 | Host page text | ready for Ramsi | `docs/submission/itch-page.md`; title is a placeholder |
| R7 | README with pictures and judge steps | done | `README.md`; pictures `docs/images/readme-{head,torso}-{angular,rounded}.png`. Blender import not re-run for the README; no hosted URL stated |
| R8 | README section "What happens without a top view" | done | `README.md`; numbers traced in `docs/kiro-workflows/submission/task-4/coder-notes.md` |
| R9 | Sample drawings for judges | done | `docs/samples/head-{front,side-left,top}.png` (in `docs/`, not shipped in the zip) |
| R10 | Licenses and reused work disclosure | done | `docs/submission/licenses.md` (react, react-dom, three: MIT; hooks and two tools scripts adapted from WordArt Revival, decided by Ramsi) |
| R11 | Devpost text | ready for Ramsi | `docs/devpost/text.md`, `docs/devpost/fields.md` |
| R12 | Devpost form filled and submitted | waiting on Ramsi | Steps in Part 3 below |
| R13 | Demo video plan | ready for Ramsi | `docs/submission/video-plan.md`: 9 shots, 170 s (2:50). Not dry-run; the click path is cited from e2e, not run |
| R14 | Demo video recorded, on YouTube, under 3:00 | waiting on Ramsi | Steps in Part 2 below |
| R15 | Repository public with `.kiro/` visible | waiting on Ramsi | Ramsi's switch (decision 9). `.kiro/` is not ignored (`npm run check:kiro` passed, 38 paths) |
| R16 | Repository scan: no `.research/`, no competitor names, MIT license | done | `docs/kiro-workflows/submission/task-9/coder-notes.md`. One exception is in the decisions list (decision 8) |
| R17 | DevLog current | done | `DEVLOG.md` top entry (task 12 pass) |
| R18 | Final build from the submission commit, final links, stranger check | waiting on Ramsi | Spec task 14, unticked. After Checkpoint H |

## Optional extras

| # | Item | Status | Evidence or next step |
|---|---|---|---|
| O1 | Blog post (Devpost field is optional) | waiting on Ramsi | Drafts only: `docs/blog/drafts/third-drawing.md`, `docs/blog/drafts/what-went-wrong.md`. The publish copy, link checks and the "How Kiro helped" list were not done (spec task 4 skipped by cut order) |
| O2 | Social post starting `#KiroweenHackathon26` | waiting on Ramsi | Not written |
| O3 | Captions file for the video | waiting on Ramsi | Made in her editing tool from the Caption column of `docs/submission/video-plan.md` |
| O4 | Credit numbers per phase in the Devpost table | waiting on Ramsi | Only "about 120" for spec drafting is recorded (`docs/devpost/fields.md`). Other phases: not recorded |
| O5 | Backup hosting on GitHub Pages | not planned | Open question 1 draft: itch.io only (assumed, Ramsi to confirm) |
| O6 | Spec 5 checker scripts (`check-docs`, `claims`, `names`, `check-links`) | not done | Skipped by cut order. Checks were run by hand and recorded in the task notes |
| O7 | Custom-drawing import test | deferred | Deferred by Ramsi. The demo uses the built-in examples |

## Ramsi's steps

Each part is self-contained. Do them in this order: Part 1, then Part 2, then Part 3.

### Part 1. itch.io upload (R4, R5, R6)

1. In a terminal in the repository, run `npm run itch:build`. It builds the itch version (no comparison page and no link to it) and writes `scratch/itch/solid-sketch-itch.zip`.
2. Sign in to itch.io (decision 1) and choose Upload new project.
3. Set Kind of project to HTML.
4. Upload `scratch/itch/solid-sketch-itch.zip`. Tick "This file will be played in the browser".
5. Set the embed size to 1280 x 800. If the page looks clipped, use the fullscreen launch option instead (assumed, Ramsi to confirm).
6. Title: Solid Sketch. Short description: the first line of `docs/submission/itch-page.md`. Description: the rest of that file, pasted as it is. Add the repository link after Part 3 step 1.
6b. Screenshots and GIFs: upload from `docs/images/itch/`: `turntable-torso.gif` (cover or first screenshot), `angular-rounded.gif`, `app-torso-rounded.png`, `app-head-angular.png`, `model-head-rounded.png`, `model-bottle-rounded.png`. Regenerate with `node tools/submission/itch-media.mjs` (dev server on port 5173) and `tools/submission/make-gifs.py` (Python with Pillow).
7. Set visibility to Draft (or password-protected). Save.
8. Open the draft in a private window with no itch.io login. Follow the judge steps: click Start with an example, choose Head, click Angular, click Download OBJ. Check that the OBJ file downloads.
9. Write down what you saw: embed size, whether the download worked, any clipping. Add it to `docs/submission/itch-page.md` or tell Kiro, so the page text can be corrected.
10. Set the publish time (decision 3) and make the page public before you submit.

### Part 2. Demo video (R14)

1. Open `docs/submission/video-plan.md`. Decide voice-over or captions only (decision 5).
2. Build the app (`npm run build`) and open it, or use the published itch.io page.
3. Walk the nine shots once without recording. Note the real time of each shot. If the total is over 2:50, cut waiting time in the editor. The Rounded build at 128 takes longer than the others.
4. Record the screen at the resolution you chose. Follow the click path column. Shot 7 needs Blender: import the OBJ with Forward -Z and Up Y.
5. Edit to under 3:00. Add captions from the Caption column if you want them (O3).
6. Upload to YouTube as public. Open the video logged out and read the length from the page. It must be under 3:00.
7. Copy the video URL for Part 3.

### Part 3. Repository and Devpost form (R12, R15, R18)

1. Switch the GitHub repository from private to public (decision 9). Open it logged out and check that `.kiro/` is visible. Then add the repository and DevLog links to the itch.io page.
2. Open the Devpost form for the hackathon without submitting. Copy its field names and character limits into `docs/devpost/fields.md`, or send them to Kiro (decision 7).
3. Paste from `docs/devpost/text.md`: What it does, How it was built with Kiro, Challenges, What is next. Judge testing instructions: copy from `README.md` lines 13 to 17.
4. Fill Try it out with the itch.io page URL and the repository URL. Add the video URL.
5. Add the credit numbers you want published (decision 6), or leave the table as "not recorded".
6. Add the blog and social links only if you published them.
7. Read the whole form once. Open each link logged out. Submit before the internal target (decision 10).
8. Tell Kiro the result so the DevLog and Spec 5 task 14 can be updated. Checkpoints G and H stay yours to tick.

## Ramsi's decisions

| # | Decision | Draft used | Needed for |
|---|---|---|---|
| 1 | itch.io account | not chosen | Part 1 |
| 2 | Page name and URL slug (the product name is provisional) | placeholder "Solid Sketch" | Part 1, Devpost |
| 3 | Publish time, and draft or password-protected until then | draft until 3 December, public before submitting (assumed, Ramsi to confirm) | Part 1 |
| 4 | Video: length, who records and narrates, language, editing tool, resolution | 2:50 planned, hard limit under 3:00 (assumed, Ramsi to confirm); the rest not chosen | Part 2 |
| 5 | Voice-over or captions only; shot 8 in the editor or as a title card | captions column works for both; editor | Part 2 |
| 6 | Credit numbers per phase: where to read them, and whether to publish | not recorded | Devpost |
| 7 | Devpost field names and limits | working labels in `docs/devpost/fields.md` | Part 3 |
| 8 | The review.md word question: one package-name mention remains in `docs/kiro-workflows/reconstruction-core/task-1/review.md` and `review.json`. Edit it in place, or leave it (Open question 18) | left unedited | Repository readiness |
| 9 | When the repository switches to public | after the DevLog pass on 3 December (assumed, Ramsi to confirm). Repository: https://github.com/Ramsi-K/solid-sketch (decided) | Part 3 |
| 10 | Freeze and internal target | code freeze 3 December 6 PM PST, target 4 December 10 AM PST (assumed, Ramsi to confirm) | Part 3 |
| 11 | Blog: publish or not, platform, who writes "How Kiro helped" | optional, not published | O1 |
| 12 | Social post: write one or not | optional | O2 |
| 13 | Reused work from earlier projects (Open question 10) | decided: hooks and `tools/reap-shells.mjs`, `tools/check-kiro-not-ignored.mjs` from WordArt Revival | `docs/submission/licenses.md` |
| 14 | `compare.html` in the zip | left out (decided) | Part 1 |
| 15 | Hosting: itch.io only | itch.io only (decided) | Part 1 |
| 16 | Final product name | Solid Sketch (decided) | README, page, video, Devpost |
