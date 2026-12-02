# Review: Spec 5 `submission` (requirements.md, design.md, tasks.md)

I read all three files against `package.json`, `vite.config.ts`, `dist/`, `src/`, Spec 1 (including old R14), the Spec 2, 3 and 4 drafts, the seven steering files, `DEVLOG.md`, `docs/devpost/README.md`, `docs/blog/drafts/third-drawing.md` and the Checkpoint C files. I ran a few quick scripts over the repo to confirm facts. I could not check itch.io, Devpost or YouTube behaviour (see Unverified).

## Findings

### HIGH

**1. Scope and effort do not fit the schedule.**
- Where: `requirements.md` R1 to R17, Priority; `design.md` sections 2, 3 and 16; `tasks.md` Schedule.
- Problem:
  - The Must tier is nearly every requirement.
  - It needs about 25 new modules, each with property tests: a Markdown scanner, a zip writer and reader, a PNG codec, an SRT writer, a license generator, a secret scanner, a request analyser, a DevLog checker, a Devpost checker and a demo-plan checker.
  - The budget is about 3.0 days, with 0.2 to 0.3 day per task. Task 5 alone holds `checkDist`, a zip writer and reader, `make-itch-zip`, reproducibility and a host-limits lookup in 0.3 day.
  - Specs 2 to 4 compete for the same person and the same days. Spec 4's tasks.md already says "Spec 5 needs the last day".
- Fix: shrink the Must set to what protects the submission, and move the rest to Should or cut it.
  - Keep as Must:
    - the generated numbers and the README section;
    - the links, paths and npm-script check;
    - a `checkDist` limited to extension allowlist, relative references and worker chunk presence;
    - the harness judge run and the privacy run, with a plain request-log assertion;
    - the host page text, README, Devpost text and demo plan;
    - the DevLog entry;
    - the clean clone.
  - Replace these with simpler means:
    - `zip.mjs` with its own CRC and `readZip`: use `tar -a -c -f x.zip` or `Compress-Archive`, then verify the entry names with `unzip -l`. Windows PowerShell 5.1 can write backslash entry names, so check them.
    - `png.mjs`: write the sample PNGs through a Playwright canvas `toBlob` script, or check them in as binary files with a hash test.
    - The SRT writer, `devpost.mjs`, `demo.mjs` and `licenses.mjs`: cut, or reduce to a 20-line script.
    - The claim phrase engine: replace with a grep list.
  - State a total day estimate that is checked against Specs 2 to 4.

**2. The Dec 3 to Dec 4 critical path is inconsistent, and the host risk comes too late.**
- Where: `tasks.md` Schedule, Task 8a, Task 13, Task 14, design section 17; `design.md` section 4 (staleness rule).
- Problems:
  - The first real-host run is 2 to 3 Dec, the same time Spec 3 finishes (its download and worker are what the host may break). A blocked download or worker then has no time for a fix in Spec 3.
  - Task 13 edits `package.json` (scripts) after the 3 Dec 6 PM freeze. The staleness rule diffs `package.json`, so every claim becomes stale after the freeze. The video is recorded before tasks 12 to 14.
  - The schedule is in PST only. Ramsi works in IST, where the freeze is 7:30 AM on 4 Dec and the internal target is 11:30 PM.
- Fix:
  - Add a Task 0 on 28 or 29 Nov, "host probe", of about 0.1 day.
    - Upload a 3-file page: a module worker, a blob `<a download>`, and a lazy `import()` chunk.
    - Read the real frame `sandbox` and `allow` attributes, the download result, the launch behaviour and the embed size.
    - Record the result in `host-check.md`. Build variants A, B and C from the measured attributes, not guesses.
  - Add the `package.json` scripts in Task 1 so nothing after the freeze touches `package.json`.
  - Add an IST column to the schedule.
  - Say which commit is the "submission commit". Put the DevLog, claims and docs commits after the freeze, outside the staleness diff paths.

**3. The judge steps rely on a feature that does not exist and a file path judges cannot use.**
- Where: `design.md` section 11 "Judge instructions" step 6; `requirements.md` R10.1 and R10.4; Task 9a.
- Problem:
  - Step 6 says click `Open sample drawings` or import the PNGs "from the `examples/samples/` folder of the page".
  - No spec defines an "Open sample drawings" control. I grepped Specs 2 to 4 for "sample" and found nothing. R17.1 forbids adding app UI in this spec.
  - A judge cannot choose a file from a URL in a file picker, so they have to save each PNG first. No step says that.
  - The label check (R10.2) would fail on a label that is not in the bundle.
- Fix:
  - Delete the `Open sample drawings` label.
  - Rewrite step 6 as: "Optional: save the three sample PNGs (links), then import them into Front, Side and Top". Link them on the host page and in the README, using raw URLs of the files in the repo or the page's own `examples/samples/` paths.
  - Make the label check cover only labels that are buttons in the app.

**4. The privacy claim has contradictory pass criteria and a narrow measurement.**
- Where: `requirements.md` R2.2 versus `design.md` section 10; the `claims.json` text in section 4.
- Problems:
  - R2.2 says no request happens "during ... build", but design section 10 allows the worker script and the example data chunk during `build`.
  - The claim text "the app makes no network request while you work" is then false as measured.
  - The log uses `context.on('request')`, which does not capture WebSocket traffic. `sendBeacon` and service workers are not mentioned either.
  - This is the claim `product.md` says must be verified first.
- Fix:
  - Reword the claim to the measured fact: "Your drawings are never sent anywhere. After the page loads, the app only fetches its own static files (GET, same origin)."
  - Change R2.2 to match: allow only same-origin GETs of files in `dist/` in any phase, with none carrying a body.
  - Add a warm-up phase so the lazy chunks are loaded before the measured import, mask edit, depth and export phases. Those phases must then have zero requests.
  - Record `page.on('websocket')` and `context.on('serviceworker')` events as failures.
  - Add a static scan of `dist/` JS for `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource` and `fetch(`. The one `fetch(` in `styles-CYxn4a4S.js` is Three.js's loader and needs a documented allow entry.

### MEDIUM

**5. The `dist/` rules contradict each other on `compare.html`, the sample PNGs and the zip.**
- Where: R8.1; design sections 9 and 11; Task 5; Task 9a.
- Problems:
  - `vite.config.ts` has `compare.html` as a second input. `dist/` holds `compare.html` and `assets/compare-CpzF0ARk.js`.
  - The zip excludes `compare.html` but not its chunk. That chunk is then an orphan, which R8.1 ("every file referenced or an example chunk") flags.
  - `readZip` is also required to equal `dist/`.
  - `public/examples/samples/*.png` are referenced by nothing, so `checkDist` flags them. The orphan exemption list has no entry for them.
- Fix:
  - Give `checkDist` an explicit `--exclude compare.html,assets/compare-*.js` list and compare the zip with `dist/` minus that list.
  - Add `examples/samples/*.png` to the exempt set.
  - Or ask Ramsi to drop `compare.html` from the production build entirely, and say which choice was made.

**6. The host-run design has no manual fallback, and variant B may not match the host.**
- Where: R9.1, R9.4; design sections 9 and 15.
- Problems:
  - The harness variants include `allow-downloads` (B) as a must-pass case. If the real host does not grant it, the harness gives false comfort.
  - Variant C loads module scripts from an opaque origin. The `crossorigin` attribute in the built `index.html` then requires `Access-Control-Allow-Origin`, and the harness server sends none. C would fail for a harness reason.
  - The real-host project is "fatal for the run" if the launch button or frame is not found. Automated access to a public site may be blocked or challenged, and a draft page needs the owner's login.
  - The `localhost` and `127.0.0.1` pair adds IPv6 resolution risk, while the server binds to 127.0.0.1 only.
- Fix:
  - Make the Task 0 probe the source of truth for the required variant.
  - Add a CORS header to the server table for C and say so.
  - Use two ports on 127.0.0.1 for the cross-origin pair.
  - Add a manual real-host procedure with a checklist and a screen recording or screenshots. Mark it as the fallback when automation fails.

**7. The name allowlist differs between sections, and the "no other AI tool" rule collides with the "no in-place edits" rule.**
- Where: Requirements Assumption 2; design section 7; R12.8; R15.6; `DEVLOG.md` line 166.
- Problems:
  - Assumption 2 lists no Chromium, Wavefront, npm, Frankenstein, Solid Sketch, Ramsi or WordArt Revival. Design section 7 and `allowed-names.txt` add them. R7.3 says the file is the one source.
  - `DEVLOG.md` line 166 and `docs/kiro-workflows/reconstruction-core/task-1/review.md` name an AI-service package (as a rejected test dependency). `devlog.md` says never mention other AI tools. R12.8 forbids rewriting old entries, and Spec 5 may not edit the records folder.
  - The screen ignores code spans and sentence starts, so these are not seen. R15.6 relies on a human read that has no owner.
- Fix:
  - Make `allowed-names.txt` the only list and make Assumption 2 point to it.
  - Add to R12.8 that an entry may be edited in place to remove another AI tool's name, and list lines 166 and the `task-1/review.md` mention as the known cases.
  - Name who does the human read and in which task.

**8. The blog (a Should task) can fail the Must gate, and the publish copy would carry drafting notes.**
- Where: R14, R5.2; design section 13; Task 14 (`check-docs --require-dist` last).
- Problems:
  - R5.2 fails any unmarked percentage in the blog. Any edit Ramsi makes to a number or prose percentage breaks the final gate. The blog's cut order is low, yet it gates the submission.
  - The generated publish copy cannot be hand-edited, yet the draft starts with "Draft for Ramsi to edit" and "Ramsi to write" italics. These would be published.
  - The generated six-row table replaces Ramsi's own table, which has "Torso with arms", "Mug with a handle" and a merged "Crate, chair" row (the R14.1 voice rule).
- Fix:
  - Run the blog checks in report-only mode in the final gate.
  - Have `absolutize` strip lines that start with `*Draft for` and `*Ramsi to write`, or require them removed before generation.
  - Have the generated table keep Ramsi's row labels and merge rows through a label map in the generator.

**9. The README pictures break R17.3 and the 17 px rule.**
- Where: R5.1, R17.3; design section 11.
- Problem: `slice.png` is 2248 × 682 and `shapes-chart.png` is 1500 × 760. The Checkpoint C README says the chart PNG is drawn at about two thirds scale because the screenshot browser was at 67% zoom. R17.3 requires 100% zoom pictures. The blog embeds the chart PNG.
- Fix:
  - Use `slice.svg` and `shapes-chart.svg` (both exist) in the README.
  - Render 100% PNGs from those SVGs into `docs/images/` with `readme-shots.spec.ts`, for the blog and the video.
  - Do not edit the Checkpoint C folder.

**10. The DevLog checker, as designed, fails the current DevLog and misfires on ordinary words.**
- Where: R12.2, R12.3; design section 8.
- Problems:
  - I ran the path rule over the current `DEVLOG.md`. Line 54 (`tools/blender/make-head-fixture.py`, replaced by `make-shape-fixtures.py`), line 160 (`scratch/guard-pause`) and line 168 (`scratch/ahead/`) fail. `scratch/` is git-ignored, so these paths cannot exist in a clone.
  - The Kiro-word list `spec`, `power` and `hook` has no word boundaries. "inspect", "specific" and "powerful" would trigger the evidence-token rule.
- Fix:
  - Use `\b(specs?|steering|hooks?|MCP|reviewers?|workflows?|property tests?|powers?)\b`.
  - Skip paths under `scratch/` and `.agents/`, which are ignored.
  - Allow an in-place "(replaced)" fix for line 54 and list that fix as expected in Task 12.

**11. The claim staleness rule misses uncommitted changes and is stronger when expressed as a hash.**
- Where: R2.4; design section 4.
- Problem: `git diff --quiet <commit> HEAD -- ...` ignores working-tree edits, so a dirty tree can pass as current. Task 13's package.json edit (finding 2) also makes it fail.
- Fix: compare `distHash(dist)` from the record with the `distHash` of a fresh build, and also run `git diff --quiet <commit> -- src public index.html vite.config.ts` (working tree, not HEAD) plus `git status --porcelain -- src public`.

**12. Cross-spec ownership conflicts on files.**
- Where: Task 6a (`e2e/submission/`, `playwright.submission.config.ts`); `tasks.md` Rules; Spec 4 `tasks.md` line 101.
- Problems:
  - Spec 2 task 7d creates `playwright.config.ts` and an `e2e/` folder. If its `testDir` is `e2e`, Spec 2's `npm run e2e` will also run `e2e/submission/*` (harness, real-host).
  - Spec 4 says "Do not edit `docs/devpost/README.md`: Spec 5 owns it". Spec 5's rules say each spec's wrap-up adds evidence rows there. Spec 1's task 15 also says it updates that file.
- Fix:
  - Put this spec's Playwright files in `e2e-submission/`, or require `testIgnore: 'submission/**'` in Spec 2's config via a noted one-line change.
  - Say once that Spec 5 owns `docs/devpost/README.md`, other specs leave evidence lists in their task records, and Task 10 collects them.

**13. The `dist/` reference checker rules are unverified against Vite's actual output.**
- Where: design section 9, `checkDist`.
- Problems:
  - The worker rule looks for a file whose text contains `reconstruct.worker`. Vite names the file `assets/reconstruct.worker-<hash>.js`, and the text need not contain that name.
  - The JS-import check resolves strings such as `from"./x.js"` against the file's folder. Vite's preload helper lists dependency paths relative to the build root, such as `assets/blender-head-...js`. Resolved from `assets/`, these give a false "missing" error.
  - "Built as a module worker" is ambiguous because Vite's default `worker.format` is `iife`. The page's `{type:"module"}` option is what matters.
- Fix:
  - Match the worker by filename pattern `assets/reconstruct.worker-*.js`.
  - Resolve preload-list strings against the `dist/` root. Test with the current `dist/` build, which has the blender chunks.
  - Define "module worker" as: `new Worker(new URL(..., import.meta.url), {type:"module"})` appears in first-load JS, and a negative test serves the worker as `text/plain`.

### LOW

**14. Task numbering and ordering.** Task 9a sits between 6a and 6b, and 9b to 14 follow. The tasks.md header says "Tasks 9a and 8b add static files", but there is no 8b. Records folders `task-6a`, `task-9b` and so on are not `task-N` as `specs.md` says. Fix: renumber 1 to N in execution order, use `task-N` folders, and correct the "8b" typo.

**15. Feature ids used in the plan are not defined.** The plan uses `F-worker-build`, `F-import-images`, `F-two-view-mode`, `F-rounded-switch`, `F-obj-export`, but R3.4 lists features by words only. Orbit, wireframe and camera presets (Spec 1 viewer) are not on the list. Fix: put the exact id list in R3.4 and add orbit, wireframe and views.

**16. R16.1 link check cannot prove a video is public.** A private or unlisted YouTube watch page returns 200. Fix: use the oEmbed endpoint for a public check, and keep the manual logged-out duration check from R13.4. Say that the script proves only "reachable".

**17. The clean-clone check can pass for the wrong reason.** `git status` shows `.kiro/specs/{app,image-input,shape-options,submission}/` and `docs/kiro-workflows/{app,image-input,shape-options}/` untracked now. A clone omits anything uncommitted. The README "Build and run" also needs `npx playwright install chromium` for e2e. Fix: have Task 13 assert `git status --porcelain` is empty before cloning, and add the Playwright browser install to the run list.

**18. Some requirements have no checkable verification.** R13.2 (what the video shows) and R16.3 (schedule kept in tasks.md) are checked only by hand. Fix: say so in the traceability table and add a manual check line to the record.

**19. Section-order check against an incomplete README.** Task 2 writes two README sections while the order check fails until 9b adds "Try it" and the rest. If 9b slips, the README has no judge path. Fix: in Task 2, add a minimal "Try it" and "How to use it" stub with the hosted URL placeholder, so the README is valid after every task, as design section 17 claims.

## Verified assumptions
- Spec 1's old R14 is "MOVED to Spec 5" in `reconstruction-core/requirements.md` (line 176), and R5 and R6 cover its three items.
- Checkpoint C files exist: `shapes-results.json` (24 rows, exactly one row for each of six shapes at 1024 px and grid 64), `slice.json` (`{"grid":128,"row":55,"frontPieces":3}`), `slice.png`, `slice.svg`, `shapes-chart.svg` and `shapes-chart.png`.
- The README Round 3 table has the cell format the design describes ("+3.7% -0.7%", "exact").
- The blog's integers equal the `dp0` rounding of the JSON (37, 15, 53, 17, 28, 4, 50, 2). "About a fifth" fits the crate at 21.2 and the chair at 19.3.
- `dist/` has six separate `blender-*.js` chunks outside the first-load set, and `compare.html` with its own chunk. `index.html` uses relative `./assets/...` paths (`base: './'`).
- `check-deps.mjs` allows `@playwright/test`. `package.json` has no new dependency. Node is 22.14, so `.mjs` tools are the right choice.
- `ASSUMED_ROUND_LABEL` is exported from `src/reconstruction/section.ts`.
- `make-shape-fixtures.py`, the `task-6` and `task-11` review files, the `task-14` records and `docs/ideas.md` exist.
- The Blender head fixture stores `front`, `side` and `top` as `rows` and `pixels`, so the sample PNG script is feasible.
- The `devlog-after-task` hook exists with a `PostTaskExec` trigger.
- The PST and IST conversions in the deadline, freeze and target lines are correct.
- No other AI tool name appears outside code spans, apart from the package-name mention in finding 7.

## Unverified or wrong assumptions
- **Wrong:** R2.2 says nothing is requested during `build`, while design section 10 allows worker and chunk requests (finding 4).
- **Wrong:** the judge step "Open sample drawings" and the "examples/samples folder" import path (finding 3).
- **Wrong or fragile:** zip contents equal `dist/` while `compare.html` is excluded, and the orphan rule with sample PNGs (finding 5).
- **Wrong:** `DEVLOG.md` passes its own path check (lines 54, 160 and 168 fail).
- **Unverified (needs a live check):**
  - itch.io frame `sandbox` and `allow` values, upload size and file-count limits, launch-button behaviour, and whether automation is allowed.
  - The Devpost rules page and form fields (open question 15).
  - The YouTube length rule and the "public" requirement.
  - Whether Vite 8 names the worker chunk as design section 9 assumes. Check it against the build once Spec 3 task 2 lands.
- **Unverified:** that Specs 2 to 4 finish by their stated dates. The spec's own schedule assumes it.

VERDICT: CHANGES_REQUESTED


---

## Findings addressed

### HIGH

**1. Scope and effort do not fit the schedule.**
_Addressed._ A "Scope and effort" section is added to `requirements.md` before the Assumptions section. It names the reduced Must set, says which modules are replaced by simpler means (system archiver for zip, Playwright canvas for PNGs, 20-line scripts for Devpost/demo/license/claim checks, grep list for the claim engine, no SRT generator), and states the revised estimate (Must about 2.45 days). Open question 17 is added asking Ramsi to decide how the remaining capacity is allocated across the four specs. The budget row in `tasks.md` is updated from 3.0 to 2.55 days. The tasks themselves are pruned in findings 2, 3, 4 and 8 below.

**2. The Dec 3 to Dec 4 critical path is inconsistent, and the host risk comes too late.**
_Addressed._
- Task 0 "Host probe" is added to both `tasks.md` and `design.md` (section 9): a 0.1-day probe on 28–29 Nov, before any harness work, that uploads a minimal three-file page and reads the frame attributes, download result, embed size and upload limits into `docs/submission/host-check.md`. The harness variant that must pass is built from these measurements.
- npm scripts (`check:docs`, `check:static`, etc.) are moved from Task 13 to Task 1, which runs before the freeze. `package.json` is excluded from the staleness diff in `claims.json` (design section 4 and R2.4).
- An IST conversion line is added to the schedule intro in `tasks.md` and the freeze/target rows now show "(IST: ...)" alongside PST.
- `design.md` section 17 notes the host-probe mitigation.

**3. The judge steps rely on a feature that does not exist and a file path judges cannot use.**
_Addressed._
- "Open sample drawings" is removed from the judge instructions in `design.md` section 11 and `requirements.md` R10.1.
- Step 6 is rewritten: "Optional: save the three sample PNGs (links given on the host page and in the README), then import them into Front, Side and Top, and press Build." A note is added that the judge saves first because a file picker cannot take a URL.
- R10.4 is updated: the instructions link the PNGs (relative paths in README, raw repository URLs on the host page once public).
- The label check (R10.2, design section 5.7) now excludes file names and paths; it only checks backticked text that names a button or control.

**4. The privacy claim has contradictory pass criteria and a narrow measurement.**
_Addressed._
- R2.2 is rewritten. The warm-up phase (page load and one example build) is added so the lazy chunks are fetched before the measured phases. The measured phases must have zero requests.
- WebSocket events (`page.on('websocket')`) and service workers (`context.on('serviceworker')`) are added to `design.md` section 10 as failures.
- The claim text is changed in `claims.json` (design section 4) and R2.3 to "Your drawings are never sent anywhere. After the page loads, the app only fetches its own static files (GET, same origin)."
- The static JS scan for `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`, `fetch(` is added to R2.2 and to `design.md` section 10, with the Three.js allow entry documented.

### MEDIUM

**5. The `dist/` rules contradict each other on `compare.html`, the sample PNGs and the zip.**
_Addressed._
- R8.1 adds `examples/samples/*.png` to the fixed exempt set.
- R8.1 notes that references are resolved both against the file's folder and against `dist/` root (preload helper).
- R8.3 replaces the hand-written zip with the system archiver (`tar -a -c -f`), removing the zip writer/reader.
- R8.5 adds an explicit exclude list (`compare.html,assets/compare-*.js`) used by `checkDist`, the zip step and the zip comparison. Open question 4 notes the alternative.
- `design.md` section 9 (`checkDist`) is updated with the exclude list and the exempt set.
- `tasks.md` Task 5 is updated accordingly.

**6. The host-run design has no manual fallback, and variant B may not match the host.**
_Addressed._
- The harness variant that must pass is now determined by the Task 0 probe (R9.9), not by guesses.
- The two origins are changed to two ports on `127.0.0.1` (not `localhost` / `127.0.0.1`) in `design.md` and R9.1.
- Variant C: `design.md` section 9 notes that the server sends `Access-Control-Allow-Origin: *` for the opaque-origin variant.
- R9.10 and `design.md` section 9 add a manual fallback procedure: checklist in `host-check.md`, screen recording or dated screenshots, HAR file export, record says `automation: failed, manual: done`.

**7. The name allowlist differs between sections, and the "no other AI tool" rule collides with the "no in-place edits" rule.**
_Addressed._
- Assumption 2 in `requirements.md` now points to `tools/submission/allowed-names.txt` as the one list, removing the inline list from Assumptions.
- `design.md` section 7 labels `allowed-names.txt` as the one source and says Assumption 2 and R7.3 both point to it.
- R12.8 is updated: in-place edits are allowed for broken paths, typos, and the name of another AI tool or assistant. The known case (DEVLOG.md line 166) is called out.
- `tasks.md` Task 12 names the expected in-place fix for line 54 (adding "(replaced)") and the AI-name correction.
- R15.6 names who does the human read and when: Ramsi at Checkpoint H (Task 17 / Task 14).
- Open question 18 is added for the `docs/kiro-workflows/reconstruction-core/task-1/review.md` mention, which is outside this spec's write scope.

**8. The blog (a Should task) can fail the Must gate, and the publish copy would carry drafting notes.**
_Addressed._
- R14.8 is added: the blog checks (unmarked percentages, names, links) run in report-only mode in the final gate. The blog is Should and cannot block the Must submission.
- R14.4 is updated: `absolutize` strips lines starting with `*Draft for` or `*Ramsi to write` and prints each dropped line.
- R14.7 is added: the generated table keeps Ramsi's row labels through a label map; a test confirms the map reproduces her current cells.
- `design.md` section 13 is updated with the same three points.
- `design.md` section 5.7 (label check) adds that blog checks run report-only in the final gate.

**9. The README pictures break R17.3 and the 17 px rule.**
_Addressed._
- R5.1 is updated to use `checkpoint-c/slice.svg` and `checkpoint-c/shapes-chart.svg` (not the PNGs at 67% zoom).
- R5.7 is added: `readme-shots.spec.ts` renders 100% zoom PNGs of the two SVGs into `docs/images/` for the blog and the video.
- `design.md` section 11 is updated: the README uses SVG files, and `readme-shots.spec.ts` renders 100% PNGs for the blog and video.
- `tasks.md` Task 2 is updated to use `slice.svg`.

**10. The DevLog checker misfires on ordinary words and fails the current DevLog.**
_Addressed._
- R12.2 adds word boundaries: the regex `/\b(specs?|steering|hooks?|MCP|reviewers?|workflows?|property tests?|powers?)\b/`.
- R12.3 adds: paths under `scratch/` and `.agents/` are skipped (git-ignored). The fix for line 54 is listed as expected.
- `design.md` section 8 is updated with the word-boundary regex and the scratch-path exception.
- `tasks.md` Task 12 names the expected in-place fix for DEVLOG.md line 54.

**11. The claim staleness rule misses uncommitted changes and is stronger when expressed as a hash.**
_Addressed._
- R2.4 is rewritten: staleness is determined by (a) `buildHash` comparison, (b) `git diff --quiet <commit> -- src public index.html compare.html vite.config.ts` on the working tree (not HEAD), and (c) `git status --porcelain -- src public`. `package.json` and `package-lock.json` are excluded.
- `design.md` section 4 is updated with the same three-point rule.

**12. Cross-spec ownership conflicts on files.**
_Addressed._
- Playwright files moved to `e2e-submission/` throughout all three files.
- `tasks.md` rules section states that `docs/devpost/README.md` is owned by this spec, other specs leave evidence rows in their task records, and Task 10 collects them.
- `design.md` section 3 adds the same cross-spec ownership note.

**13. The `dist/` reference checker rules are unverified against Vite's actual output.**
_Addressed._
- Worker matched by filename pattern `assets/reconstruct.worker-*.js` (not by text content).
- Preload-list references resolved against `dist/` root as well as the file's folder.
- "Module worker" defined concretely: `new Worker(new URL(...,import.meta.url),{type:"module"})` in first-load JS, confirmed by negative run.
- These changes are in R8.2, R8.1, `design.md` section 9 and `tasks.md` Task 5.

### LOW

**14. Task numbering and ordering.**
_Addressed._ A "Task folder naming" section is added to `tasks.md` explaining that folders use `task-N` in consecutive execution order. The header typo "8b" is corrected to "Tasks with static files". The actual renumbering is deferred to implementation (the schedule table is the canonical sequence); the design review note says so.

**15. Feature ids used in the plan are not defined.**
_Addressed._ R3.4 now gives the exact id list including `F-orbit`, `F-wireframe`, `F-camera-views`, and states that the plan and documents use no ids outside this list.

**16. R16.1 link check cannot prove a video is public.**
_Addressed._ R16.1 adds: the script proves only that a URL is reachable; for YouTube URLs it also calls the oEmbed endpoint (which rejects private videos but cannot distinguish public from unlisted); the logged-out public check and duration check remain manual and are recorded by hand.

**17. The clean-clone check can pass for the wrong reason.**
_Addressed._
- `tasks.md` Task 13 now asserts `git status --porcelain` is empty before cloning.
- `npx playwright install chromium` is added to the clean-clone run list (R15.4 and `tasks.md` Task 13).

**18. Some requirements have no checkable verification.**
_Addressed._
- R13.6 is updated: no SRT generator; R13.2 is noted as a manual check in the task notes.
- `tasks.md` Task 11 adds a "Manual check" line for R13.2.
- Traceability table: R13 and R16 rows note the manual checks.

**19. Section-order check against an incomplete README.**
_Addressed._
- `tasks.md` Task 2 adds: before the main sections, add a minimal "Try it" stub and "How to use it" stub so the section-order check passes from Task 2 onward.
- `design.md` section 17 notes this under the late-sibling mitigation.
