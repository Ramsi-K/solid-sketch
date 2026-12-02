# Requirements: Submission (Spec 5)

## Introduction

Get Solid Sketch from "works on localhost" to "a judge can find it, run it, read about it and watch it, with every claim backed by something in the repo". This spec produces and checks the submission material for the Kiroween 2026 Hackathon (Frankenstein category): the README (including the section on what happens without a top view, moved here from Spec 1 R14), the static build and its checks on the real host, the DevLog, the Devpost notes, the demo video plan and the blog draft.

**Where this sits.** Spec 1 (`reconstruction-core`, done) gave the pure core, the Checkpoint C evidence (`docs/kiro-workflows/reconstruction-core/checkpoint-c/`) and the six Blender examples. Spec 2 (`image-input`) adds image import, masks and alignment. Spec 3 (`app`) adds the worker build, depth, export and the stale rule. Spec 4 (`shape-options`) adds smoothing (and GLB if it ships). This spec adds **no app features**. It reads what those specs deliver, and its checks fail when a document claims something that did not ship or that nobody verified. The only app-side changes it may make are static sample files and `vite.config.ts` if a host check proves it is needed (R9.6).

**Target (from `product.md`).** A useful, editable base form from ordinary artist reference sheets. Normal input is front, side and top. Front plus side alone is an explicit two-view mode with a warning. Silhouettes do not recover eye sockets, nostrils or mouths, and no document written under this spec promises that.

**Deadline.** December 4, 2026, 2 PM PST (December 5, 3:30 AM IST). No extensions. Schedule in `tasks.md`.

## Glossary

- **Submission material:** `README.md`, `docs/devpost/README.md`, `docs/demo/plan.md`, `docs/blog/drafts/third-drawing.md`, `docs/submission/itch-page.md` (the text of the host page), and `DEVLOG.md`.
- **Checkpoint C files:** `docs/kiro-workflows/reconstruction-core/checkpoint-c/` (`shapes-results.json`, `blender-head-results.json`, `slice.json`, `slice.png`, `shapes-chart.svg`, `shapes-chart.png`, `README.md`). They are the only source of the numbers and pictures in the "without a top view" section.
- **Generated block:** a region of a Markdown file between `<!-- generated:NAME:start -->` and `<!-- generated:NAME:end -->`, written by `tools/submission/check-docs.mjs --write` from a data file. **Number marker:** an inline `<!--n:KEY-->text<!--/n-->` whose text is written from a data file.
- **Feature record:** `docs/submission/features.json`, one entry per user-visible feature the material may mention, with a status (`shipped`, `partial`, `not-shipped`) and evidence paths.
- **Claim:** a sentence that asserts something the reader cannot see for themselves, for example "your drawings never leave your device" or "no AI at runtime".
- **Claim record:** `docs/submission/claims.json`, one entry per claim, with the evidence file that verifies it.
- **Static build:** the folder `dist/` that `npm run build` writes, and the zip made from it for the host.
- **Host:** the website that serves the static build to judges. Proposed: itch.io (see Open questions).
- **Host check:** a run of the real app on the host (or, for rehearsal, on a local server that imitates the host's iframe) that tests worker loading, asset paths, downloads and requests.
- **Judge run:** the shortest path a judge takes with no account: open the URL, click an example, see the mesh, download the OBJ.
- **Shot:** one row of the demo plan (start, end, feature, what is on screen, caption).

## Priority

Must: R1 to R11, R12 (1 to 3, 5, 6, 8), R15, R16, R17, each at the reduced size described in "Scope and effort" below. Should: R10.4 (sample drawings, Open question 5), R12.4, R12.7, R13.6 (captions, now a note and not a generator), R14 (the blog draft; publishing is Ramsi's). Stretch: none. The tiers repeat in the traceability table in `tasks.md`.

## Scope and effort

The first draft needed about 25 new modules, each with property tests, in about 3.0 days, for one person who also builds Specs 2 to 4. The Must set is reduced to what protects the submission: the generated numbers and the README section; the links, paths and npm-script check; a `checkDist` limited to the extension allowlist, relative references, worker chunk presence and a static scan for network APIs; the harness judge run and the privacy run with a plain request-log assertion; the host page text, README, Devpost text and demo plan; the DevLog entry; the clean clone. These are replaced by simpler means: the zip is made by the system archiver (`tar -a -c -f`) and its entry names are checked from a listing (no zip writer or reader); sample PNGs are drawn by a Playwright canvas script and checked in with a hash test (no PNG codec); no SRT writer; the Devpost and demo-plan checks are about 20 lines each inside `check-docs.mjs`; the license block is about 20 lines; the claim screen is a list of regular expressions; the repository scan is about 30 lines. The day estimate is in `tasks.md` (Must about 2.45 days, Should about 0.25). It is not yet checked against Specs 2 to 4 (Open question 17).

## Assumptions

1. Specs 2, 3 and 4 land as drafted. If a feature does not ship, its entry in the feature record is `not-shipped` and no document may present it as working (R3).
2. "Other products" in the no-naming rule (R8) means products that do something similar to Solid Sketch. Platforms and formats the project depends on or delivers to may be named, and only those in `tools/submission/allowed-names.txt`, which is the one list (design section 7 gives its starting content).
3. The numbers in the README come from the Checkpoint C files exactly as they are. This spec does not rerun the Blender experiments.
4. Playwright Chromium is the only browser the host checks automate. The Firefox and Safari behaviour is **not** claimed anywhere unless a person tests it and records it (R9.7).
5. Ramsi records and uploads the video and publishes the blog and social posts. This spec supplies the plan, the checks and the text (R13, R14). Who does what is in the open questions.

## Requirements

### R1. No AI, no development tools, nothing new in the build

**User story:** As a judge and an artist, I want the finished app and everything shipped with it to be plain deterministic geometry, so that the description matches the product.

1. THE SYSTEM SHALL NOT use any AI model, AI service, learned component or generated asset anywhere in the finished app or in the files shipped to the host, including the static build, the sample drawings and the host page text.
2. THE SYSTEM SHALL NOT depend at runtime on any development tool. Kiro, MCP servers and Blender are development aids only.
3. THE SYSTEM SHALL NOT add a dependency: `dependencies` and `devDependencies` in `package.json` stay as Spec 2 task 1 recorded them, and `npm run check:deps` passes. The submission tools use only Node's built-in modules and the packages already installed.
4. WHEN the static build is checked, THE SYSTEM SHALL fail if `dist/` holds a file whose extension is not on an allowlist (`.html`, `.js`, `.css`, `.json`, `.svg`, `.png`, `.ico`, `.txt`) or that looks like a model or binary blob (for example `.onnx`, `.wasm`, `.bin`, `.gguf`, `.safetensors`, `.pb`, `.tflite`, `.zip`), or if any shipped HTML names a script or stylesheet on another origin.
5. THE README and the host page text SHALL state that there is no AI at runtime. That statement SHALL be recorded as a claim and verified by 4 and by `check:deps` (R2).
   _Property-test ideas:_ over generated `dist/` trees (random names, extensions, nesting), the checker flags exactly the trees that hold a disallowed extension or an external origin in HTML and passes the rest; over generated `package.json` pairs (baseline and current), the checker flags exactly the pairs where either list differs; the checker output is identical for the same tree listed in a different order.

### R2. A claim is made only after it is verified

**User story:** As a judge, I want "your drawings stay on your device" to be true, so that I can trust the rest of the description.

1. THE SYSTEM SHALL NOT state in any submission material that uploads stay on the device, that nothing is sent anywhere, or that the app runs locally, until a claim record says it was verified, with an evidence file and the commit it was verified at (`product.md`).
2. THE SYSTEM SHALL verify the privacy claim by a Playwright run on the production build, once on a local static server and once on the real host, that imports three drawings, builds, changes depth and exports, while recording every network request, WebSocket and service worker. The run has a warm-up phase (page load and one example build, so the lazy chunks are fetched) followed by the measured phases (import, mask edit, build, cancel, depth change, export). The claim is verified only if every request in any phase is a same-origin GET or HEAD of a file that exists in `dist/` and carries no body, the measured phases make no request at all, no WebSocket or service worker is opened, and a static scan of the built JS finds none of `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource` or `fetch(` except entries on a documented allow list (the one `fetch(` in the Three.js loader code).
3. THE SYSTEM SHALL word the privacy claim to match what was measured. Requests made by the host's own page around the game (not by Solid Sketch) are listed in the evidence and are described as the host's, not hidden. The claim text is limited to what was measured: "Your drawings are never sent anywhere. After the page loads, the app only fetches its own static files (GET, same origin)."
4. WHEN the evidence file is older than the current build (the record's `buildHash` differs from the `distHash` of a fresh build, or the working tree differs from the recorded commit in `src`, `public`, `index.html`, `compare.html`, `vite.config.ts`, `package.json` or `package-lock.json`, or `git status --porcelain` lists a change in `src` or `public`), THE SYSTEM SHALL report the claim as stale and fail the docs check until the run is repeated.
5. IF a claim phrase from the claim pattern list appears in submission material with no verified claim record, THEN THE SYSTEM SHALL fail the docs check and name the file, line and claim id.
   _Property-test ideas:_ over generated documents that contain zero or more claim phrases (several spellings, upper and lower case, inside lists and tables) and generated claim records (missing, unverified, stale, verified), the checker fails exactly when a phrase appears without a verified, current record, and always reports the first offending line; a request-log analyser over generated logs (random methods, origins, phases) accepts exactly the logs that satisfy 2.

### R3. One feature record keeps the documents honest

**User story:** As Ramsi, I want one list of what the app really does, so that the README, Devpost text and demo never describe a feature that did not ship.

1. THE SYSTEM SHALL keep `docs/submission/features.json` with one entry per feature: `id` (`F-` plus lowercase words), `title`, `spec` (1 to 4), `status` (`shipped`, `partial`, `not-shipped`), `evidence` (paths to a test file, an e2e run or a record), and a `note` for `partial`.
2. WHEN a feature's status is `shipped`, THE SYSTEM SHALL require at least one evidence path that exists in the repo.
3. WHEN submission material references a feature by its marker (`<!--f:F-id-->` on the line or table row that describes it), THE SYSTEM SHALL fail the docs check unless the status is `shipped`, or `partial` with the line saying so in the words of the `note`.
4. THE SYSTEM SHALL list at least these features, each with the Spec that delivers it: these ids, and the plan and the documents use no others: `F-examples` (one-click examples), `F-two-view-mode` (two-view mode with warning), `F-import-images` (import PNG and JPEG), `F-mask-transparency`, `F-mask-threshold`, `F-alignment-frames`, `F-overlay-guides`, `F-incompatible-warning`, `F-worker-build` (build in a worker with progress and cancel), `F-depth-control`, `F-stale-rule`, `F-empty-result`, `F-rounded-switch`, `F-obj-export`, `F-orbit`, `F-wireframe`, `F-camera-views` (front, side and top camera presets, Spec 1 viewer), `F-smoothing`, `F-glb-export`.
5. IF the feature record is not valid JSON, has a duplicate id, an unknown status, or a `shipped` entry without evidence, THEN THE SYSTEM SHALL stop with exit code 2 and say which entry.
   _Property-test ideas:_ over generated feature records and generated documents with markers, the checker passes exactly when every referenced id exists with an acceptable status; removing one evidence path from disk turns exactly that entry into a failure; shuffling the entries changes nothing.

### R4. README: what it is, how to try it, how to run it

**User story:** As a judge or an artist opening the repository, I want to know what this is and try it within a minute, so that I do not need to read the specs.

1. THE README SHALL contain, in this order: the name and status; a "Try it" line with the hosted URL and the one-click judge path; what the app does, with at least three pictures of the running app (an example built, a drawing imported with its mask, an exported OBJ in Blender), each with alt text; how to use it in numbered steps; the section "What happens without a top view" (R5); shape options (R6); limits; privacy and runtime (R2, R1); export and axes; build and run commands; the repository layout; third-party software and licenses (R15); how Kiro was used, linking to the Devpost notes and the DevLog; the license.
2. THE README SHALL say what silhouettes cannot recover (hidden concavities, eye sockets, nostrils, mouths, the inside of a cup) in plain words, and SHALL say that a rounded shape is an assumption and not a recovered fact.
3. THE README SHALL give the OBJ axes, units and Blender import settings exactly as `.kiro/steering/reconstruction.md` and the Spec 1 task 14 record state them, and SHALL NOT state any that is not in those files.
4. WHEN the README names an npm script (`npm run X`), THE SYSTEM SHALL require that `X` exists in `package.json`. WHEN it names a repository path, THE SYSTEM SHALL require that the path exists. WHEN it links to a file or an image, THE SYSTEM SHALL require that the target exists. The hosted URL SHALL equal the one in `docs/submission/links.json`.
5. THE README SHALL describe only features whose record is `shipped` or `partial` (R3).
6. THE README pictures SHALL be made from the real production build by a repeatable Playwright run, SHALL be of the same state the text describes, and SHALL NOT be generated art (`design.md`).
   _Property-test ideas:_ over generated READMEs with random links, images, npm script names and paths (existing and missing), the link checker reports exactly the broken ones, with line numbers; fenced code blocks are skipped; a README with the sections in a different order fails the order check and names the first misplaced heading.

### R5. README section: what happens without a top view (was Spec 1 R14, parts 1 and 3)

**User story:** As a judge or an artist, I want to see why the top view matters, so that I understand the two-view warning.

1. THE README SHALL contain a section "What happens without a top view" that shows the slice picture of the ear strips (`checkpoint-c/slice.svg`), the six-shape chart (`checkpoint-c/shapes-chart.svg`), both as SVG files at their own size (the Checkpoint C PNGs were drawn from a 67% browser zoom and are not used in the README, R17.3), and a table of the six shapes with the extra volume for front and side alone and for front, side and top, and a short plain explanation of why a narrow part in the front view takes the whole object's depth from the side view.
2. THE SYSTEM SHALL write every number in that section from the Checkpoint C files by one function (`tools/submission/numbers-source.mjs`), as generated blocks and number markers, and SHALL fail the docs check when the text differs from what the function produces. A percentage in the section that is not inside a marker or generated block SHALL fail the check.
3. THE SYSTEM SHALL show the extra volume (volume not in the true shape) and, where present, the missing volume, using the same rule as the Checkpoint C README: "+X%" when extra is above zero, "-Y%" when missing is above zero, "exact" when both are zero.
4. THE SYSTEM SHALL use the 1024 px images and the 64 grid for the six-shape numbers, as the Checkpoint C README does, and SHALL state the image size, the grid and the number of shapes beside the table. The slice numbers (grid, row, number of pieces) come from `slice.json`.
5. THE section SHALL state the measurement limits in the Checkpoint C README: one set of six shapes made of primitives, real artwork will differ, strict-hull "missing" values are measurement error, the 128-grid chair numbers are not used.
6. WHERE the Checkpoint C README's own six-shape table disagrees with the table generated from `shapes-results.json`, THE SYSTEM SHALL report it as a failure of the Checkpoint C narrative (a finding for Ramsi), and SHALL NOT edit that folder.
7. THE SYSTEM SHALL render 100% zoom PNGs of the two SVGs into `docs/images/` with `readme-shots.spec.ts`, for the blog and the video, and SHALL NOT edit the Checkpoint C folder for that.
   _Property-test ideas:_ over generated result files (random shapes, values from 0 to 99.9 with one decimal, extra and missing zero or not), the table renderer output parses back to the input values (round trip, after rounding); the "exact" rule fires if and only if both values are zero; rendering twice gives identical bytes; replacing any one digit in a generated block makes the check fail on exactly that block.

### R6. README section: when the Rounded shapes switch helps and when it hurts (was Spec 1 R14.2)

**User story:** As an artist, I want to know when to turn rounding on, so that I do not cut away a boxy object by mistake.

1. THE README SHALL explain, with the measured numbers (generated, R5.2), that the Rounded shapes switch helps organic and round shapes (head, torso, bottle), is neutral to slightly worse on the mug, and cuts away about a fifth of a crate and a chair, and that it is off by default for that reason.
2. THE README SHALL label a rounded result as "Assumed round section", the same string the app shows (`ASSUMED_ROUND_LABEL`), and SHALL keep it separate from the strict hull.
3. WHERE Spec 4's smoothing has shipped, THE README SHALL describe it as a surface filter that does not change which voxels are filled, with the "largest move" figure from the app's own constants. WHERE it has not, THE README SHALL not mention it.
4. THE README SHALL NOT mention revolve or hollow as features. They may appear only as "ideas for later" and only if listed in `docs/ideas.md`.
   _Property-test ideas:_ the label string in the README equals the exported constant (read by the checker from `src/`); over generated feature records, smoothing text appears in the README if and only if the smoothing feature is not `not-shipped`.

### R7. Never name or compare other products

**User story:** As Ramsi, I want the README, demo and blog to talk about Solid Sketch only, so that nothing reads as a comparison or an endorsement.

1. THE SYSTEM SHALL NOT name or compare other products in the README, the demo plan, the captions, the blog draft, the host page text or the Devpost text. Platforms and formats from the allowlist in Assumption 2 are the only product names allowed.
2. THE SYSTEM SHALL check each of those files for capitalised names outside the allowlist (ignoring code spans, link targets and sentence starts) and for phrases that imply a comparison ("other tools", "other apps", "other products", "similar tools", "existing tools", "competitor", "most tools"), and SHALL fail with the file, line and word.
3. THE allowlist SHALL live in one file, `tools/submission/allowed-names.txt`, and a new name SHALL be added only with Ramsi's approval, recorded in the task notes.
4. THE check SHALL be a screen, not a proof. The task review reads the text for comparisons the screen cannot see.
   _Property-test ideas:_ over generated paragraphs built from a vocabulary of allowed names, ordinary words and, in some cases, one injected unknown capitalised name or banned phrase, the check fails exactly the injected cases and reports the right word; a name inside a code span or link target is ignored; moving the injected name to the start of a sentence still fails when it is not an ordinary word from the dictionary of sentence-start words in the test.

### R8. Static build ready for the host

**User story:** As a judge, I want the hosted page to load every file, so that the first click works.

1. WHEN `npm run build` finishes, THE SYSTEM SHALL check that `dist/index.html` exists, every `src`, `href` and `import` in the shipped HTML, CSS and JS resolves to a file in `dist/` by a **relative** path (no leading `/`, no `file:` or `http` URL), and every file in `dist/` is referenced, is an example data chunk, or is on the fixed exempt list (`examples/samples/*.png`). A reference is resolved both against the referencing file's folder and against the `dist/` root (the preload helper lists paths from the root), and is missing only if neither exists. `compare.html` and its chunk `assets/compare-*.js` are handled by the explicit exclude list in R8.5.
2. THE SYSTEM SHALL check that the worker script and the six example data chunks are emitted as separate files, that the worker is emitted as a file matching `assets/reconstruct.worker-*.js` (the pattern is confirmed against the real build once Spec 3 task 2 has landed), that it is used as a module worker (`new Worker(new URL(...,import.meta.url),{type:"module"})` appears in the first-load JS, and the harness negative run in R9.3 shows that a non-JS content type breaks it), and that none of the example data is in the first-load bundle (as Spec 1 task 12 requires).
3. THE SYSTEM SHALL write a zip of `dist/` (minus the exclude list in R8.5) with the system archiver (`tar -a -c -f`; no hand-written zip writer), with `index.html` at the root, forward-slash paths, no wrapping folder and no `..` or absolute entries, SHALL verify the entry names from the archive listing (`tar -tf`) and compare the listing with `dist/` minus the exclude list, and SHALL report its size, file count and the size of the largest file. THE SYSTEM SHALL compare those with the host's current upload limits, read from the host's own documentation at the time of the task and recorded with the date.
4. THE SYSTEM SHALL report the first-load transfer size (the files the page needs before the first click) and the size of each example chunk, so that the page does not look broken on a slow connection.
5. WHERE `dist/` also contains `compare.html` (Spec 1's comparison page) and its chunk, THE SYSTEM SHALL exclude both through one explicit list (`--exclude compare.html,assets/compare-*.js`) used by `checkDist`, the zip and the zip comparison, and SHALL state the decision in the report. Open question 4 may instead remove the page from the production build.
6. THE build SHALL be reproducible enough to check: building twice from the same commit gives the same file list and the same file sizes.
   _Property-test ideas:_ over generated file trees and generated references (relative, absolute, parent-escaping, external, missing), the reference checker reports exactly the bad references; the zip step is not property tested (it is the system archiver); the entry-name rule (relative, `/` only, no `..`, `index.html` at the root) is a function tested over generated name lists, and a planted backslash name is rejected; `checkDist` with an exclude list over generated trees ignores exactly the excluded files.

### R9. Host checks: worker, assets, downloads and the iframe

**User story:** As a judge, I want the app to work where it is hosted, including inside the host's embedded frame, so that nothing breaks only on the real site.

1. THE SYSTEM SHALL provide a local rehearsal harness that serves the unzipped static build from a nested path (`/html/12345/`) on one origin and embeds it in a page on a different origin (two different ports on `127.0.0.1`), in three iframe variants: no `sandbox` attribute, `sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-popups"`, and `sandbox="allow-scripts"` alone. It SHALL serve correct `Content-Type` headers from a table. The variants are the starting set until the host probe (R9.9) has measured the real frame attributes; after that, the measured attributes are the required variant. The server sends `Access-Control-Allow-Origin: *` for the opaque-origin variant (module scripts marked `crossorigin` need it) and the report says so.
2. WHEN the harness runs a judge run in each variant, THE SYSTEM SHALL assert: the page loads with no failed request and no console error; the module worker starts (a build finishes with progress shown); the example data chunk loads; the OBJ download starts from inside the frame, and the downloaded file is a valid OBJ whose vertex and face counts equal the summary on screen (Spec 3 R8); and no request leaves the harness origins. A variant that fails is reported with the failing step, and is not hidden.
3. THE SYSTEM SHALL run a mutation check: serving the worker script with `Content-Type: text/plain`, or serving the page from `file://`, SHALL make the harness fail, to show the check can see the problems it claims to find.
4. WHEN the zip is uploaded to the host as a draft or password-protected page, THE SYSTEM SHALL run the same judge run against the real URL, logged out, in a fresh browser profile, and SHALL record: the URL, the date, the browser version, whether the host showed a launch button, the frame's `sandbox` and `allow` attributes as read from the page, the embed size, and the result of every assertion in 2.
5. THE SYSTEM SHALL measure the smallest embed size at which the app has no clipped controls and no horizontal scroll (checked at 1280 × 800, 1024 × 768 and the host's default size), and the host page SHALL be configured with a size or fullscreen launch accordingly.
6. IF a host check fails, THEN THE SYSTEM SHALL record the cause, and SHALL fix it in the smallest place: `vite.config.ts` for paths and worker format, the host page settings for sizes and launch, or a new task in the owning spec for app behaviour (for example a download fallback). A fix that changes `src/` is not made in this spec.
7. THE SYSTEM SHALL NOT claim support for a browser or host setting it did not test. The README and host page SHALL name the tested browser and version and say that others are untested.
8. THE host check SHALL run again on the final submitted build. A host check on an earlier build does not count (compare the recorded build hash).
9. THE SYSTEM SHALL run a host probe first (about 28 or 29 November, before other host work): a three-file page with a module worker, a blob `<a download>` and a lazy `import()` chunk, uploaded as a draft. It records the frame's `sandbox` and `allow` values, the download result, the launch behaviour, the embed size and the host's file and size limits, with the date, in `docs/submission/host-check.md`. The harness variant that must pass is built from these measurements, not from guesses.
10. IF automation of the real host is refused or blocked (a challenge page, a login that cannot be passed, no launch button or frame found), THEN THE SYSTEM SHALL fall back to a manual procedure: a checklist in `host-check.md` that Ramsi walks (open logged out in a fresh profile, launch, click an example, wait for the mesh, Export OBJ, open the file), a screen recording or dated screenshots saved in the task folder, and the network panel exported as a HAR file. The record says `automation: failed, manual: done`, and the privacy claim is limited to what the HAR shows.
    _Property-test ideas:_ over generated nested path prefixes (depth 0 to 4, random safe segments) and the built tree, every URL the page requests resolves under the prefix (the harness serves a 404 outside it, and the run records zero 404s); the Content-Type table maps every extension in `dist/` to a type, and a generated unknown extension is refused by the harness; the request-log analyser from R2 accepts the harness log. Mutation checks in 3 are the negative cases.

### R10. Judge testing instructions

**User story:** As a judge testing alone with no account, I want three or four steps that work, so that I see the result in under a minute.

1. THE SYSTEM SHALL provide judge instructions (in the host page text, the Devpost notes and the README) of at most six numbered steps: open the URL, click an example, press Build if the page does not auto-build, orbit, download the OBJ, and (optional) save the three sample PNGs from the links given and import them into Front, Side and Top. They SHALL name the buttons as the app labels them, and SHALL NOT name a control the app does not have.
2. THE SYSTEM SHALL verify every quoted app label (backticked text inside the steps that names a button or control of the app; file names and paths are not labels) against the strings in the built app, and SHALL fail if a label is not found in the built JS.
3. THE SYSTEM SHALL run the instructions as a Playwright "judge run" on a cold browser profile and record the time from page load to a finished download. The judge run to the first visible mesh SHALL take under 60 seconds on the author's machine on the production build served locally; the measured time is reported, not promised to judges.
4. WHERE the instructions mention sample drawings, THE SYSTEM SHALL ship them as static files in `public/examples/samples/` (a front, a side and a top PNG of one example, drawn from the fixture masks by a Playwright canvas script with a transparent background, and checked in as binary files). The instructions SHALL link them (relative paths in the README; raw repository URLs at the submission commit on the host page once the repository is public), SHALL say that the judge saves each file first because a file picker cannot take a URL, and a test SHALL check each file's SHA-256 against `docs/submission/samples.sha256` and decode it in the browser to check that its mask equals the fixture mask for that view. No app control is added for the samples (R17.1).
5. THE instructions SHALL say how to tell a good result from a failed one (the label "Views used: front, side, top", the facts line), and SHALL say that the empty-result message is expected for incompatible drawings.
   _Property-test ideas:_ over generated instruction texts with quoted labels (present and absent in a generated bundle), the check reports exactly the absent ones; over the fixture masks, the canvas script followed by a browser decode gives back the same mask, and the checked-in hashes equal the files.

### R11. Devpost notes

**User story:** As Ramsi, I want the Devpost notes ready and checked, so that I can fill in the form on the last day without searching.

1. THE SYSTEM SHALL keep `docs/devpost/README.md` with: the checklist from the rules page (each item is either done with a link or path as proof, or open with an owner); the draft text for each Devpost field (project description, how it was built with Kiro, what it does for judges, testing instructions, reused work and licenses); the Kiro evidence index; and the credits table.
2. THE Kiro evidence index SHALL list the Kiro feature areas from the handoff (specs, steering, hooks, MCP servers, property tests, powers, agents and workflows) and, for each, either a row with what it did and an existing repo path as evidence, or the word "unused" (`devlog.md`: only describe features actually used).
3. THE credits table SHALL have one row per phase and a number only where Ramsi supplied it with the date. Any other row says "not recorded". THE SYSTEM SHALL NOT estimate a number.
4. THE draft text SHALL NOT name other products (R7), SHALL follow the feature record (R3), and SHALL use only verified claims (R2).
5. WHEN the rules page is re-read (on 3 December), THE SYSTEM SHALL record the date and any difference from the checklist.
6. THE SYSTEM SHALL check that every evidence path exists, that every "used" row has at least one DevLog entry that mentions it, and that the checklist's "done" rows have a proof link or path.
   _Property-test ideas:_ over generated indexes and generated repos (paths present or missing), the checker flags exactly the rows with missing evidence; a row marked "unused" with an evidence path, or marked used with none, is flagged; a credits row with a number and no date is flagged; a number appearing in a row marked "not recorded" is flagged.

### R12. DevLog completeness

**User story:** As a judge reading the DevLog, I want every claim about Kiro to point at proof and the failures to be there too, so that I can trust it.

1. THE DevLog SHALL follow `.kiro/steering/devlog.md`: `DEVLOG.md` at the repo root; newest entry first; each entry headed `## YYYY-MM-DD: title`; dates never increase from the top to the bottom.
2. THE SYSTEM SHALL check that every entry that mentions a Kiro feature (whole words, case-insensitive: `specs?`, `steering`, `hooks?`, `MCP`, `reviewers?`, `workflows?`, `property tests?`, `powers?`, so "inspect" or "powerful" do not match) also contains at least one evidence token: a backticked repo path, command, test name or number with a unit.
3. THE SYSTEM SHALL check that every backticked repo path in the DevLog exists, except on a line that says the file was replaced, removed or renamed, and except paths under `scratch/` or `.agents/` (git-ignored, so absent from a clone). The known case on line 54 (`tools/blender/make-head-fixture.py`, replaced by `make-shape-fixtures.py`) is fixed in place with the word "(replaced)" in Task 16.
4. THE SYSTEM SHALL list entries that record no failure, correction or limitation, for Ramsi to review. This is a report, not a failure (not every task fails).
5. THE SYSTEM SHALL check that every line that mentions credits contains a number, and that no number is given for a phase without a source named on the same line (`devlog.md`).
6. THE SYSTEM SHALL check that Ramsi is referred to as she or her, and that no capitalised name outside the allowlist appears (R7.2 applies, as a report listing for review).
7. THE SYSTEM SHALL check (Should) that every Kiro feature marked "used" in the Devpost index appears in the DevLog and that every feature the DevLog says it used appears in the index.
8. THE final DevLog pass SHALL add a dated entry for the submission work (what was checked, what failed, what was corrected) and corrections for any earlier claim found wrong. Earlier entries are corrected in place only for a broken path, a typo or the name of another AI tool or assistant (`devlog.md` forbids it), and otherwise by a new entry. The known case in `DEVLOG.md` is line 166 (a mention of an AI-service package name). The same mention in `docs/kiro-workflows/reconstruction-core/task-1/review.md` is outside this spec's write scope (Open question 18).
   _Property-test ideas:_ over generated DevLogs (random dates, entry bodies with and without evidence tokens, paths present and missing, removal words, credit lines), the checker fails exactly the ones that break a rule and the report names the line; reordering two entries with different dates is caught, reordering two with the same date is not; "her" and "she" pass and "his" next to "Ramsi" in the same sentence fails.

### R13. Demo video plan

**User story:** As Ramsi, I want a shot list I can record in one or two takes, so that the video is under three minutes and shows the real app.

1. THE SYSTEM SHALL provide `docs/demo/plan.md` with a table of shots (start, end, feature id, on screen, caption or voice-over text, and what proves it) that together run **under 3:00** (the rule) and, as planned, end by **2:50** (a 10-second margin), with no gap and no overlap.
2. THE plan SHALL show the working app on the real host URL in the address bar, one click on an example, a build with progress, orbit and wireframe, the two-view warning next to the three-view result, the Rounded shapes switch on a round shape and on a box, the OBJ download opened in Blender, and a short Kiro segment (specs, hooks, property tests, the Blender and Playwright MCP servers). Shots for features whose record is not `shipped` SHALL NOT be in the plan (R3).
3. THE plan SHALL use only the app's own screen, text on screen and title cards made of squares, lines and text. It SHALL NOT use music, stock footage, generated images or any media Ramsi does not own, and SHALL NOT show other products except Blender (the export target) and Kiro.
4. THE plan SHALL include a preparation list (browser zoom 100%, window size, sample drawings ready, no private information on screen such as folder paths, user names or notifications, cursor easy to see, audio level) and a verification list after upload (public visibility seen from a logged-out browser, duration under 3:00 read from the video page, captions on, link added to Devpost).
5. THE SYSTEM SHALL check the plan mechanically: times parse and are consecutive, the end time is within the limit, every feature id is `shipped`, the caption text of each shot is at most 2.5 words per second of the shot, and every quoted button label is present in the built app (R10.2).
6. WHERE Ramsi makes captions (Should), the plan's caption column is the source text. This spec does not write a caption file generator (cut for effort); a caption file, if made, is made in her editing tool from that column. R13.2 (what the video shows) has no script and is checked by hand against the plan after the dry run.
   _Property-test ideas:_ over generated plans (random durations, gaps, overlaps, unknown ids, long captions), the checker fails exactly when a rule breaks and names the first bad row.

### R14. Blog draft

**User story:** As Ramsi, I want the blog post "Why your third drawing matters" to be accurate and ready to edit, so that I can publish it with the hackathon name on it.

1. THE blog draft `docs/blog/drafts/third-drawing.md` SHALL keep Ramsi's voice and structure. This spec changes only: numbers and tables (generated, R5.2, whole-number format), links and pictures, claims that the checks prove wrong, and the "How Kiro helped" evidence list.
2. THE draft SHALL mention Kiroween 2026, and SHALL NOT name or compare other products (R7).
3. THE SYSTEM SHALL verify every claim in the "How Kiro helped" candidates against the repo (for example that the Playwright MCP took the screenshots, that a reviewer agent blocked work twice in tasks 6 and 11) and SHALL mark each as confirmed with a path, or remove it and say so in the task notes.
4. THE SYSTEM SHALL write a publish copy (`docs/blog/drafts/third-drawing.publish.md`, generated, not edited by hand) in which relative image and link paths are replaced by absolute URLs of the public repository, so that the post renders when pasted into a blog platform. The generator drops the drafting lines (lines that start with `*Draft for` or `*Ramsi to write`) and lists each dropped line in its output, so that no drafting note is published.
5. THE SYSTEM SHALL NOT publish the post. The URL, once published, goes in `docs/submission/links.json` and the Devpost form (Ramsi).
6. THE draft SHALL state that the numbers come from one set of six shapes and that real artwork will differ.
7. THE generated table SHALL keep Ramsi's row labels ("Torso with arms", "Mug with a handle" and the merged "Crate, chair" row) through a label map in the generator, and a test SHALL show that the map reproduces her current cells.
8. THE blog checks (unmarked percentages, names, links) SHALL run in report-only mode in the final gate, so that her edits to the blog cannot fail the submission gate. The blog is Should, and it does not gate the Must submission.
   _Property-test ideas:_ over generated Markdown with relative and absolute links, the publish transform rewrites exactly the relative ones, leaves absolute ones and code spans untouched, and rewriting twice equals rewriting once; every rewritten URL, with the base removed, names an existing file.

### R15. The repository is ready to be public

**User story:** As a judge, I want a repository I can read and build, so that I can check the claims myself.

1. THE SYSTEM SHALL check that the repository has an MIT `LICENSE`, that `.kiro/` is tracked and not ignored (`npm run check:kiro`), that `README.md` is at the root, and that no file is ignored that the build needs.
2. THE SYSTEM SHALL generate the third-party section of the README from `package.json` and the installed packages' own `license` fields for the packages in `dependencies` (and their direct runtime dependencies), and SHALL fail if the README's list differs from what is generated or any license field is missing.
3. THE README SHALL disclose reused work: anything adapted from Ramsi's earlier entry (for example tool scripts or hook shapes) and anything from other sources, with its license, from a list Ramsi confirms.
4. WHEN `git status --porcelain` is empty (so that nothing uncommitted is missing from the clone) and a clean clone of the repository at the submission commit is made in a scratch folder, THE SYSTEM SHALL install, type check, build, run the full test suite and run the README's "build and run" commands (which include `npx playwright install chromium` for the end-to-end runs), and every one SHALL succeed with the README's instructions only.
5. THE SYSTEM SHALL scan the tracked files for secrets and private data (tokens, `.env` files, absolute paths under the user's home folder, `OneDrive`) and report them. Findings are removed or justified before the repository is made public.
6. THE repository SHALL NOT contain, in any tracked file, the name of any other AI tool or assistant (`devlog.md`, handoff). The check is the allowlist screen of R7 over the files the screen covers, plus a read of the DevLog, of `git log --format=%B` and of every tracked Markdown file by Ramsi at Checkpoint H (Task 17), because the screen cannot see names in code spans or at the start of a sentence.
   _Property-test ideas:_ over generated dependency trees and license fields, the generated section lists exactly the runtime packages with their licenses and flags any missing license; the secret scan flags generated files with a planted token pattern or home-folder path and passes files without; generated `.gitignore` content that matches `.kiro/` is flagged.

### R16. Submission verification and schedule

**User story:** As Ramsi, I want a last check that works as a stranger would see it, and a plan that works backwards from the deadline, so that nothing is found wrong at 1:59 PM.

1. THE SYSTEM SHALL keep `docs/submission/links.json` with the app URL, repository URL, video URL, blog URL and social post URL (each `https`, or `null` until it exists) and a check script that fetches each non-null URL anonymously (no cookies) and expects a 200 response. The script proves only that a URL is reachable. For a YouTube URL it also calls the oEmbed endpoint, which rejects a private video but cannot tell public from unlisted, so the logged-out public check and the duration check from R13.4 stay manual and are recorded by hand.
2. THE SYSTEM SHALL provide a final checklist run against the submitted commit: all docs checks pass, the host check on the final build passes (R9.8), claims are current (R2.4), the video is public and under three minutes, the repository is public, the Devpost form fields match the notes, and the form is submitted before the internal target.
3. THE SYSTEM SHALL keep the deadline-ordered schedule in `tasks.md`, with a code freeze, an internal submission target, and a cut order that drops work in a stated sequence if time runs short. The checks and the README SHALL be usable after each task, so that a partial schedule still leaves a valid submission.
4. WHEN a spec's work lands after the code freeze, THE SYSTEM SHALL treat it as not shipped for the submission, unless Ramsi chooses to move the freeze.
   _Property-test ideas:_ over generated link records (valid, `http`, empty, `null`, trailing spaces) the validator accepts exactly `https` URLs and `null`; over generated schedules (task days, dates, dependencies) the schedule checker (a small script used in the task) flags any task whose dependency finishes later than its start and any task that ends after the freeze.

### R17. Interface rules for anything a user sees

**User story:** As a judge, I want the hosted page and the material to follow the same interface rules as the app, so that nothing looks unfinished.

1. THE SYSTEM SHALL NOT add app interface in this spec. WHEN a host check shows a problem that needs an interface change (for example a download that the frame blocks), THE SYSTEM SHALL record it and raise a task in the owning spec; any such change meets `.kiro/steering/design.md` (text at least 17 px, icons at least 34 px, tooltips "Name: short plain action.", every state visible, keyboard operable, downloads match the visible result).
2. THE host checks SHALL confirm that, inside the frame, the loading, progress, stale, empty and invalid-file states are still visible, and that the whole path is operable by keyboard (one run of Tab and Enter from the first element to the download).
3. THE pictures in the README and the video SHALL show the app at its real size and zoom (100%), not a shrunken browser.
   _Property-test ideas:_ the keyboard run in the host check asserts that every interactive element reached by Tab has a non-empty accessible name and a visible focus outline, over each state the run passes through; the layout check at the three sizes asserts no element's right edge is beyond the viewport width.

## Out of scope

- New app features, new shapes, revolve, hollow, GLB, smoothing changes (Specs 2 to 4).
- Rerunning or extending the Blender experiments, and editing `docs/kiro-workflows/reconstruction-core/` (Spec 1's records).
- Comparing Solid Sketch with other products, in any form.
- Browser support claims beyond what was tested. Mobile browsers.
- Analytics, comments, accounts, payments or any server for the host page.
- Recording, editing or uploading the video, publishing the blog, writing the social post and filling in the Devpost form. Ramsi does these; this spec prepares and checks them.
- The crew bonus and any other Kiroween category.
- Translations beyond English.

## Open questions

Each needs Ramsi's decision. None is decided here. The draft assumption is in brackets.

1. **Hosting target.** itch.io only, or itch.io plus GitHub Pages as a backup? [itch.io, as the Devpost checklist says; GitHub Pages only if it costs under 0.1 day.]
2. **Host page.** Which itch.io account and page name (the product name is provisional), and should the page be a password-protected draft until the final check? [A draft until 3 December, public before submitting.]
3. **Embed or launch.** If no embed size fits the app without clipping, accept a "click to launch in fullscreen" page? [Yes, if the measurement in R9.5 says so.]
4. **Compare page in the host zip.** Ship `compare.html` or leave it out of the zip? [Leave it out of the zip through the explicit exclude list in R8.5, because it runs builds on the main thread and Spec 3 does not cover it. Alternative: remove `compare.html` from the production build in `vite.config.ts`.]
5. **Sample drawings.** Ship the three sample PNGs in `public/examples/samples/` so a judge can try import without their own art (R10.4)? [Yes.]
6. **Video.** Target length (hard limit: under 3:00; plan ends by 2:50), who records and narrates (voice-over or captions only), the language, the editing tool, and the recording resolution.
7. **Blog.** Which platform, who writes the "How Kiro helped" section, whether it must be published before the deadline (the Devpost field is optional), and whether Ramsi wants the publish copy.
8. **Social post.** Optional; Ramsi writes it and starts with `#KiroweenHackathon26`. Include it in the schedule?
9. **Repository.** The public URL (owner and repository name), and when it switches from private to public. [After the DevLog pass on 3 December.]
10. **Reused work.** Which files were adapted from WordArt Revival (the handoff mentions `tools/check-kiro-not-ignored.mjs` and the hook shapes) or from elsewhere, for the disclosure in R15.3?
11. **Credits.** Where can Ramsi read credit use per phase, and does she want the numbers published? Without numbers the table stays "not recorded".
12. **Download blocked in a frame.** If the real host's frame blocks downloads, accept a note on the host page ("open in a new tab to download"), or add an app task in Spec 3? [Note first; app task only if the note is not enough.]
13. **DevLog corrections.** R12.8 allows in-place edits for broken paths and typos, and new entries for everything else. Is that acceptable?
14. **Freeze and target.** Code freeze 3 December 6 PM PST and internal submission target 4 December 10 AM PST (four hours before the deadline)?
15. **Devpost form.** The field names and character limits are not known until the form is opened. Can Ramsi open the form (without submitting) and share the list?
16. **Final product name.** The name is provisional. If it changes, the README, host page, video and blog all change. Decide before the final task.
17. **Capacity.** Must work in this spec is about 2.45 days (`tasks.md`). Spec 2 Must is about 4.0 days and Spec 3 about 1.9 days (their own `tasks.md`), Spec 4 has its own budget, and all share 28 November to 3 December. The sum is more than the seven calendar days left for one person. Which work runs in parallel, or which Must item moves to Should? [None decided here; the cut order in `tasks.md` applies.]
18. **Name of another AI tool in a Spec 1 record.** `docs/kiro-workflows/reconstruction-core/task-1/review.md` names an AI-service package (a rejected test dependency). `devlog.md` forbids naming other AI tools, and this spec may not edit that folder. May that one word be edited in place by the owner of the folder? [Ask; until then the repository scan lists it.]
