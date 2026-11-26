# Task 3 review: masks, generators, view validation

Done by a separate reviewer agent after commit c6ed3fe. It is not a self-review by the coder. Source was reviewed from `git archive c6ed3fe` in a scratch copy (deleted afterwards). No tracked file was edited.

**Verdict: approved.** No blockers. Two minor items and two notes below.

## Commands I ran myself (in the exported copy)
- `npm test`: 3 files, 47 tests passed.
- `npm run typecheck`: clean.
- `npm run check:deps`: "Dependency allowlist OK (13 packages)".
- Mutation runs and an untrusted-input probe (below).

## Requirements
| Req | Status | Evidence |
|---|---|---|
| 3.1 front + side required, top and opposite optional | Met | `views.ts` `validateViews` 223-262 |
| 3.2 left kept, right mirrored to canonical | Met | `toCanonicalSide` 196-198; comment 170 says left = camera at +X, canonical |
| 3.3 opposite mirrored, compared, warning fraction, not used for occupancy | Met | 250-260; result contains only front, side, top |
| 3.4 missing view named | Met | `missing-view` with field `front` or `side` (224-237). Front is checked first, so with both missing only front is named. Acceptable. |
| 3.5 width/height zero, negative, fractional, NaN, Infinity, non-number | Met | `mask.ts` 14-23, error field `name.width` |
| 3.6 length mismatch states both numbers | Met | 30-36 |
| 3.7 empty mask rejected naming the view | Met | 44-46 |
| 3.8 invalid or duplicate view name | Met in `parseViewList` 270-296. The object form cannot hold duplicates by construction. Invalid camera is rejected at 239. Confirmed. |
| 3.9 generators rect, ellipse, polygon, union | Met | `rect`/`ellipse`/`polygon`/`renderShapes` 113-150 |
| 7.5 resolution positive integers named | Met | `validate.ts` `validateDims`. The volume-dimension half of 7.5 is `assertPositiveFinite` in `errors.ts`, not wired into a function in this commit. Sizing is Task 4. |

## Camera convention
Steering says the left side is seen from +X (u -> -Z) and is canonical, and the right side (camera at -X) is converted by horizontal mirroring. `views.ts` lines 170, 196-198 and 252 agree with this. Mirroring the opposite view before comparing is right: it faces the other way.

## Mutation table (each run on the copy, restored after)
| Mutation | Caught | Test that failed |
|---|---|---|
| a mirrorHorizontal returns input | yes | mask.test "mirror and flip preserve the pixel count; mirror moves pixel (c, r) to (w-1-c, r)" |
| b toCanonicalSide mirrors left instead of right | yes | views.test "left-side view is kept; right-side view is mirrored..." and "no warning when the opposite side mirrors the main side" |
| c validateMask accepts all-false | yes (4) | "rejects a mask with no inside pixels and names it", property "accepts exactly the valid class", "names the failing view...", "refuses to render an empty result" |
| d fractional width accepted | yes (2) | "rejects a bad width and names it", "rejects a bad height and names it" |
| e opposite comparison skips mirroring | yes | views.test "no warning when the opposite side mirrors the main side" |
| f parseViewList stops rejecting duplicates | yes | views.test "rejects a duplicate view and names it" |
| g tightFrame w off by one | yes (4) | tightFrame property, polygon count 25, scaleShapes, different-size comparison |
| h ellipse uses rx for both axes | yes | "an ellipse has about pi * rx * ry pixels, within 4%..." |

No mutation survived. Mutation a is caught by one test only. That is enough but thin.

## Coder-notes claims
- "Tests passed on the first run" is stated openly, and the mutation results above show the tests do detect faults, so the concern is answered.
- "Duplicates cannot occur in the object form" is true (`ViewSetInput` has one key per view).
- 47 tests total and typecheck pass: reproduced.
- The notes say `.agents` style parked drafts were restored. I can't verify the order from the commit. The final tests do bite, which is what matters.

## Findings
- **Minor, `mask.ts` 26-43.** `validateMask` accepts any value with a numeric `length`. I probed width 2, height 2: the string `'abcd'` and `'0000'` give an all-true mask (`1,1,1,1`). The array `['0','0','0','0']` also gives all-true because `Boolean('0')` is true. A plain object `{length:4, 0:1}` is accepted too. Sparse arrays are handled: holes read as false, and the length check or empty-mask check rejects them. Real callers pass Uint8Array or boolean arrays, so this is not reachable from the current code. Suggest requiring `Array.isArray(data) || ArrayBuffer.isView(data)` when the UI import task adds untrusted sources.
- **Minor, `validateViews` order.** Camera is validated before masks, so a bad camera and a bad mask report the camera first. Harmless.
- **Note.** The inputs are not mutated. Every transform allocates a new array. `normalized` indexes with `!` after computing indices inside the tight frame, which is safe because the mask has at least one true pixel (validated).
- **Note.** No network or AI code in `src/reconstruction` (grep for fetch, XMLHttpRequest, WebSocket, URLs found nothing). R1 is satisfied for this commit.
