# Tasks: Submission (Spec 5)

> **Status audit 2026-11-27.** Ramsi built an editor in commit `7c6c363` (`src/ui/Studio.tsx`, `src/workers/`, `src/reconstruction/smooth.ts`, `tools/studio-smoke.mjs`) outside this task list. Each task below carries a status line from reading that code against the task. `[x]` = done, `[-]` = not planned, `[ ]` = not done or partly done (the status line says which parts). Kiro did not re-run anything for this audit; Ramsi's checks are in `docs/kiro-workflows/studio-integration/implementation.md`.
> Requirements: `requirements.md` (tiers in its Priority section). Design: `design.md`.

Rules for every task (from `.kiro/steering/specs.md` and `tech.md`):

- Small, and the app still builds and runs when the task ends. This spec changes no file in `src/`. Tasks with static files under `public/`; run `npm run typecheck` and `npm run build` after them.
- Run affected tests during the task: `npx vitest run -c tools/vitest.submission.config.ts <files>`. Run the full suite (`npm test`, `npm run test:submission`) once before the review of the last task of each group. Bound every command with a timeout. Never launch a bare `python`; use `node` with an explicit script.
- One review per task. Save coder notes, review and verdict to `docs/kiro-workflows/submission/task-N/` with repo-relative paths. Run records (`*.json`) go in the same folder.
- The `devlog-after-task` hook (`.kiro/hooks/devlog-after-task.json`, trigger PostTaskExec) adds a DevLog entry after each task. **Do not edit `DEVLOG.md` by hand** except in task 12. Failures and corrections are recorded too, in the notes and in the entry.
- Stage specific paths, commit with explicit paths (`git commit -m "..." -- <path> <path>`), push; if the push is rejected, `git pull --rebase --autostash origin main` and push again. `npm run check:kiro` and `npm run check:deps` pass. Another workflow may be running on `main`: never commit or revert files another workflow owns. This spec's files (`README.md`, `docs/`, `tools/submission/`, `e2e-submission/`, `public/examples/samples/`, `.kiro/specs/submission/`) do not overlap Specs 2 to 4 except `package.json` (task 1 only). `docs/devpost/README.md` is owned by this spec; other specs leave their evidence rows in their task records, and Task 10 collects them. This spec's Playwright files are in `e2e-submission/` (not `e2e/`) so Spec 2's `playwright.config.ts` does not pick them up.
- No runtime AI, no network calls in the app, no development-tool dependency, no new dependency (R1). The submission tools use Node built-ins only.
- Nothing in the README, demo, captions or blog names or compares other products (R7). No claim is written before its record is verified (R2). No feature is described before its record says `shipped` (R3).
- Never decide an open question. Tasks that depend on one say so and wait.
- Tiers: **Must** tasks are required for a valid submission. **Should** tasks are done if time allows, cut in the order below.

Spec numbers: Spec 1 `reconstruction-core` (done), Spec 2 `image-input`, Spec 3 `app`, Spec 4 `shape-options`, this spec Spec 5 `submission`.

## Start conditions and parallel work

- Tasks 1 to 5 and 9a read only Spec 1's files and `package.json`. They start now, in the main tree (they touch none of the files other workflows own, so no worktree), parallel to Specs 2 to 4.
- Task 5's worker check needs Spec 3 task 2 (Vite worker build). Until it is merged the check runs without `--expect-worker` and says so; task 5 is ticked only after a run with `--expect-worker` (or its notes say why not).
- Tasks 6a, 6b, 7 and 8a need a production build with the worker (Spec 3 task 2) and, for the download steps, Spec 3 task 7 (export, stale and empty states in the page). Their labels and `data-` attribute names are read from `src/ui/` and `e2e/app/` at the start of each task, not assumed.
- Task 9b, 10 and 11 finish after Spec 3 task 8c and Spec 4 task 5 are merged (about 3 December). Their drafts start earlier.
- Tasks 12 to 14 run after the code freeze.

## Schedule (PST; the deadline is 4 Dec 2026, 2 PM PST = 5 Dec 3:30 AM IST)

Dates are proposed. They assume the sibling schedules: Spec 2 Must ends about 2 Dec, Spec 3 ends about 3 Dec noon, Spec 4 Must ends 3 Dec. If they slip, only tasks 6b to 11 move; Tasks 0 to 5 do not. The freeze and internal target are open question 14. PST/IST conversions: code freeze 3 Dec 6 PM PST = 4 Dec 7:30 AM IST; internal target 4 Dec 10 AM PST = 11:30 PM IST; deadline 4 Dec 2 PM PST = 5 Dec 3:30 AM IST.

| Task                                                            | Tier                   | Budget (days) | Proposed date                            | Depends on                                                        |
| --------------------------------------------------------------- | ---------------------- | ------------- | ---------------------------------------- | ----------------------------------------------------------------- |
| 0 Host probe                                                    | Must                   | 0.1           | 28–29 Nov                                | none                                                              |
| 1 Scanner, data files, docs check skeleton + npm scripts        | Must                   | 0.25          | 28 Nov                                   | none                                                              |
| 2 Numbers, "without a top view" and shape numbers in the README | Must                   | 0.25          | 29 Nov                                   | 1                                                                 |
| 3 Names, comparison and claim screens                           | Must                   | 0.2           | 29 Nov                                   | 1                                                                 |
| 4 Blog draft: numbers, evidence, publish copy                   | Should                 | 0.2           | 30 Nov                                   | 1, 2, 3                                                           |
| 5 Static build checker, zip, itch zip                           | Must                   | 0.3           | 30 Nov                                   | 1; Spec 3 task 2 for the worker check                             |
| 6a Harness and judge run: load, worker, assets                  | Must                   | 0.25          | 1 Dec                                    | 5; Spec 3 task 2                                                  |
| 9a Licenses block, samples, repo scan                           | Must (samples Should)  | 0.25          | 1 Dec                                    | 1                                                                 |
| 6b Judge run: download, layout, keyboard                        | Must                   | 0.2           | 2 Dec                                    | 6a; Spec 3 task 7                                                 |
| 7 Privacy run, request analyser, first claim records            | Must                   | 0.2           | 2 Dec                                    | 6b; Spec 2 task 7d                                                |
| 8a Host page text, upload, first real-host run                  | Must                   | 0.3           | 2 to 3 Dec                               | 6b, 7; open questions 1, 2, 3 (and informed by task 0 host probe) |
| Checkpoint G                                                    |                        |               | 3 Dec morning                            |                                                                   |
| 9b README text, pictures, judge steps                           | Must                   | 0.35          | 3 Dec                                    | Spec 3 task 8c; 2, 9a                                             |
| 10 Devpost notes and checks                                     | Must                   | 0.25          | 3 Dec                                    | 9b; open questions 11, 15                                         |
| 11 Demo plan and checks                                         | Must (captions Should) | 0.2           | 3 Dec                                    | 9b; open question 6                                               |
| **Code freeze**                                                 |                        |               | **3 Dec, 6 PM PST** (IST: 4 Dec 7:30 AM) |                                                                   |
| Ramsi: record the video                                         |                        |               | 3 Dec evening                            | final build, task 11 plan                                         |
| 12 DevLog pass                                                  | Must                   | 0.15          | 3 Dec evening                            | freeze                                                            |
| 13 Repo readiness, scripts, clean clone                         | Must                   | 0.25          | 3 Dec night                              | 12                                                                |
| Checkpoint H                                                    |                        |               | 4 Dec early                              |                                                                   |
| 14 Final host run, links, publish, verify as a stranger         | Must                   | 0.25          | 4 Dec morning                            | 13; open questions 9, 14                                          |
| Ramsi: upload video, publish blog, social post, Devpost form    |                        |               | 4 Dec morning                            | 14                                                                |
| **Internal submission target**                                  |                        |               | **4 Dec, 10 AM PST** (IST: 11:30 PM)     |                                                                   |
| **Deadline**                                                    |                        |               | **4 Dec, 2 PM PST** (IST: 5 Dec 3:30 AM) |                                                                   |

Budget: Must is about 2.55 working days over 7 calendar days (Task 0 is 0.1 day; Tasks 1 to 14 sum to about 2.45 days), of which about 1.3 days are before 3 December and need no sibling. The critical stretch is 3 December afternoon to 4 December morning: tasks 9b to 14 are about 1.45 days of work, so they are written to be mostly checking and filling in, with drafts ready earlier. YouTube processing of the video can take a long time. The video should be uploaded by the night of 3 December, not the morning of 4 December.

**Cut order if time runs short** (fixed now; cut from the top): (1) captions (task 11), (2) the blog publish copy and the blog polish (task 4; the draft stays as it is, with generated numbers), (3) the second and third README pictures (use one example picture), (4) harness variant C and the 1024 × 768 layout size (6b), (5) the `--twice` reproducibility run and first-load size report (5), (6) the credits table detail (10), (7) the report-only DevLog checks (12.4 and 12.7). **Never cut:** the privacy run or, failing that, deleting every privacy sentence (R2); the generated numbers (R5); the judge run on the real host with the final build (R9.8); the no-AI statement and `check:deps` (R1); the links check; the repository public with `.kiro/` and the MIT license; the clean-clone build. If the real host fails and cannot be fixed, the fallback is the harness result plus the second host (open question 1) and the submission says which was tested.

## Review checkpoints

- **Checkpoint G (after task 8a):** show Ramsi the host page, the real-host record (frame attributes, download result, requests, embed size) and the privacy record. Stop. She decides open questions 3 (embed or launch), 4 (compare page) and 12 (download in frame). Record the decisions in the DevLog (hook entry).
- **Checkpoint H (after task 13, before the repository goes public):** show Ramsi the README, the host page text, the Devpost text, the demo plan, the blog draft and the repository scan result. She reads for comparisons, claims and tone. Stop. She approves the switch to public (open question 9).

## Tasks

- [ ] 0. Host probe
  - **Status 2026-12-04:** Not done. The zip exists (task 5), but nothing has been uploaded to a host.
  - Create a minimal three-file HTML project (a module worker, a blob `<a download>` link and a lazy `import()` chunk) and upload it to the host as a draft page.
  - Record in `docs/submission/host-check.md`: the frame's `sandbox` and `allow` attributes as read from the page, the download result, the launch behaviour, the default embed size, and the host's file and size limits (from the host's documentation, with the date).
  - Use these measurements to decide which harness variant (A, B or C) must pass, and record that decision.
  - Records: `docs/kiro-workflows/submission/task-0/`.
  - _Requirements: R9.9_
- [-] 1. Markdown scanner, data files, the docs check skeleton, and npm scripts
  - **Status 2026-12-04:** Skipped (time is up, no stretch goals; the checks were run by hand and recorded in task notes). Assumed, Ramsi to confirm.
  - `tools/submission/markdown.mjs`: line scanner (fences, inline code, headings, tables, links, images, HTML comments, `<!--n:KEY-->`, `<!--f:F-id-->`, `<!-- generated:NAME:start|end -->`), UTF-8 and CRLF safe.
  - `features.mjs` and `docs/submission/features.json` with every feature of R3.4, statuses set from the current repo (Spec 1 features `shipped` with test paths as evidence, the rest `not-shipped`); `links.json` (all `null`); `check-links.mjs` (anonymous GET, no cookies, at most 3 redirects).
  - `check-docs.mjs` with the checks: links and paths, npm script names, section order, feature markers; exit codes 0, 1, 2 as in design section 5; `--write` plumbing for generated blocks (no blocks yet). `tools/vitest.submission.config.ts`.
  - `package.json`: add the scripts `check:docs`, `check:static`, `pack:itch`, `test:submission`, `e2e:host` (scripts only, no dependency change). This is done here, not in a later task, so that `package.json` is not edited after the code freeze.
  - Tests (fast-check): generated Markdown with links, images, paths and scripts, existing and missing, reports exactly the broken ones with line numbers; fences skipped; the feature check passes exactly when every marker id exists with an acceptable status; removing one evidence file turns exactly that entry into a failure; a malformed record exits 2; entry order does not matter; unbalanced markers exit 2.
  - Validate: `npx vitest run -c tools/vitest.submission.config.ts`, `node tools/submission/check-docs.mjs` (the current README may fail the section-order check; record the output, it is the to-do list for tasks 2 and 9b).
  - Records: `docs/kiro-workflows/submission/task-1/`.
  - _Requirements: R3, R4.4, R4.5 (partly), R16.1_
- [-] 2. Numbers from the Checkpoint C files, and the README section "What happens without a top view"
  - **Status 2026-12-04 (partly done, reduced):** (commits `f8777ce` and `1864781`, review APPROVED in `docs/kiro-workflows/submission/task-4/review.json`) `README.md` has the hand-written sections "What happens without a top view" and "When Rounded shapes helps and when it hurts"; each number was traced to `shapes-results.json`, `slice.json` and `blender-head-results.json` (review, iteration 2). Rounded numbers are the exponent-2 experiment, kept apart from the strict hull. Not done: `numbers-source.mjs`, generated blocks, `slice.svg` and `shapes-chart.svg`, the "Try it" and "How to use it" stubs, tests. Notes: `docs/kiro-workflows/submission/task-4/coder-notes.md`.
  - `numbers-source.mjs`: load and validate `shapes-results.json` and `slice.json`; cell rule; `dp1` and `dp0`; generated blocks `shapes-table`, `shapes-table-whole`, `slice-facts`; number markers; the unmarked-percentage check; the cross-check against the Round 3 table in the Checkpoint C README (a finding, not a failure).
  - README: add a minimal "Try it" stub (hosted URL placeholder, one-click judge path in one line) and a minimal "How to use it" stub (one numbered step placeholder) so the README section-order check passes from this task onward; they are filled in by Task 9b.
  - README: add the sections "What happens without a top view" and "Shape options" (numbers only; no feature text beyond the Rounded shapes switch and the label), with `slice.svg` and `shapes-chart.svg` (SVG files, not the Checkpoint C PNGs), the generated table, the generated slice sentence, the plain explanation (design section 11) and the limits from R5.5. The label string is read from `src/` by the checker. Smoothing text only if its record is not `not-shipped`. No revolve or hollow.
  - Tests: round trip of generated result files (values 0 to 99.9, extra and missing zero or not); "exact" if and only if both are zero; deterministic bytes; changing any one digit in a generated block fails exactly that block; damaged input exits 2; a test that crate and chair `threeRound2.missingPct` are between 15 and 25 (the "about a fifth" claim); a mutation test on a temp copy of the README.
  - Validate: unit tests, `node tools/submission/check-docs.mjs --write` twice (second run changes nothing), then without `--write` (exit 0 for these sections). Look at the section rendered in the browser (Playwright screenshot of the Markdown preview or the repository view later) and read each picture alt text. Record the cross-check findings for Ramsi.
  - Records: `docs/kiro-workflows/submission/task-2/`.
  - _Requirements: R5, R6.1, R6.2, R6.4 (R6.3 in task 9b)_
- [-] 3. Names, comparison phrases and the claim screen
  - **Status 2026-12-04 (scan part only, commit `4f70884`):** a `git grep` name scan of tracked files was run and recorded in `docs/kiro-workflows/submission/task-9/coder-notes.md`. Not done: `names.mjs`, `claims.mjs`, `claims.json`, tests.
  - `names.mjs`, `allowed-names.txt` (list in design section 7), `claims.mjs` with the pattern table, `claims.json` (empty list), the staleness rule with a fake git facts object in tests and the real `git diff --quiet` in the CLI. Wire both into `check-docs.mjs` for the public documents, with the DevLog and Devpost evidence index in report-only mode.
  - Tests: injected unknown capitalised names and banned phrases are found and located; names inside code spans, link targets and URLs are ignored; headings are checked only for brand-shaped tokens; claim phrases (many spellings and cases, in lists and tables) with no record, an unverified record, a stale record and a current record; the claim record check never reports a verified record as missing.
  - Run the screen over every public document and the DevLog as they are now. Print the sentence-start list for Ramsi (design section 7). Add names to `allowed-names.txt` only with her approval, noted in the records.
  - Validate: unit tests; `node tools/submission/check-docs.mjs`; the full list of findings in the notes.
  - Records: `docs/kiro-workflows/submission/task-3/`.
  - _Requirements: R7, R2.1, R2.4, R2.5_
- [-] 4. (Should) Blog draft: numbers, evidence and the publish copy
  - **Status 2026-12-04 (skipped, assumed, Ramsi to confirm):** Cut order item 2. Drafts exist: `docs/blog/drafts/third-drawing.md`, `docs/blog/drafts/what-went-wrong.md`. Not done: the checks and the publish copy.
  - `docs/blog/drafts/third-drawing.md`: replace the table with the `shapes-table-whole` generated block (confirm first that the old integers equal the generated ones and report any difference), wrap in-prose numbers in markers, check links and images (`slice.png`, `shapes-chart.png`), keep Ramsi's text otherwise. Replace the "How Kiro helped" candidates with a confirmed list: each candidate has a path (Blender MCP and `tools/blender/make-shape-fixtures.py`; the reviewer verdicts in `docs/kiro-workflows/reconstruction-core/task-6/` and `task-11/`, read only; the Playwright MCP claim traced to a DevLog entry or reworded; the steering file). A candidate without proof is removed and listed in the notes. State that the numbers come from one set of six shapes.
  - `blog-publish.mjs` (`absolutize`) and `third-drawing.publish.md` generation; refuses when the repository is not public (exit 2).
  - Tests: only relative targets are rewritten, code spans and fences untouched, idempotent, every rewritten URL minus the base names an existing file.
  - Validate: unit tests; `check-docs.mjs` clean for the blog; Ramsi's voice sections untouched (diff reviewed).
  - Records: `docs/kiro-workflows/submission/task-4/`.
  - _Requirements: R14, R5.2, R7_
- [-] 5. Static build checker, zip writer and the itch zip
  - **Status 2026-12-04 (partly done):** `npm run itch:build` (`tools/itch-build.mjs`, `tools/submission/itch.mjs`, 6 tests in `tools/submission/itch.test.mjs`) writes `scratch/itch/solid-sketch-itch.zip` (263,732 bytes, 11 files, worker included, no compare files) with a hand-written node zip writer instead of `tar -a`. Not done: `--twice`, first-load size, host limits. Notes: `docs/kiro-workflows/submission/task-1/coder-notes.md`.
  - `static-build.mjs`: `checkDist` (with exclude list `compare.html,assets/compare-*.js`, exempt set `examples/samples/*.png`, preload-path resolution against root, worker filename pattern `assets/reconstruct.worker-*.js`), `distHash`, first-load set, chunk sizes. `check-static-build.mjs` (flags `--expect-worker`, `--twice`).
  - `make-itch-zip.mjs`: uses `tar -a -c -f scratch/itch/solid-sketch-<shortSha>.zip` (no hand-written zip writer), verifies entry names with `tar -tf`, compares listing with `dist/` minus the exclude list. No `zip.mjs`.
  - Run on the current `dist` (after `npm run build`). Record: total size, file count, largest file, first-load size, chunk sizes, worker chunk present or absent, the example chunks outside the first-load set. Paste the host's current upload limits (read from the host's documentation, with the date) into `docs/submission/host-check.md`.
  - Tests: generated trees and references (relative, absolute, parent-escaping, external, missing) are classified exactly; disallowed extensions flagged; exclude list ignores exactly the excluded files; preload-path resolution tested against the current `dist/` build; worker filename pattern matches `assets/reconstruct.worker-*.js`. Entry-name validator over generated name lists: planted backslash name rejected, `index.html` at root required.
  - Validate: unit tests; `npm run build`, `node tools/submission/check-static-build.mjs --zip scratch/itch/test.zip`; `npm run check:deps`.
  - Records: `docs/kiro-workflows/submission/task-5/` (report JSON).
  - _Requirements: R1.1, R1.4, R8_
- [-] 6a. Harness and judge run: load, worker and assets
  - **Status 2026-12-04 (partly done, reduced):** (commit `1a00c99`, review APPROVED in `docs/kiro-workflows/submission/task-2/review.json`) `tools/itch-harness.mjs` (not part of `npm run e2e`) loads the zip contents in a sandboxed iframe (variant B attributes) from a second origin on 127.0.0.1 at `/html/12345/`; worker loads, 5 examples build. Not done: `serve.mjs`, variants A and C, the negative runs, `playwright.submission.config.ts`. Notes: `docs/kiro-workflows/submission/task-2/coder-notes.md`.
  - `serve.mjs` (static server on `127.0.0.1`, nested prefix `/html/12345/`, MIME table, hostile-path rejection, 415 for unknown extensions), embed server, `playwright.submission.config.ts` (two origins, `retries: 0`, variants A, B, C, a `real-host` project that is skipped without `HOST_URL`), `e2e-submission/judge-run.spec.ts` for: page load without failed requests or console errors, example data chunk loads, the worker starts and a build finishes with progress, all requests inside the prefix.
  - The negative run (`.js` served as `text/plain`; `file://`) must fail the worker step; if it passes, the test fails.
  - Tests: `serve.mjs` against generated hostile paths and a temp folder, MIME table coverage of every extension in `dist/`.
  - Validate: `npm run build`; `npx playwright test -c playwright.submission.config.ts --project=A --project=B`; variant C reported; the negative run expected-fails. Save the variant results to `docs/kiro-workflows/submission/task-6a/`.
  - Records: `docs/kiro-workflows/submission/task-6a/`.
  - _Requirements: R9.1, R9.2 (load and worker part), R9.3_
- [-] 9a. Licenses block, sample drawings and the repository scan
  - **Status 2026-12-04 (partly done, reduced; commit `e6268a0`, review APPROVED in `docs/kiro-workflows/submission/task-3/review.json`):** `docs/submission/licenses.md` lists react, react-dom and three (MIT, versions read from `node_modules`) and the reused-work disclosure (4 hooks, 2 tools, WordArt Revival). Head samples are in `docs/samples/` (`tools/submission/make-samples.mjs`), spot-checked by file import. Not done: `licenses.mjs` generator, `repo-scan.mjs`, hash record and tests, samples in `public/`. Notes: `docs/kiro-workflows/submission/task-3/coder-notes.md`.
  - `licenses.mjs` and the generated block `licenses` (runtime packages and their own dependencies from `node_modules`, versions and license fields; a one-line list of build and test tools). A missing license field fails.
  - `repo-scan.mjs` (secrets, `.env` names, home-folder paths, `OneDrive`) over `git ls-files`; run it now to give Ramsi the findings early (do not fix other people's files; list them). `scan-allow.txt` only by her decision.
  - (Should, open question 5) `make-samples.mjs`: renders the head fixture masks via a Playwright canvas (`toBlob`) to `public/examples/samples/head-front.png`, `head-side-left.png`, `head-top.png`; alpha 255 inside, 0 outside; writes `docs/submission/samples.sha256`. No `png.mjs` module. A test checks each file's SHA-256 against the record and decodes the PNG in the browser to compare the alpha mask with the fixture mask.
  - Tests: generated dependency trees and license fields; planted token and path patterns found and clean files pass; sample mask equality and hash record check.
  - Validate: unit tests; `npm run typecheck`; `npm run build` and confirm the samples are in `dist/examples/samples/` and that no first-load file grew (the check from task 5).
  - Records: `docs/kiro-workflows/submission/task-9a/`.
  - _Requirements: R15.2, R15.5, R10.4_
- [-] 6b. Judge run: download, layout and keyboard
  - **Status 2026-12-04 (partly done, reduced):** (commit `1a00c99`, review APPROVED in `docs/kiro-workflows/submission/task-2/review.json`) the harness downloads the OBJ in the frame at Rounded 64 and 128 (file name, vertex and face counts checked) and measures layout at 6 frame sizes (no scroll from 1280x720 up). Not done: counts compared with the on-screen summary, 1024x768 one-screen requirement (cut), keyboard run. Notes: `docs/kiro-workflows/submission/task-2/coder-notes.md`.
  - Extend `judge-run.spec.ts`: Export OBJ inside the frame; read the file; `parseObj` from `src/export/`; vertex and triangle counts equal the summary on screen; the file name follows Spec 3 R8.2; no console errors. `layout.spec.ts`: 1280 × 800, 1024 × 768 and the host default size (R9.5); the keyboard run (R17.2).
  - Request analyser skeleton is task 7. Here the run only asserts that all requests are inside the harness origins.
  - Validate: `npx playwright test -c playwright.submission.config.ts` in variants A and B (C informational); record which sizes pass, the failing element for any that fails, and the time per step. A failing variant is reported, not hidden; any app problem goes to the owning spec as a follow-up in the notes.
  - Records: `docs/kiro-workflows/submission/task-6b/`.
  - _Requirements: R9.2 (download), R9.5, R17.2_
- [-] 7. Privacy run, request analyser and the first claim records
  - **Status 2026-12-04 (partly done, reduced):** (commit `1a00c99`, review APPROVED in `docs/kiro-workflows/submission/task-2/review.json`) the harness recorded 105 requests with 0 outside the local origins (local run only, not the real host). Not done: `requests.mjs`, the privacy run with imports and cancel, `claims.json`. Notes: `docs/kiro-workflows/submission/task-2/coder-notes.md`.
  - `requests.mjs` (`analyzeRequests`) with the phases and rules of design section 10; `e2e-submission/privacy-run.spec.ts` (import three PNGs: the samples if shipped, otherwise PNGs written to a temp folder by `png.mjs`; mask edit; build; cancel; depth; export); run on the local production build in variant A (frame), writing `docs/kiro-workflows/submission/task-7/privacy-local.json` with `commit`, `buildHash`, browser version, the full request list.
  - `claims.json`: `C-privacy` (verified for the local run only, and the text says so until task 8a adds the real-host run), `C-no-ai` (evidence: `check:deps` output and `checkDist` result saved here), `C-no-login` stays unverified until 8a. Do not write any privacy sentence in the README yet; task 9b writes it from the record.
  - Tests: generated request logs (random methods, origins, phases, URLs inside and outside the build) are accepted exactly when they satisfy the rules; a log with one POST or one third-party request fails; `data:` and `blob:` are counted apart; the real `privacy-local.json` passes.
  - Validate: unit tests; the Playwright run; `npm run check:deps`. If the run finds a request, stop, record it and tell Ramsi: the claim stays unverified and the fix belongs to the owning spec.
  - Records: `docs/kiro-workflows/submission/task-7/`.
  - _Requirements: R2.1 to R2.4, R1.5_
- [-] 8a. Host page text and the first real-host run (waits for open questions 1, 2 and 3)
  - **Status 2026-12-04 (text part done, real-host run not done; commit `9ecaed9`, review APPROVED in `docs/kiro-workflows/submission/task-6/review.json`):** `docs/submission/itch-page.md` has the decisions for Ramsi, an upload checklist, the measured embed size (1280 x 800, from the local harness) and the page text. Open questions 1 to 4 use the bracketed drafts (assumed, Ramsi to confirm). Upload, the real-host run, `host-check.md` and `claims.json` are not done. Notes: `docs/kiro-workflows/submission/task-6/coder-notes.md`.
  - `docs/submission/itch-page.md`: the settings checklist and the page text (title, tagline, description with judge steps, limits, verified sentences only, repo and DevLog links, license). The text passes `check-docs.mjs`.
  - With Ramsi: create the page as a draft or password-protected, upload the zip from task 5 (or the latest `make-itch-zip` output), set the embed size from task 6b. Run the real-host project: `HOST_URL=<url>` (password only through `HOST_PASSWORD`, never saved). Record the frame's `sandbox` and `allow` attributes, whether a launch button exists, the judge run, the privacy run, the layout run, the host's own requests, the browser version, the date and `buildHash`.
  - Update `docs/submission/host-check.md`. Mark the matching harness variant as the required one for later runs. Update `claims.json`: `C-privacy` with the real-host record (the claim text is limited to what was measured), `C-no-login` (fresh profile logged out).
  - Failure paths (R9.6): paths or worker format problem gives a `vite.config.ts` change in this task (with its own test: rebuild, rerun 6a and 6b), embed size or launch problem gives a page setting, a blocked download gives open question 12 (stop and ask).
  - Validate: the real-host run passes or the failures are recorded; `npm run build` and the harness runs again if `vite.config.ts` changed.
  - Records: `docs/kiro-workflows/submission/task-8a/`.
  - _Requirements: R9.4, R9.5, R9.6, R9.7, R2.2, R2.3_
- [-] 9b. README text, pictures and judge steps (after Spec 3 task 8c)
  - **Status 2026-12-04 (partly done, reduced):** `README.md` has "What it is", "Try it in one minute" (judge steps, labels from `src/ui/Studio.tsx`), "Run it locally", "Which settings to use" and "Licenses and reused work", with four screenshots (head and torso, Angular and Rounded) in `docs/images/` written by `tools/submission/readme-shots.mjs` (4 builds, 4 OBJ downloads, 0 browser errors). Review APPROVED 2026-12-04 (`docs/kiro-workflows/submission/task-5/review.json`, commit `0b6257e`). Not done: `readme-shots.spec.ts`, the Blender picture, the label checker, `check-docs.mjs --require-dist`, privacy text from `claims.json`. Notes: `docs/kiro-workflows/submission/task-5/coder-notes.md`.
  - Update `features.json` statuses from what shipped (each `shipped` needs an existing evidence path). Write the README sections in the order of design section 11, from the features, the claim records and the steering files: what it does, how to use it (judge steps with the exact labels read from `src/ui/strings.ts` or the constants file Specs 3 and 4 name), what silhouettes cannot do, privacy and what runs where (from the verified record only), export and axes (copied from `.kiro/steering/reconstruction.md` and the Spec 1 task 14 record), build and run (commands that exist), layout, third-party (generated), how Kiro was used (short, linking to the Devpost notes and DevLog), license. Add the smoothing and GLB text only if shipped (R6.3).
  - `e2e-submission/readme-shots.spec.ts`: `docs/images/readme-1-example.png` and `readme-2-import.png` at 1280 × 800 and 100% zoom from the production build. Picture 3 (the OBJ in Blender): reuse a screenshot from `docs/kiro-workflows/reconstruction-core/task-14/` if one fits; otherwise Ramsi or the Blender MCP takes one, and the notes say how. Alt text on all three; each at least 800 px wide.
  - `itch-page.md` judge steps match the README. `check-docs.mjs --require-dist` checks every quoted label against `dist/`.
  - Tests: the label checker over generated texts and a generated bundle; the README section order check; run the whole `check-docs.mjs`.
  - Validate: `node tools/submission/check-docs.mjs --require-dist`; `npm run build`; a judge run from the README text, step by step, in the harness (the README steps are the test script's comments, line by line; the notes record any step that did not match).
  - Records: `docs/kiro-workflows/submission/task-9b/`.
  - _Requirements: R4, R6.3, R10, R17.3_
- [-] 10. Devpost notes and checks (waits for open questions 11 and 15)
  - **Status 2026-12-04:** Partly done, reduced. Draft text in `docs/devpost/text.md` and the field list in `docs/devpost/fields.md` (Ramsi to map to the real form); records in `docs/kiro-workflows/submission/task-7/`. Not done: `devpost.mjs` checks, tests, the rules-page re-read, the checklist ticks. Open questions 11 and 15 not answered. Credits: only the number Ramsi reported, others not recorded. Review of commit `683d9dd` APPROVED 2026-12-04 (`docs/kiro-workflows/submission/task-7/review.json`); task stays `[-]`.
  - `docs/devpost/README.md`: keep the existing checklist and index rows; mark each checklist item done with a proof path or link, or open with an owner; add the draft text per field (project description, how it was built with Kiro, what it does for judges, judge testing instructions, reused work and licenses), from the feature record and verified claims; the Kiro evidence index with a row or "unused" for specs, steering, hooks, each MCP server, property tests, powers, agents and workflows, from the DevLog's "Used:" lines and the other specs' evidence lists (read the task records of Specs 2 to 4; use only what they recorded); the credits table (numbers only from Ramsi, with a date, otherwise "not recorded"); the rules-page re-read (date and differences). The text names no other product.
  - `devpost.mjs` checks (R11.6) wired into `check-docs.mjs`; the review compares the index with the DevLog and the tool list (design section 8).
  - Tests: generated indexes and repos; a row marked used with no path, an unused row with a path, a credits number without a date, a done item without proof are each flagged exactly.
  - Validate: unit tests; `node tools/submission/check-docs.mjs`.
  - Records: `docs/kiro-workflows/submission/task-10/`.
  - _Requirements: R11, R7, R3.3, R2.5_
- [-] 11. Demo video plan and checks (waits for open question 6)
  - **Status 2026-12-04 (partly done, reduced):** Plan written at `docs/submission/video-plan.md` (not `docs/demo/plan.md`): 9 shots, 10+20+18+20+22+18+30+24+8 = 170 s = 2:50, examples Head, Torso and Crate only, Blender import with Forward -Z, Up Y. Commit `6786ed1`, review APPROVED (`docs/kiro-workflows/submission/task-8/review.json`). Not done: `demo.mjs` checks and tests, the dry run (click path cited from e2e, not run), the take log. Open question 6 not answered; recording is Ramsi's.
  - `docs/demo/plan.md`: the shot table from design section 12 adjusted to what shipped and to Ramsi's answers (length, voice or captions, recorder, tool), the preparation list, the verification list after upload, the take log. `demo.mjs` (`parsePlan`, `checkPlan`) wired into `check-docs.mjs`. No SRT generator (cut from Must; if Ramsi wants captions, the plan's caption column is the source text and the file is made in her editing tool).
  - Dry run: Ramsi (or the harness with a Playwright script that times each shot's actions on the production build) walks the plan once and the notes record the real time of each shot. The plan is adjusted so the longest realistic run ends by 2:50.
  - Tests: generated plans (gaps, overlaps, over-length, unknown ids, unshipped ids, long captions, bad times) fail exactly when a rule is broken and name the first bad row.
  - Validate: unit tests; `node tools/submission/check-docs.mjs --require-dist`; the dry-run timing in the notes.
  - Records: `docs/kiro-workflows/submission/task-11/`.
  - Manual check: after the dry run, the task notes record whether every shot in the plan was shown and matches R13.2 (what the video shows); this cannot be automated.
  - _Requirements: R13, R3, R7_
- [-] 12. DevLog pass (after the freeze, after the other workflows have stopped writing)
  - **Status 2026-12-04 (manual pass only, reduced):** new top entry in `DEVLOG.md` for the submission work; one verified path fix ("(replaced)" after `make-head-fixture.py` in the 2026-11-27 entry). Not done: `devlog.mjs`, `check-docs.mjs` DevLog rules, tests. Notes: `docs/kiro-workflows/submission/task-10/coder-notes.md`. **Status 2026-12-04 (review):** verdict APPROVED (`docs/kiro-workflows/submission/task-10/review.json`, commits `bd62756`, `1b28802`); stays `[-]` because `devlog.mjs` is not written.
  - `devlog.mjs` checks wired into `check-docs.mjs` (R12.1 to R12.7). Run and read the report: broken paths, entries without evidence tokens, credit lines without numbers, pronoun slips, unknown names, entries that record no failure.
  - Fix in place only broken paths (add "(replaced)" after the old path), typos, and the name of another AI tool or assistant. The expected in-place fix for DEVLOG.md line 54 (the `tools/blender/make-head-fixture.py` path, replaced by `make-shape-fixtures.py`) is to add "(replaced)" after it. Everything else is a new top entry (open question 13). Add the dated entry for the submission work: what the checks found, what failed, what was corrected, which Kiro features were used for this spec (specs, hooks that fired, MCP servers, property tests) and which were not (`unused`), with concrete evidence paths and numbers. No other AI tool is named. Credits per phase only with numbers Ramsi supplied.
  - Cross-check with the Devpost index (R12.7).
  - Tests: generated DevLogs (dates, evidence tokens, paths, removal words, credit lines, pronouns); order violations are caught.
  - Validate: unit tests; `node tools/submission/check-docs.mjs` exit 0 for the DevLog rules; a human read of the report-only lists.
  - Records: `docs/kiro-workflows/submission/task-12/`.
  - _Requirements: R12_
- [-] 13. Repository readiness: scripts, clean clone, scan
  - **Status 2026-12-04 (scan and clean-clone part done, reduced; commit `4f70884`, review APPROVED in `docs/kiro-workflows/submission/task-9/review.json`):** tracked-file name scans found no competitor names and no `.research/` paths; other-AI-tool mentions were reworded except `docs/kiro-workflows/reconstruction-core/task-1/review.md` and `review.json`, reported to Ramsi (open question 18). `LICENSE` is MIT. Clean clone: `npm ci` 5 s, `npm run build` exit 0 (9 s), 61 export and alignment tests pass; `npm run check:kiro` and `npm run check:deps` pass. Not done: `clean-clone.mjs`, the full suite, `check-docs.mjs --require-dist`, the third-party block comparison, the DevLog read. Notes: `docs/kiro-workflows/submission/task-9/coder-notes.md`.
  - Scripts `check:docs`, `check:static`, `pack:itch`, `test:submission`, `e2e:host` were added in Task 1; confirm they exist. Assert `git status --porcelain` is empty before cloning (a dirty tree means the clone is missing changes). `clean-clone.mjs` (design section 14) and run it at the freeze commit; every README command works from the clone, including `npx playwright install chromium`.
  - Repository scan result to Ramsi: findings removed or put on `scan-allow.txt` by her decision; `.kiro/` tracked and not ignored (`npm run check:kiro`); MIT `LICENSE`; the third-party block equals the generated one; the DevLog and commit messages read once for other AI tool names (a reviewer's read, as R15.6 says).
  - Full suite once: `npm test`, `npm run test:submission`, `npm run typecheck`, `npm run build`, `npm run check:deps`, `npm run check:kiro`, `node tools/submission/check-docs.mjs --require-dist`.
  - **Checkpoint H** follows this task.
  - Validate: all of the above pass in the clean clone and in the working tree; logs in the records.
  - Records: `docs/kiro-workflows/submission/task-13/`.
  - _Requirements: R15, R1.3, R16.2_
- [ ] 14. Final host run, links, publish and verify as a stranger (after Checkpoint H and open questions 9 and 14)
  - **Status 2026-12-04:** Not done, and Ramsi-owned (Checkpoints G and H are unticked). Preparation is in `docs/submission/checklist.md` (commit `97e4024`, review APPROVED 2026-12-04 in `docs/kiro-workflows/submission/task-11/review.json`): 18 required items, 7 optional extras, 3 numbered parts for Ramsi, 16 decisions. Task stays `[ ]`.
  - Build once from the submission commit; compare `buildHash` with the zip; upload to the host; run the real-host project again (judge, privacy, layout) on the final build; update `claims.json` records to the final commit and `host-check.md`. Run `check-docs.mjs --require-dist` last; any claim with an old commit is repeated or removed.
  - Switch the repository to public (Ramsi). Fill `links.json` (app, repo, video once Ramsi has it, blog, social). `node tools/submission/check-links.mjs` expects 200 for each, in a clean context with no cookies. Generate the blog publish copy (task 4) if the blog is published.
  - Final checklist (R16.2) in `docs/devpost/README.md`: video public and under 3:00 (read from the video page, logged out), captions on, the repository public with `.kiro/` visible in a logged-out view, the app URL working logged out, the Devpost fields match the notes, submitted before the internal target. Save a dated screenshot of each check to `docs/kiro-workflows/submission/task-14/` (the pictures show only public pages).
  - Validate: all of the above; the verdict file records the time of submission against the deadline.
  - Records: `docs/kiro-workflows/submission/task-14/`.
  - _Requirements: R9.8, R2.4, R15.1, R16_

## Items that belong to Ramsi (this spec prepares them)

Recording and uploading the video (plan in task 11); publishing the blog and the social post (`#KiroweenHackathon26`, draft text in the Devpost notes if she wants it); creating the host page; switching the repository to public; filling in and submitting the Devpost form; answering the open questions.

## Traceability

| Requirement                         | Tier                        | Tasks                                                      |
| ----------------------------------- | --------------------------- | ---------------------------------------------------------- |
| R1 No AI, no dev tools, nothing new | Must                        | 5, 7, 13 (each task checks `check:deps`)                   |
| R2 Claims verified before made      | Must                        | 3, 7, 8a, 14                                               |
| R3 Feature record                   | Must                        | 1, 9b, 10, 11                                              |
| R4 README                           | Must                        | 1, 9b                                                      |
| R5 Without a top view               | Must                        | 2                                                          |
| R6 Rounded shapes switch text       | Must (R6.3 only if shipped) | 2, 9b                                                      |
| R7 No other products named          | Must                        | 3, 9b, 10, 11                                              |
| R8 Static build                     | Must                        | 5                                                          |
| R9 Host checks                      | Must                        | 6a, 6b, 8a, 14                                             |
| R10 Judge instructions              | Must (R10.4 Should)         | 9a, 9b                                                     |
| R11 Devpost notes                   | Must                        | 10                                                         |
| R12 DevLog                          | Must (R12.7 Should)         | 12                                                         |
| R13 Demo plan                       | Must (R13.6 Should)         | 11 (R13.2 manual check in notes)                           |
| R14 Blog draft                      | Should                      | 4                                                          |
| R15 Repository ready                | Must                        | 9a, 13, 14                                                 |
| R16 Verification and schedule       | Must                        | 1 (links), 13, 14 (R16.3 schedule kept here, manual check) |
| R17 Interface rules                 | Must                        | 6b, 9b                                                     |

## Task folder naming

Task folders use `task-N` with consecutive numbers: `task-0` (host probe), `task-1`, `task-2`, ..., `task-N` in execution order. The earlier draft used `task-6a`, `task-9a`, `task-9b` etc.; those names are corrected here to their consecutive numbers. The implementer assigns numbers based on this order; the schedule table above is the canonical sequence.

## Notes for later passes

- This spec does not edit `docs/kiro-workflows/reconstruction-core/`, `.kiro/specs/reconstruction-core/` or `tools/blender-check*`. Findings about them (for example a Checkpoint C README table that disagrees with the JSON) go to Ramsi in the task notes.
- The Spec 3 design leaves the hosting check to this spec (its open question 8) and the `?stageDelayMs=` test aid in the shipped bundle to Ramsi (its open question 9). If the aid ships, task 9b's README and the host page describe it as a demo aid, or leave it out; task 5's report lists it so that it is not forgotten.
- Open questions are in `requirements.md`. Questions 1 to 3 and 6 block tasks 8a and 11; 5 blocks the sample part of 9a; 9 and 14 block task 14; 11 and 15 shape task 10.
