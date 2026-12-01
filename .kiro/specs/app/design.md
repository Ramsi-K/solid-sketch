# Design: App shell, worker build and export (Spec 3)

Requirements: `requirements.md` (R1 to R18). Conventions: `.kiro/steering/reconstruction.md`. Core: `src/reconstruction/`. Slots and alignment: Spec 2 (`.kiro/specs/image-input/`).

## 1. Approach in one paragraph

The build moves off the main thread. A small pure module (`src/workers/job.ts`) takes a build request, runs the Spec 1 core in four stages, posts a progress message before each stage, and returns the mesh buffers. A thin worker entry file calls it. A client on the page (`src/workers/client.ts`) owns at most one worker, tags every request with an increasing job number, and ends a running job by terminating its worker, which is the only way to stop synchronous code. A pure reducer (`src/ui/state/result.ts`) holds the displayed result, the current job and the depth ratio, and accepts a message only if it belongs to the current job. Depth is a z-only scaling of the displayed mesh (`scaleDepth`), so it needs no build. One function, `planExport`, decides what the export buttons may do from the current input revision and the result state, and the same mesh object goes to the viewer and to the file writer, so a download is always the mesh on screen. The core is not changed. No part of the finished app uses AI, a network call or a development tool (R1).

## 1a. Built structure (2026-12-01)

The app was built in a smaller shape than sections 3 to 7 describe. This section is the design of record; sections 3 to 7 are kept as history and marked not planned.

- `src/workers/build.ts`: a pure `build(input: BuildInput): BuildOutput`. It checks the resolution and smoothing, picks the path (blocks, smooth, rounded field), builds the mesh and returns `{ mesh, size, views, warnings, count, path, notes }`. It has no DOM, React or Three.js import.
- `src/workers/reconstruct.worker.ts`: a 9-line entry. `onmessage` posts one `stage` message, calls `build`, posts `{ output }` with both buffers transferred, and posts `{ error }` from the catch.
- `src/ui/Studio.tsx`: the state. `slots`, `resolution`, `twoView`, `rounded`, `surface`, `smoothing`, `depth` (text), `localDepth`, a `revision` counter, the worker ref and `result` (`output`, `revision`, `description`). `stale = result.revision !== revision`. `start()` builds the `BuildInput`, creates a new worker and posts it. `invalidate()` bumps the revision and terminates a running worker, so any input or setting change cancels the build and marks the result out of date. `exportObj()` writes the displayed mesh with `objParts` and downloads it.
- Later tasks of this spec add small pure helpers beside it (`src/ui/resultLabel.ts`, `src/ui/exportName.ts`, `src/ui/presets.ts`) with unit tests, and the browser tests in `e2e/`.

**Not planned (Ramsi, 2026-12-01).** `protocol.ts`, `pipeline.ts`, `job.ts`, `client.ts`, `src/ui/state/result.ts`, `depth.ts`, `exportPlan.ts`, `status.ts`, `facts.ts`, `useBuild.ts`, `BuildBar.tsx`, `ResultStage.tsx`, `DepthControl.tsx`, `ExportBar.tsx`, `saveFile.ts`, `strings.ts`, job numbers and the `?stageDelayMs` parameter. The requirements they served (R2 to R6, R9, R10, R12, R13) are met by the existing code plus the tests added in the later tasks of `tasks.md`.

## 2. Stack (locked on approval)

Vite 8, React 19, TypeScript 7 strict, the existing Three.js `MeshView`, a module Web Worker (`new Worker(new URL(...), { type: 'module' })`), Vitest and fast-check for pure code, Playwright (set up by Spec 2 task 7d) for browser runs. **No new dependencies**; `npm run check:deps` stays green. The OBJ is written by Spec 1's `objParts` into a `Blob` and downloaded through an anchor element with the `download` attribute. The second OBJ reader in the end-to-end runs (R14.7) is `OBJLoader` from `three/examples/jsm/loaders/OBJLoader.js`, which ships inside the installed `three` package.
Alternatives rejected:

- **Cooperative cancel** (the worker checks a flag between steps): the hull and mesher are single synchronous calls and the core would need callbacks. Terminating the worker needs no core change and cancels at once. Cost: the next build starts a fresh worker (module load, a few tens of ms, measured in task 2).
- **A worker library or a message-RPC library:** a dependency for 60 lines of code.
- **Falling back to the main thread when workers are missing:** it would hide a broken deployment and bring back the freeze. A missing worker is shown as an error (R6.4). Module workers work in current Chrome, Edge, Firefox (114+) and Safari (15+).
- **Sending the occupancy back to the page:** the page does not use it. The summary carries the filled count.
- **Rebuilding the mesh on the page for a new depth** (`buildMesh` with a new D): needs the occupancy on the page and a full surface pass. Scaling z of a copy gives the same mesh within float rounding (section 8).
- **Scaling the viewer object on the GPU** for the depth (cheap to draw) while the file is written from different numbers: this breaks "the download is the mesh on screen". Rejected as the committed path; kept as a fallback for dragging only if measurement says so (section 8).

## 3. Module layout
**Not planned (Ramsi, 2026-12-01).** Replaced by the built structure in section 1a. The layout below is history.

```
src/workers/                    (pure TypeScript except the entry and the factory)
  protocol.ts        BuildRequest, WorkerMessage types, STAGES, parseBuildRequest, ErrorCode list   R2, R6
  pipeline.ts        checkViews, intersectViews, surfaceOf, runPipeline (sync composition)          R2.3, R13
  job.ts             runBuildJob(data, post, pause?) : stages, progress, error mapping, done message R2, R3, R6
  client.ts          BuildClient (supersede, cancel, ignore stale messages), createBuildWorker()    R4, R5
  reconstruct.worker.ts   entry: onmessage -> runBuildJob (about 15 lines, DOM-free)
src/reconstruction/
  depth.ts           scaleDepth(mesh, ratio) (new file; Spec 1 files are not edited)               R7
src/export/
  file.ts            exportFileName(exampleId: string | null, grid, older), objSourceNote, buildObjBlob(mesh, meta) -> Blob   R8 (imports `reconstruction/` only; no example list)
src/ui/state/                   (pure TypeScript, no React or DOM)
  result.ts          ResultState, reducer, actions, Displayed, Problem                              R3 to R7, R10
  depth.ts           DEPTH limits, parseDepthField, ratioFromSlider, sliderFromRatio                R7
  exportPlan.ts      planExport(revision, result) -> { export, older }                              R8, R9
  status.ts          statusModel(revision, result) -> text, icon, live, stale                       R3, R9, R10, R12
  facts.ts           factsModel(summary) -> views used, warnings, notes, shape label (from summary only)   R15
src/ui/
  useBuild.ts        hook: client + reducer + job context; build(state: SlotsState), cancel(), setDepth(), exportFile()
  BuildBar.tsx       Build and Cancel buttons, progress squares, elapsed time, status line, live region
  ResultStage.tsx    viewer or empty-result state or placeholder; data attributes
  DepthControl.tsx   slider, number field, Reset depth, explanation
  ExportBar.tsx      Export OBJ, Export older result, file messages
  saveFile.ts        (DOM) saveBlob(blob, name): anchor click, revoke later
  strings.ts         every tooltip and status string in one table (tested by pattern)
  App.tsx            modified: the build comes from useBuild; the main-thread useMemo build is removed
  runViews.ts        (Spec 2) modified: delegates to workers/pipeline.ts, same output
vite.config.ts       modified: worker: { format: 'es' }
```

**Import rules.** `reconstruction/` imports nothing from the other folders. `export/` and `workers/` import `reconstruction/` and (workers) `export/` only; `workers/` never imports `ui/`, React, Three.js or any DOM type. `ui/` imports all. `ui/state/` files are pure TypeScript with no React or DOM. The worker entry is the only file that touches `self`. A source-text test (as in Spec 2) bans React, DOM globals, `ui/` imports and network names in `src/workers` and `src/export/file.ts`, and bans `reconstructHull`, `reconstructSection` and `buildMesh` imports in `src/ui` except `examples.ts`, `runViews.ts` and the Compare page, which proves that the main app page has no main-thread build.
**Why `scaleDepth` sits in `src/reconstruction/`.** It is pure mesh arithmetic and shares the `Mesh` type; the preview and the worker both could use it. Spec 1's existing files are not edited; this is a new file.

## 4. Worker protocol (R2, R6)
**Not planned (Ramsi, 2026-12-01).** The built worker posts `{ stage }`, `{ output }` or `{ error }`; there is no job number and no `parseBuildRequest`. Request validation and the named error "The build request was not valid." are added to `build.ts` and the worker entry by task 2 of the finish plan. The text below is history.

Request (page to worker), one message per job:

```
interface BuildRequest {
  type: 'build'
  jobId: number                       // integer >= 1, increases with every job
  views: { front: RawMask; side: { camera: 'left' | 'right'; mask: RawMask }; top?: RawMask }
  twoViewMode: boolean
  frames?: Partial<Record<'front' | 'side' | 'top', Frame>>     // Spec 2 supplies canonical frames
  grid: number                        // resolution n; the page builds n x n x n
  rounded: boolean
  exponent?: number                   // used when rounded
  stageDelayMs?: number               // test and demo aid, 0..5000, see section 12
}
```

`RawMask` and `Frame` are the Spec 1 types. There is no `limits`, `height` or `depth` field: the worker uses `LIMITS` and `H = 1`, and depth is applied on the page. Spec 2 passes the canonical side mask with `camera: 'left'` (its design section 7), so the core does not mirror a second time. The masks are copied by structured clone. At most 3 masks of 2048 × 2048 bytes are about 12 MB per job, and each job is one copy. Masks are not transferred because the page keeps using them.
Responses (worker to page):

```
{ type: 'progress', jobId, stage: 1|2|3|4, stages: 4, name }
{ type: 'done',     jobId, summary: BuildSummary, positions: Float32Array, indices: Uint32Array }   // buffers transferred
{ type: 'error',    jobId, code: ErrorCode, message, field?, limit?, requested? }
```

`BuildSummary = { dims, size: {W,H,D}, viewsUsed, constraint, warnings, notes, status, count, vertexCount, triangleCount, rounded, exponent? }`. The occupancy stays in the worker and is dropped when the job ends. `ErrorCode` is a closed list, `ERROR_CODES`, in `protocol.ts`: `'invalid-request' | 'voxel-cap' | 'triangle-cap' | 'out-of-memory' | 'internal' | 'worker-unavailable' | 'worker-crashed'` plus the enumerated core codes (`ReconstructionError.code` is a plain `string` in the core, so task 1 greps `src/reconstruction/` for every `new ReconstructionError(` code and lists them, for example `missing-view`, `invalid-mask`, `invalid-integer`, `invalid-number`, `invalid-exponent`). `runBuildJob` maps a core code that is not in the list to `internal` and logs it, so the codes the page sees are always from the list. A test fails when a code thrown in `src/reconstruction/` is missing from `ERROR_CODES`. `worker-unavailable` and `worker-crashed` are made by the client only (section 6).
**Empty meshes.** When `triangleCount` is 0 the worker sends fresh zero-length arrays, never the core's shared `EMPTY_MESH` buffers (transferring them would detach the constant in the worker). The page rebuilds `Mesh = { positions, indices, vertexCount, triangleCount }` and checks `positions.length === 3 * vertexCount` and `indices.length === 3 * triangleCount`; a mismatch is an `internal` failure.
**Request parsing (`parseBuildRequest(data: unknown)`).** Structural checks only, throwing `RequestError` with the field name: `data` is a non-null object; `type === 'build'`; `jobId` is a safe integer at least 1; `views` is an object with `front` and `side` (and `top` when present) objects; `twoViewMode` and `rounded` are booleans; `grid` is a positive integer; `exponent`, when given, is a finite number; `frames`, when given, is an object whose values are objects with numeric `x, y, w, h`; `stageDelayMs`, when given, is an integer from 0 to 5000. Unknown extra fields are ignored and never copied forward (so a `limits` field is inert). All domain checks (mask shape and length, empty masks, frame validity, view set, grid and triangle caps, exponent at least 1) are the core's job and are not duplicated. A request that fails parsing gets an `invalid-request` error: with its `jobId` when that is a readable positive safe integer, otherwise with `jobId: 0`. The client treats a message with `jobId` 0 and code `invalid-request` as addressed to the active job, so the page never waits forever in Building. A watchdog timer for a worker that dies silently is out of scope; Cancel is the exit.

## 5. The four stages and the job runner (R2, R3, R13)
**Not planned (Ramsi, 2026-12-01).** The built worker runs `build()` as one call with one stage message ("Building volume and surface"). There are no four stages and no step count. The text below is history.

`pipeline.ts` splits what Spec 2's `runViews` does into functions the worker can call one at a time. The sync composition `runPipeline` is what `runViews` calls, so the main-thread path (the Compare page and Spec 2's tests) and the worker path run the same code.

| Stage | Name shown             | Calls                                                                                                                                |
| ----- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | Checking the drawings  | `validateViews(views, { twoViewMode })`                                                                                              |
| 2     | Intersecting the views | `reconstructHull` or, when rounded, `reconstructSection` with `{ dims, frames, exponent }` (voxel cap checked first inside the core) |
| 3     | Building the surface   | `buildMesh(result.occupancy, result.dims, result.size)` (triangle cap checked before any mesh buffer)                                |
| 4     | Packing the result     | build the summary and the transfer list                                                                                              |

`runBuildJob(data, post, pause?)` is `async`: parse, then for each stage `post(progress)`, `await pause?.(stage)`, run the stage. `pause` is `undefined` in production unless the request has a `stageDelayMs`, and then it waits that long with `setTimeout`. Any exception is mapped once (section 13) and posted as `error`, and the function returns. The worker entry calls it and passes `postMessage` with the buffers in the transfer list. Whether a progress message posted before a synchronous stage reaches the page while that stage runs is engine behavior and is not assumed: task 2 records the measured delivery time of progress 2 while the worker is inside stage 2 on a heavy set (the near-cap checkerboard). If it arrives only after the stage, the progress display is not live during a stage; R3.2 is then reworded and the pause between stages is lengthened with a `setTimeout(0)` yield after each post, which is recorded in the task notes.
Job state is local to one call; no module-level state survives between jobs (R13.1). The result bytes depend only on the request.

## 6. The client: supersede, cancel, ignore (R4, R5)
**Not planned (Ramsi, 2026-12-01).** In the built page, `start()` terminates a running worker before it creates a new one (supersede), Cancel build terminates it and keeps the previous result, and a message is ignored when `worker.current !== w` or the revision moved. R5.4 as built: an input change during a build cancels it (requirements R5.4). The text below is history.

```
class BuildClient {
  constructor(factory: () => WorkerLike, handlers: { onProgress, onDone, onError })
  start(request: BuildRequest): void      // supersedes a running job
  cancel(): void
  dispose(): void
}
```

State: `worker: WorkerLike | null`, `active: number | null` (the running job's number).

- `start(request)`: if `active !== null`, terminate `worker` and set `worker = null` (supersede, R5.1). If `worker === null`, create one with `factory()`; a throw from the factory is reported as an `error` with code `worker-unavailable` for this job. Set `active = request.jobId` and `postMessage(request)`.
- `cancel()`: if `active !== null`, terminate the worker, set `worker = null` and `active = null`.
- Incoming message: an `error` with `jobId` 0 and code `invalid-request` is mapped to `active` (section 4). Otherwise it is ignored unless `message.jobId === active` (this also drops anything from a terminated worker that was already queued, because `active` changed). `progress` is forwarded. `done` and `error` set `active = null` first, then are forwarded; the worker stays alive for the next job.
- Worker `error` event or `messageerror`, or a message of an unknown shape while a job is active: terminate, set `worker = null`, report `error` with code `worker-crashed` for the active job, log the event with `console.error`.
- `dispose()`: terminate; used on unmount.

At most one worker exists at any time, and none exists before the first `start` (R2.5). `createBuildWorker()` returns `new Worker(new URL('./reconstruct.worker.ts', import.meta.url), { type: 'module' })`. The client is plain TypeScript over a `WorkerLike` interface (`postMessage`, `terminate`, `onmessage`, `onerror`, `onmessageerror`), so the tests use a fake worker with a `deliver(message)` method and a `terminated` flag.
`vite.config.ts` gets `worker: { format: 'es' }` so the production build emits a module worker (the Vite default for builds is `iife`). Task 2 checks that `npm run build` emits the worker chunk next to the page assets with a relative path (`base: './'` is already set) and that `vite preview` runs it.

## 7. Result state (R3 to R7, R9, R10)
**Not planned (Ramsi, 2026-12-01).** The built state is the `result` object and the `revision` counter in `Studio.tsx` (section 1a). There is no reducer, no `shown` mesh and no depth ratio. The text below is history.

```
interface Displayed {
  jobId: number
  revision: number               // the input revision the build used (Spec 2)
  label: string                  // for example "Head, strict hull"
  exampleId: string | null       // for the file name; non-null only if the build's inputs are the untouched example (see "Example id" below)
  grid: number
  rounded: boolean
  twoViewMode: boolean
  mesh: Mesh                     // at the default depth D0
  summary: BuildSummary
}
type Phase =
  | { kind: 'idle' }
  | { kind: 'building'; jobId: number; revision: number; stage: number; stages: number; startedAt: number }
interface ResultState {
  latestJobId: number            // highest job number ever submitted
  phase: Phase
  displayed: Displayed | null
  shown: Mesh | null             // displayed.mesh scaled by depthRatio; the same object when the ratio is 1
  depthRatio: number             // 1 = default depth D0
  problem: { jobId: number; revision: number; code: string; message: string } | null
  cancelled: { jobId: number; revision: number } | null
}
```

Actions and rules (the reducer is pure and has no clock; `startedAt` comes in the action):

- `submit({ jobId, revision, startedAt })`: allowed only if `jobId > latestJobId`; otherwise the state is returned unchanged. Sets `latestJobId = jobId`, `phase = building (stage 0)`, clears `problem` and `cancelled`. A running job is superseded (R5.1); the client already terminated its worker.
- `progress({ jobId, stage, stages })`: applied only when `phase` is building for `jobId` and `stage` is greater than the shown stage; otherwise ignored (R3.2).
- `done({ jobId, displayed })`: applied only when `phase` is building for `jobId`. Normal case: sets `displayed`, recomputes `shown` with the current ratio, sets `phase = idle`, clears `problem` and `cancelled`. Defensive case (R5.3): if `displayed.revision < state.displayed.revision`, the result is dropped, `phase` is set to `idle` (so the page never stays in Building), `displayed` and `shown` are untouched, and `console.error` reports the broken invariant. The case is unreachable in practice: `revision` never decreases, only the current job is accepted, and the current job was submitted after every earlier displayed result's job, so its revision is at least theirs. A property test asserts that no generated sequence with a non-decreasing revision ever reaches the defensive branch, and a separate unit test drives it directly and checks the phase becomes `idle`.
- `failed({ jobId, problem })`: applied only when building for `jobId`. Sets `phase = idle`, `problem = { jobId, revision (from the phase), ... }`. `displayed` and `shown` are untouched (R6.5).
- `cancel({ jobId })`: applied only when building for `jobId`. Sets `phase = idle` and `cancelled = { jobId, revision (from the phase) }` (R4.2).
- `setDepthRatio(r)`: clamps to the allowed range, recomputes `shown` (one `scaleDepth`); ignored without a displayed result.
- `resetDepth`, and `exampleLoaded` (dispatched by the page when a built-in example is loaded): set the ratio to 1 and `shown = displayed?.mesh`.

`problem` and `cancelled` carry the revision they happened at, so the status model shows them only while the current revision still equals it ("until the inputs change or the next build starts", R6.5). No action needs to clear them when an input changes.
**Stale and fresh are derived, not stored.** `stale = displayed !== null && displayed.revision !== revision`, where `revision` is Spec 2's `SlotsState.revision`. This replaces Spec 2's `builtRevision` and its `built` action, and **supersedes Spec 2 design section 10 ("Spec 3 reuses the same flag for export blocking") and the `builtRevision` definition in Spec 2 R11.2**. Decision (one of the two options): the flag is removed, not kept. The order is: tasks 1 to 4 add only new pure files and leave `slots.ts` alone, so Spec 2's `built` action and "Out of date" keep working and the app stays working; task 5 removes `builtRevision` and the `built` action from `slots.ts` in the same commit that wires `useBuild` (so "Out of date" gets its new source in that commit), updates Spec 2's reducer and property tests to derive "out of date" from the result state, and keeps the revision counter. One source of truth means the "Out of date" text and the export gate cannot disagree. Spec 2's documents are outside this fix pass; Spec 2 needs the matching one-line "superseded by Spec 3 `app`" note (recorded as an action for Spec 2's owner in `docs/kiro-workflows/app/spec-review.md`).
**Example id.** `exampleId` is set at submit time, never later. When the user clicks an example, the handler dispatches Spec 2's load action and `exampleLoaded`, and sets `pendingExample = id`. The auto-build effect (Spec 2 R3.4) runs with the post-load `SlotsState` snapshot; it records `exampleMark = { id: pendingExample, revision: state.revision }`, clears `pendingExample`, and calls `build(state)` (section 11). This uses only the revision counter, so it does not depend on any other Spec 2 field. Every input change bumps the revision (Spec 2 R11.2, enumerated by the Spec 3 test), so at submit `exampleId = exampleMark?.id ?? null` only if `state.revision === exampleMark.revision`, else `null` (file name `drawing`). A new `exampleLoaded` replaces the mark. The lookup of the id in the fixed example list (`EXAMPLES.find(e => e.id === id)?.id ?? null`) is done in `src/ui` when the mark is recorded; `src/export` never sees the list (section 9).
**Memory.** At rest at most two position buffers are reachable from the state: the displayed mesh and the scaled `shown`; at ratio 1 they are the same object, so one. While a `done` is being reduced, up to four exist at once (old displayed, old scaled, new displayed, new scaled), and the old two are released when the reducer returns. A test counts distinct position buffers reachable from the state after random sequences (at most two) and from the inputs to the `done` reduction (at most four) (R11.1).

## 8. Depth (R7)

Depth is the existing text field "Depth (blank = from side)" in `Studio.tsx`. It is a build input, not a property of the displayed result.

- **Grammar.** `/^(\d+\.?\d*|\.\d+)$/` and a value above 0 and at most 100, or blank. Anything else shows "Depth must be a positive number up to 100." and leaves `ready` false, so Build is disabled. `Number()` alone is not trusted: it accepts `0x10`, `1e-1` and `Infinity`.
- **Meaning.** Blank: D0 comes from the side frame's aspect ratio (Spec 1, R4). A typed value is the depth in model units (H = 1). It is passed as `BuildInput.depth` and the build uses it, so the displayed mesh is already at that depth.
- **Change.** The field's `onChange` calls `invalidate()` and then sets the text. The revision goes up, a running worker is terminated, and the displayed result is stale ("Inputs changed. Build to update the model."). No build starts.
- **Memory.** The text is not reset by a finished build or by loading an example.
- **Compatibility panel.** `CompatPanel` receives `depthTyped={depth!==''&&depthValid}`. This is unchanged.
- **Not planned (Ramsi, 2026-12-01).** `scaleDepth` in `src/reconstruction/depth.ts`, `parseDepthField`, `ratioFromSlider`, `sliderFromRatio`, the post-build z-rescale slider, Reset depth, the ratio range 0.25 to 4, `data-depth-ratio` and the "Depth now" line. The rescale-versus-rebuild comparison that justified `scaleDepth` no longer applies.

## 9. Export and the stale rule (R8, R9)
**Not planned (Ramsi, 2026-12-01).** for Export older result: the second plan, the `-older` file name, the older header note and the `older` field. Export OBJ is allowed only for a fresh, non-empty result when no build runs. The built `exportObj()` decides this in the page; the file name comes from `src/ui/exportName.ts` (`solid-sketch-<example id or drawing>-<resolution>.obj`) and the click shows "Preparing the file…" first. The planned `planExport` selector below is history.

**One selector.** `planExport(revision, result)` returns:

```
interface ExportPlan { mesh: Mesh; fileName: string; meta: ObjMeta; older: boolean }
type Blocked = { blocked: true; reason: 'none' | 'building' | 'empty' | 'stale' | 'fresh' }   // 'fresh': the older plan when the result is current
{ export: ExportPlan | Blocked, older: ExportPlan | Blocked }
```

| State                                               | Export OBJ        | Export older result     |
| --------------------------------------------------- | ----------------- | ----------------------- |
| no displayed result                                 | blocked: none     | blocked: none           |
| a build is running                                  | blocked: building | blocked: building       |
| displayed is empty (zero triangles)                 | blocked: empty    | blocked: empty          |
| displayed fresh (`displayed.revision === revision`) | plan              | blocked: fresh (hidden) |
| displayed stale                                     | blocked: stale    | plan with `older: true` |

`plan.mesh` is `result.shown`, the same object the viewer receives as its `mesh` prop, so an identity check ties them (R8.4). The page renders the viewer from `result.shown` and nothing else.
**File and header (`src/export/file.ts`).**

- `exportFileName(exampleId | null, grid, older)`: `solid-sketch-<id>-<grid>.obj` or `...-<grid>-older.obj`. `exampleId` is `Displayed.exampleId` (section 7): the caller in `src/ui` has already looked the id up in the fixed list in `examples.ts` (`EXAMPLES.find(...)?.id ?? null`) and sets it only for the untouched example. `export/` has no access to that list (`structure.md`: `export` does not import `ui`); it checks only the shape `/^[a-z0-9-]{1,24}$/` and otherwise writes `drawing`, which is also what `null` gives. The result always matches `^solid-sketch-[a-z0-9-]+-\d+(-older)?\.obj$`. No text typed by the user or taken from a user's file name ever enters it (R8.2).
- `objSourceNote(displayed, ratio, older)`: for example `strict hull; views front + side + top; depth ratio 1.25` and, when older, `; OLDER RESULT: built before later changes to the inputs`. It goes through Spec 1's `sanitizeComment` (inside `objHeader`) as `ObjMeta.source`, so the header gets one comment line and nothing else changes in Spec 1's writer.
- `buildObjBlob(mesh, meta)`: `new Blob(objParts(mesh, meta), { type: OBJ_MIME })`. The parts are never joined into one string (Spec 1 design section 9).
- `meta.height` is the displayed height `summary.size.H` (1). The header says the overall height is 1 whatever the depth.

**The click.** `exportFile(kind)` in `useBuild`: read the plan for `kind` from the current state; if blocked, do nothing (the button was disabled, so this is a guard). Otherwise set `exporting = true` (buttons disabled, "Preparing the file" shown), wait one frame so the text paints, build the Blob from the plan captured at click time, `saveBlob(blob, plan.fileName)` (create an object URL, click an anchor with `download`, remove it, `URL.revokeObjectURL` after 10 s), set the message "Saved <file name> (<triangles> triangles)", and `exporting = false`. The plan is captured before the wait, so a result that arrives during the wait cannot be mixed in. The write is on the page for now (Spec 1 measured 0.56 s and 47 MB of text for the worst real mesh). Task 7 measures it; if it blocks over 250 ms for the largest real mesh, moving the write into the worker is Stretch R11.5.
**Why a separate button and not a confirm dialog.** The user's words are "export blocked unless 'Export older result' is chosen". A named button states the choice in its own label, is keyboard reachable, needs no modal focus handling, and the file name and header repeat the fact so the file stays honest after it leaves the page. A dialog is the alternative (open question 3).

## 10. Empty result (R10)

A build with `summary.status === 'empty intersection'` has zero triangles. It still goes through `done`: `displayed` is replaced by the empty result (R10.5), so the old mesh is not shown as if it matched; `shown` is `EMPTY_MESH`. The page shows the empty-result state instead of the viewer: a plain outlined square (CSS) with a line through it (SVG, 34 px or larger icon) and:

> **The drawings share no volume, so there is no shape to show.**
> Views used: front, side, top.
> Try: look at the compatibility warnings above; press Reset frame on each view; check that the side faces the right way; or turn on two-view mode.

The message text is a constant derived from the status and the views used list (R10.2). It carries no user text. Export buttons show "Nothing to export: the result is empty." as the disabled reason. The empty state is not an error and logs nothing. The previous result's depth ratio is kept for the next shape. A fresh-but-empty result is not "stale", and a stale empty result shows both the empty-state text and "Out of date".
A shape that is not empty at the chosen resolution but would be at a lower one is not handled specially (thin parts may vanish at 64; the message does not apply because the result is not empty).

## 11. Interface (R3, R4, R9, R10, R12)

Layout under Spec 2's workspace (header, example buttons, slots, compatibility panel):

```
[ Build ]  [ Cancel ]   [Resolution 64 | 96 | 128]  [Rounded shapes]  [Two-view mode]     (Spec 2 controls; Build and Cancel live here)
Status line: icon + text            Building: ▮▮▯▯  Step 2 of 4: Intersecting the views   4.2 s
┌ viewer / empty-result state / placeholder ──────────────┐   facts (views used, shape, grid, mesh, size, status)
└──────────────────────────────────────────────────────────┘   warnings (Spec 1)
Camera presets   Solid | Wireframe
Depth (blank = from side)  [ text field ]        (a build input; a change marks the result out of date)
[ Export OBJ ]    reason line
```

Controls (each at least 52 px high, text at least 17 px, SVG icons at least 34 px built from squares, lines and circles, tooltip in the form "Name: short plain action."):

| Control             | Tooltip                                                               | Notes                                                                                      |
| ------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Build               | "Build: make the 3D shape from your drawings."                        | Enabled when Spec 2's assembler says OK. Pressing it during a build supersedes that build. |
| Cancel              | "Cancel: stop the build and keep the last result."                    | Shown only while building.                                                                 |
| Depth field         | "Depth value: type a depth in model units."                           | Invalid text marks the field and shows the range.                                          |
| Export OBJ          | "Export OBJ: save the mesh you see as a file."                        | Disabled with the reason in text beside it.                                                |

Strings live in `strings.ts`, and a test checks each tooltip against `^[A-Z][^:]*: .+\.$` and 80 characters.
**Progress.** Four squares (each at least 34 px wide and 14 px high, outlined, filled up to the current stage) and the text "Step 2 of 4: Intersecting the views". `role="progressbar"`, `aria-valuemin=0`, `aria-valuemax=4`, `aria-valuenow=<stage>`, `aria-valuetext` with the same text. Elapsed time is a `setInterval` of 250 ms in the component, from `phase.startedAt` (Should). Stage 0 (just submitted) reads "Starting the build".
**States (text plus icon, never colour alone):**

| State              | Text                                                                                   | Icon                            |
| ------------------ | -------------------------------------------------------------------------------------- | ------------------------------- |
| none               | "No shape yet. Load an example or press Build."                                        | outlined square                 |
| building           | "Building. Step n of 4: name."                                                         | square with a moving line (CSS) |
| cancelled          | "Build cancelled. The previous shape is still shown." (or "Nothing was built yet.")    | square with a cross             |
| failed             | the problem's message and the hint ("Lower the resolution.")                           | square with a bar               |
| fresh              | "Built from your current settings."                                                    | square with a tick              |
| stale              | "Out of date: the preview does not match your settings. Press Build." (Spec 2 wording) | square with a clock-like circle |
| empty              | section 10                                                                             | square with a line              |
| preparing the file | "Preparing the file."                                                                  | square with a down arrow        |
| file written       | "Saved <name> (<n> triangles)."                                                        | square with a tick              |

`statusModel(revision, result)` returns the primary kind, the text, the icon id, a `stale` flag and a `live` flag. The primary kind is picked in this order: building, failed (when `problem.revision === revision`), cancelled (same rule), empty, stale, fresh, none. A polite live region announces `done`, failure and cancel, and the new stale state when it begins. It does not announce each stage (a fast build would flood it).
**Data attributes (for tests, not shown):** on the result region, `data-phase`, `data-job` (displayed job number), `data-latest-job`, `data-revision` (displayed), `data-stale`, `data-depth-ratio`, `data-triangles`, `data-vertices`, `data-bounds`. `data-bounds` is the six numbers `minX minY minZ maxX maxY maxZ` of `meshBounds(result.shown)`, each written with `toFixed(6)` and separated by spaces, so the page's bounds and the OBJ's (also written to six decimals) are compared by the one rule "each coordinate of the parsed file equals the page value rounded to six decimals", the same rule as R8's property. The visible facts list prints the same triangle and vertex counts and a size line (width, height, depth of the shown mesh), so tests compare the file against text a user can read as well.
**Facts under the viewer (R15).** `factsModel(summary)` in `ui/state/facts.ts` returns, from the displayed result's `summary` only: the views used line ("Views used: front, side, top"), the list of Spec 1 warnings and notes (including the two-view warning), and the shape label, "Strict hull" or "Assumed round section" (when `summary.rounded`). The label belongs to the displayed result, not to the switch, so it can differ from the current switch while the result is stale. It is shown for every displayed result, including empty and stale ones.
**`build(state: SlotsState)`.** The hook's `build` takes the `SlotsState` snapshot as its argument and reads the masks (`assembleViews(state)`), frames, resolution, switches **and `state.revision` from that one object**, never from a second read or an older closure. The explicit Build button calls `build(currentState)`. The auto-build after an example load runs in an effect that receives the post-load state and calls `build(state)`; if the user edits a setting before that effect runs, the effect sees the edited state, and the job's revision is the revision of the state it was built from. The job context (`jobId`, `revision`, `exampleId`, `grid`, `rounded`, `twoViewMode`, `label`) is captured in a `Map` keyed by `jobId` at submit and read at `done`, so the displayed result's revision is always the one its masks came from.
**Examples and the Rounded shapes switch** are Spec 2's. A change to the switch, the exponent, the resolution or two-view mode bumps the revision (Spec 2 R11.2) and so makes the displayed result stale; Spec 3 adds nothing to that rule.

## 12. Test aid: slowing the worker

Cancel and supersede cannot be tested reliably on the fast builds the examples give. The URL parameter is named exactly `stageDelayMs` (for example `?stageDelayMs=600`). The page reads it once (integer 0 to 5000, anything else is ignored and treated as 0) and puts it in the request; the worker waits that long before each stage, after posting its progress message. With it, a Playwright run can hold a build in stage 2 for a known time. It changes timing and nothing else (the output bytes are identical, tested). It adds no code path to the geometry. The parameter is a documented test and demo aid: with `?stageDelayMs=600` anyone can see the progress steps and try Cancel. The alternative, a separate test build with a compile-time flag, needs a second build in the end-to-end setup and tests a different bundle than the one shipped (open question 9).

## 13. Error handling

| Operation                   | Failure                                                                                                                                                                                                   | Class                                                       | Caller gets                                                                                                                                              | Log                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Worker creation             | `new Worker` throws (unsupported)                                                                                                                                                                         | fatal for this build, recoverable next time                 | `error` code `worker-unavailable`: "This browser cannot run the build worker. Use a current Chrome, Edge, Firefox or Safari."                            | `console.error`                      |
| Worker script load or run   | `error` event, `messageerror`, unknown message shape, `done` with inconsistent lengths                                                                                                                    | recoverable                                                 | code `worker-crashed`: "The build stopped unexpectedly. Try a lower resolution." Worker discarded.                                                       | `console.error` with the event       |
| Request validation          | `RequestError` in `parseBuildRequest`                                                                                                                                                                     | recoverable (defensive; the page only sends valid requests) | code `invalid-request`: "The build request was not valid." plus field in the log; `jobId` 0 when none is readable (the client maps it to the active job) | `console.error` in the worker        |
| Core input error            | `ReconstructionError` (`missing-view`, `invalid-mask`, `invalid-integer`, `invalid-number`, `invalid-exponent`, ...)                                                                                      | recoverable, user-caused                                    | `error` with the core's `code`, `message`, `field`; shown beside the preview; previous mesh kept                                                         | `console.warn` code and field (page) |
| Voxel cap                   | `LimitError` `voxel-cap`                                                                                                                                                                                  | recoverable                                                 | message with limit and requested number, "Lower the resolution."; Stretch: button for the next lower resolution                                          | `console.warn`                       |
| Triangle cap                | `LimitError` `triangle-cap` (thrown before any mesh buffer)                                                                                                                                               | recoverable                                                 | same                                                                                                                                                     | `console.warn`                       |
| Out of memory               | `RangeError` whose message matches `/allocation failed\|Invalid typed array length\|allocation size overflow\|out of memory/i` (V8 and Firefox wording), or any other `RangeError` thrown in stage 3 or 4 | recoverable                                                 | code `out-of-memory`: "Not enough memory for this resolution. Lower the resolution."                                                                     | `console.error`                      |
| Anything else in a job      | unknown exception                                                                                                                                                                                         | fatal for this job                                          | code `internal`: "Something went wrong building the shape." Inputs unchanged.                                                                            | `console.error` with the cause       |
| Empty intersection          | `status: 'empty intersection'`                                                                                                                                                                            | not an error                                                | the empty-result state (section 10)                                                                                                                      | none                                 |
| Superseded or cancelled job | late message                                                                                                                                                                                              | not an error                                                | ignored by the client and the reducer                                                                                                                    | none                                 |
| Depth field                 | not a number, out of range                                                                                                                                                                                | recoverable                                                 | last valid depth kept, field marked with the range                                                                                                       | none                                 |
| Export                      | no plan (blocked)                                                                                                                                                                                         | not an error                                                | button disabled with the reason in text                                                                                                                  | none                                 |
| Export                      | `RangeError` from `formatNumber` (coordinate too large) or Blob allocation failure                                                                                                                        | recoverable                                                 | "Could not write the file." plus reason; buttons enabled again                                                                                           | `console.error`                      |
| Download                    | the browser blocks or ignores the anchor click                                                                                                                                                            | cannot be detected                                          | none; the status line says "Saved ..." only after the click. The file name is shown so the user can look in the Downloads folder                         | none                                 |

`ReconstructionError` and `LimitError` instances do not survive `postMessage` as classes, so the worker sends their fields (`code`, `message`, `field`, `limit`, `requested`) and the page rebuilds a plain `Problem` object. `console.warn` and `console.error` calls from the worker appear in the browser's console and are not shown to users.

## 14. Validation of external inputs

| Input                           | Required | Type and limits                                                                   | On failure                                             |
| ------------------------------- | -------- | --------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Worker message (page to worker) | yes      | shape in section 4                                                                | `invalid-request`, see section 13                      |
| Worker message (worker to page) | yes      | tagged union; `jobId` equals the active job; lengths consistent                   | ignored (wrong job) or `worker-crashed` (malformed)    |
| `stageDelayMs` (URL)            | optional | integer 0 to 5000                                                                 | treated as 0                                           |
| Depth field text                | optional | text matching `/^\s*(\d+\.?\d*\|\.\d+)\s*$/`, `D` such that ratio is in [0.25, 4] | keep last valid, mark invalid with the range           |
| Depth slider                    | optional | native range, clamped to [-2, 2] in steps of 0.05                                 | cannot produce another value                           |
| Resolution                      | required | Spec 2's list; the core rejects the rest                                          | core `LimitError` or `invalid-integer` message         |
| Example id (for the file name)  | optional | looked up in the fixed list in `ui/`; `export/` checks `^[a-z0-9-]{1,24}$`        | anything else, or an edited example, becomes `drawing` |
| Export click                    | n/a      | allowed only when the plan is not blocked                                         | guard returns without action                           |

## 15. Open questions for the user
**Answers recorded 2026-12-01 (Ramsi).** Question 3: no Export older result button. Question 5: progress stays as built (one stage message), no percentage. Question 7: no second OBJ reader. Question 10: the file name pattern stands, without `-older`. Question 13: depth is a build input kept as typed. Question 1 no longer applies (there is no depth ratio range; the field accepts a value above 0 up to 100). The rest are unchanged.

These are not decided here. The proposed value is what the draft uses; each lives in one named constant or one string, so an answer changes one line.

1. **Depth range.** Ratio 0.25 to 4 of the default depth, log-scale slider (`DEPTH_RATIO_MIN`, `DEPTH_RATIO_MAX`). **Open question:** is that range right, or should depth be limited to something narrower, such as 0.5 to 2?
2. **Resolution list.** User images get 64, 96, 128 (Spec 2). With the worker, 192 would not freeze the page and the triangle cap still protects memory (the head at 192 is 352,460 triangles). **Open question:** add 192 as an option? Draft: no, keep Spec 2's list.
3. **Export older result.** Proposed as a separate button. **Open question:** or a confirm dialog, or a checkbox "Allow exporting an out of date result"?
4. **Build while building.** Proposed: Build supersedes the running build. **Open question:** or keep Build disabled while building so that only Cancel is possible?
5. **Progress.** Proposed: by stage only. A real percentage needs progress callbacks in Spec 1's hull and mesher. **Open question:** accept stage progress, or reopen Spec 1 for a small, tested callback (about half a day)?
6. **Empty result.** Proposed: the empty result replaces the displayed shape. **Open question:** or keep the previous shape visible, dimmed, with the message beside it?
7. **Re-import.** Proposed: the downloaded OBJ is read back with the independent `parseObj` and (Should) `OBJLoader`, checked closed and equal to the page's mesh. **Open question:** or add an "Open OBJ" feature to the app so the file is loaded back into the viewer (new scope, about 0.5 day)?
8. **Hosting check.** Whether the worker loads from an itch.io iframe or GitHub Pages is tested in Spec 5, on the real host. This spec tests only `vite preview`. **Open question:** confirm, or ask for a subpath check in this spec.
9. **Test aid in the shipped build.** `?stageDelayMs=` is read by the production bundle. **Open question:** accept it as a documented demo aid, or build a separate test bundle (about 0.25 day more)?
10. **File name.** `solid-sketch-<example id or drawing>-<resolution>.obj`, with `-older` for the older result. **Open question:** acceptable, or should the file name include a time stamp?
11. **Cancel restarts the worker.** The next build after a cancel or a supersede pays a worker start (measured in task 2, expected tens of ms). **Open question:** acceptable.
12. **Responsiveness limit.** A 250 ms maximum gap between page timer ticks during the largest build (R2.4). **Open question:** acceptable, or stricter?
13. **Depth memory.** Depth is kept across rebuilds and reset only when an example loads or Reset depth is pressed. **Open question:** or reset on every build?
14. **Schedule.** If Spec 2 overruns, the order in which Must items of this spec move to Stretch: the extra end-to-end runs of R14.6 first, then the elapsed time, then the log-scale slider. **Open question:** confirm the order, or say which feature must never be cut.

## 16. Edge cases

- Build pressed twice quickly: the second call supersedes the first; the first worker is terminated; only the second can finish.
- An example loads while a build runs (the user clicks another example): the new masks arrive, the auto-build supersedes the running one. Depth resets to 1 (R7.5).
- The inputs change while a build runs: the build finishes and its result is shown as "Out of date" because its revision is older (R5.4). Export OBJ stays disabled; Export older result is offered.
- Cancel pressed just as the result arrives: whichever the page handles first wins. If cancel is first, the result is ignored; if the result is first, the Cancel button is already gone. There is no state where both apply.
- The worker finishes and then is superseded by nothing: it stays alive, idle, for the next build. A hidden tab does not stop it.
- A resolution change during a build is a revision change, so the finished build is stale and the user is told.
- The depth changes while a build runs: it applies to the displayed (previous) mesh only; the new result arrives with the same ratio (R7.5).
- A very small default depth (a thin side silhouette) times 0.25 gives a very thin model: allowed; `buildMesh` validation (positive finite) is only run in the worker, and `scaleDepth` only needs a positive finite ratio.
- The OBJ for a depth-scaled mesh has the same vertex and face counts as the unscaled one; only z differs.
- Zero-triangle result and depth: `scaleDepth` returns the same empty mesh; the depth control is disabled while the result is empty.
- React StrictMode in development mounts effects twice: the client is created and disposed in an effect; the second mount creates a new client; no worker exists until the first `start`. The reducer's `submit` guard (`jobId > latestJobId`) makes a repeated dispatch harmless.
- Page unload during a build: the browser stops the worker.
- Downloading twice quickly: the buttons are disabled while "Preparing the file", so one click is one file.
- Two meshes of the same size in the viewer: not possible; the page shows exactly one.
- Large structured clone of masks on every build: at most 12 MB; if a measurement shows it matters, transfer copies instead (not expected).

## 17. Invariants and who enforces them

| Invariant                                                 | Owner                                                                                                                                                 | Why there                                               |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| An old result never replaces a newer one                  | `BuildClient` (terminate on supersede, ignore other job numbers) and `result.ts` (`submit` guard, `done` checks job and revision)                     | two independent layers, both testable without a browser |
| Nothing from a cancelled job is ever shown                | `BuildClient.cancel` (terminate, `active = null`) and the reducer's job check                                                                         | a queued message can still arrive after `terminate`     |
| The download is the mesh on screen                        | `planExport` returns `result.shown`, the viewer's prop is `result.shown`                                                                              | one object, one selector, an identity test              |
| Plain export only for a fresh, non-empty, finished result | `planExport`                                                                                                                                          | a pure function over the revision and the result state  |
| Depth never changes occupancy or inputs                   | `scaleDepth` (z only) and `setDepthRatio` (does not touch the revision)                                                                               | pure, tested against `buildMesh` at the new depth       |
| The page never runs a build                               | source-text test banning core build calls in `src/ui` (except the allowed files) and the worker being the only caller in the app path                 | enforced by a test, not convention                      |
| Limits are the core's and cannot be raised by a message   | the request type has no limit field; `parseBuildRequest` ignores unknown fields                                                                       | the worker is a trust boundary for the core             |
| At most one worker                                        | `BuildClient`                                                                                                                                         | one place creates and ends workers                      |
| File names carry no user text                             | `ui/` looks the id up in the fixed list and only for the untouched example; `exportFileName` checks `^[a-z0-9-]{1,24}$` and digits                    | tested with generated hostile strings                   |
| Identical inputs give identical bytes                     | the job runner has no module state; the core is deterministic                                                                                         | tested across repeated and mixed runs                   |
| Pure folders stay pure                                    | source-text test over `src/workers` (except `reconstruct.worker.ts`'s use of `self` and the factory's `Worker`), `src/export/file.ts`, `src/ui/state` | the folder rule in `structure.md`                       |

## 18. Testability

**Unit and property (Vitest with fast-check, node environment):** `parseBuildRequest` (valid and malformed requests, unknown fields ignored); `runBuildJob` with a collecting `post` (stage order, error mapping, equality with the direct core, bytes identical on repeat and after other jobs, the stage delay does not change bytes, no network stubs called); `BuildClient` with a fake worker (supersede, cancel, late and duplicate messages, crash, factory failure, at most one worker); the reducer over random action sequences with the invariants of section 17; `planExport` over random states; `statusModel` over every reachable state; `factsModel` over random summaries; the example-id rule (load, edit, build gives `drawing`); the `build(state)` snapshot rule (load an example, edit a setting before the build effect runs, the job's revision equals the revision of the state it was built from); `scaleDepth` against `buildMesh`; `parseDepthField` over hostile strings; `exportFileName`; `buildObjBlob` then `parseObj`; the string table pattern. Generators: random small view sets from `mask.ts` generators; random occupancy grids; random action sequences; random worker event orders; hostile strings. Spec 1's brute-force reference is reused where occupancy is compared.
**Integration (Playwright on the production build, from Spec 2's setup):** R14 in `requirements.md` lists the runs. Files under `e2e/app/`. Downloads are read with Playwright's download API and parsed in Node with `parseObj`, `edgeReport` and `OBJLoader`.
**Not unit-testable and covered by Playwright and by eye:** the real worker load, the viewer, the download itself, focus order, the live region.
Per `tech.md`: affected files only during a task, the full suite once before the review, bounded commands, no bare `python`.

## 19. Risks

- **Worker bundling.** The default Vite worker format for builds is not `es`; with `base: './'` and a multi-page input the chunk path must be right. Mitigation: task 2 checks the built output and a real run first, before any UI depends on it.
- **Cancel restarts the worker.** Cost measured in task 2. If it exceeds 150 ms, the client may pre-warm a replacement worker after a cancel (small change inside the client, noted).
- **Responsiveness is only proved if the build is long enough.** At 128 the head builds in a few hundred milliseconds, which a main-thread build might pass on a fast machine. Task 8b therefore uses a generated checkerboard set at the largest offered resolution that finishes with a `done` mesh near the triangle cap (a set over the cap ends in an error and proves nothing), and runs the same timer check against a main-thread control build (the Compare page's `runExample` path or a direct `runPipeline` call on the page) and asserts that the control exceeds 250 ms, so the test fails if the worker stops mattering. It also asserts by source-text test that the page imports no core build call.
- **Progress delivery during synchronous stages** is unmeasured (section 5). Task 2 measures it before any UI relies on it.
- **Tab out-of-memory** raises no error event in the page and cannot be reported (R6.4); the resolution list and the caps are the protection.
- **Depth drag cost** on a large mesh (section 8). Measured in task 6, fallback ready.
- **Stale rule depends on Spec 2's revision counter.** If a Spec 2 input path forgets to bump it, a stale result could be exported as fresh. Mitigation: a Spec 3 property test enumerates Spec 2's actions and checks that each input-affecting action changes `revision`, and the Playwright stale run changes one input of each kind (resolution, frame, rounded switch, two-view mode, a mask setting) and checks the gate.
- **Schedule.** Deadline 4 Dec 2026, 2 PM PST. Spec 3 is cut into Must, Should and Stretch tiers and has day budgets and a dated calendar in `tasks.md`. Tasks 1 to 4 here touch new files only and can run before Spec 2 finishes, in their own worktree; tasks 5 to 7 start once Spec 2 task 7b (Build wired to the page) is merged. Spec 2's Must work is about 4 days from 28 Nov; the calendar leaves Specs 4 and 5 very little time, which is why open question 14 asks Ramsi to confirm the cut order now.
- **Download blocking.** Browsers may ask before multiple downloads; the page cannot detect it. The status line names the file.
- **`OBJLoader` import in Node** needs the three module to load without a DOM. If it does not, the Should check (R14.7) is dropped and recorded; `parseObj` plus `edgeReport` stay.

## 20. Requirement coverage

| Requirement | Design sections |
| ----------- | --------------- |
| R1          | 2, 3, 17, 18    |
| R2          | 3, 4, 5, 6      |
| R3          | 5, 7, 11        |
| R4          | 6, 7, 11        |
| R5          | 6, 7, 11        |
| R6          | 4, 7, 13        |
| R7          | 8 (depth text field, build input) |
| R8          | 9               |
| R9          | 9, 11           |
| R10         | 10              |
| R11         | 4, 7, 8, 9      |
| R12         | 11, 18          |
| R13         | 5, 8, 17        |
| R14         | 12, 18          |
| R15         | 11              |
| R16         | 1a              |
| R17         | 1a              |
| R18         | 1a, 9           |
