/**
 * Compatibility check (R10): do the drawings agree where they share a dimension?
 * Pure TypeScript, no React or DOM. Line profiles on a 64-line scale, compared pair by pair.
 * The side mask and side frame are canonical (left side, face on the image left).
 */
import type { Frame, ViewName } from '../reconstruction/convention';
import type { Mask } from '../reconstruction/mask';

/** Number of lines each shared dimension is compared on. */
export const PROFILE_LINES = 64;
/** A pair warns when more than this many of the 64 lines disagree (proposed, open question 8). */
export const MAX_DISAGREEING_LINES = 3;

export interface LineProfiles {
  /** rows[a]: some inside pixel in the a-th band of frame rows, top to bottom. */
  readonly rows: readonly boolean[];
  /** cols[a]: the same for frame columns, left to right. */
  readonly cols: readonly boolean[];
}

/** Which of the 64 lines hold a silhouette pixel. Pixels outside the image count as outside. */
export function lineProfiles(mask: Mask, frame: Frame, n = PROFILE_LINES): LineProfiles {
  const c0 = Math.max(frame.x, 0);
  const c1 = Math.min(frame.x + frame.w, mask.width);
  const r0 = Math.max(frame.y, 0);
  const r1 = Math.min(frame.y + frame.h, mask.height);
  const rowAny = new Uint8Array(frame.h);
  const colAny = new Uint8Array(frame.w);
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      if (mask.data[r * mask.width + c]) {
        rowAny[r - frame.y] = 1;
        colAny[c - frame.x] = 1;
      }
    }
  }
  return { rows: bands(rowAny, frame.h, n), cols: bands(colAny, frame.w, n) };
}

function bands(any: Uint8Array, extent: number, n: number): boolean[] {
  const out: boolean[] = [];
  for (let a = 0; a < n; a++) {
    const lo = Math.min(Math.floor((a * extent) / n), extent - 1);
    const hi = Math.max(Math.ceil(((a + 1) * extent) / n), lo + 1);
    let on = false;
    for (let i = lo; i < hi && i < extent && !on; i++) on = any[i] === 1;
    out.push(on);
  }
  return out;
}

export type Dimension = 'height' | 'width' | 'depth';

export interface PairReport {
  readonly dimension: Dimension;
  /** The two views compared, in a fixed order per dimension. */
  readonly views: readonly [ViewName, ViewName];
  /** Lines (out of `PROFILE_LINES`) where exactly one view has a silhouette pixel. */
  readonly count: number;
  /** count / PROFILE_LINES, for display. */
  readonly share: number;
  /**
   * Disagreeing line indices, increasing. Height: row from the top. Width: column from the left.
   * Depth: the top view's row, from the back (-Z) to the front (+Z).
   */
  readonly lines: readonly number[];
  /** Lines where only the first / only the second view has parts. */
  readonly onlyFirst: number;
  readonly onlySecond: number;
  readonly ok: boolean;
  /** Plain-language finding, one sentence. */
  readonly message: string;
}

export interface CompatReport {
  readonly pairs: readonly PairReport[];
  readonly ok: boolean;
  /** Messages of the pairs that disagree, or one "views agree" line. */
  readonly findings: readonly string[];
}

export interface ViewInput {
  readonly view: ViewName;
  readonly mask: Mask;
  readonly frame: Frame;
}

const WHAT: Record<Dimension, string> = {
  height: 'heights',
  width: 'widths',
  depth: 'depths',
};

function compare(
  dimension: Dimension,
  views: readonly [ViewName, ViewName],
  a: readonly boolean[],
  b: readonly boolean[],
): PairReport {
  const lines: number[] = [];
  let onlyFirst = 0;
  let onlySecond = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      lines.push(i);
      if (a[i]) onlyFirst++;
      else onlySecond++;
    }
  }
  const count = lines.length;
  const ok = count <= MAX_DISAGREEING_LINES;
  const [v1, v2] = views;
  let message: string;
  if (ok) {
    message = `The ${v1} and ${v2} views agree on ${WHAT[dimension]}.`;
  } else {
    const parts: string[] = [];
    if (onlyFirst > 0) parts.push(`the ${v1} view has parts at ${onlyFirst} of ${a.length} ${WHAT[dimension]} where the ${v2} view is empty`);
    if (onlySecond > 0) parts.push(`the ${v2} view has parts at ${onlySecond} of ${a.length} ${WHAT[dimension]} where the ${v1} view is empty`);
    message = `The ${v1} and ${v2} views disagree on ${WHAT[dimension]}: ${parts.join(', and ')}. Those parts cannot be built.`;
  }
  return { dimension, views, count, share: count / a.length, lines, onlyFirst, onlySecond, ok, message };
}

/**
 * Compare the views that were given. Height: front rows against side rows. Width: front columns
 * against top columns. Depth: side columns reversed (the canonical side runs toward -Z) against top rows.
 * A pair is reported only when both its views are given, so two-view mode (no top) checks height only.
 * The order of `views` does not matter.
 */
export function compareViews(views: readonly ViewInput[]): CompatReport {
  const byName = new Map<ViewName, LineProfiles>();
  for (const v of views) byName.set(v.view, lineProfiles(v.mask, v.frame));
  const front = byName.get('front');
  const side = byName.get('side');
  const top = byName.get('top');
  const pairs: PairReport[] = [];
  if (front && side) pairs.push(compare('height', ['front', 'side'], front.rows, side.rows));
  if (front && top) pairs.push(compare('width', ['front', 'top'], front.cols, top.cols));
  if (side && top) pairs.push(compare('depth', ['side', 'top'], [...side.cols].reverse(), top.rows));
  const ok = pairs.every((p) => p.ok);
  const findings = ok
    ? ['The views agree.']
    : pairs.filter((p) => !p.ok).map((p) => p.message);
  return { pairs, ok, findings };
}

/** One run of disagreeing lines to draw on a view's canvas (R10.3, Stretch). */
export interface ViewBands {
  readonly dimension: Dimension;
  /** `rows`: horizontal strips at frame rows; `cols`: vertical strips at frame columns. */
  readonly axis: 'rows' | 'cols';
  /** Disagreeing line indices (0 to PROFILE_LINES - 1) in this view's own frame, increasing. */
  readonly lines: readonly number[];
  /** For example "Height: 12 lines disagree". */
  readonly label: string;
}

const TITLE: Record<Dimension, string> = { height: 'Height', width: 'Width', depth: 'Depth' };

/** The disagreeing lines of every failing pair, expressed in `view`'s own frame. Empty when the view takes no part. */
export function bandsForView(report: CompatReport, view: ViewName): ViewBands[] {
  const out: ViewBands[] = [];
  for (const p of report.pairs) {
    if (p.ok || !p.views.includes(view)) continue;
    let axis: 'rows' | 'cols' = 'rows';
    let lines: readonly number[] = p.lines;
    if (p.dimension === 'width') axis = 'cols';
    else if (p.dimension === 'depth') {
      if (view === 'side') {
        axis = 'cols';
        lines = [...p.lines].map((i) => PROFILE_LINES - 1 - i).sort((a, b) => a - b);
      }
    }
    out.push({ dimension: p.dimension, axis, lines, label: `${TITLE[p.dimension]}: ${p.count} lines disagree` });
  }
  return out;
}
