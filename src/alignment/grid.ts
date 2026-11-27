/** Overlay grid lines and their pairing between views (R9.2). Pure TypeScript. */
import type { Frame, ViewName } from '../reconstruction/convention';
export interface GridLine {
  /** Division index 1..n-1: the line sits at index / n of the frame. */
  readonly index: number;
  /** Absolute pixel position of the line (a column for `cols`, a row for `rows`). */
  readonly at: number;
}
export interface GridLines {
  readonly cols: readonly GridLine[];
  readonly rows: readonly GridLine[];
}
function lines(start: number, extent: number, n: number): GridLine[] {
  const out: GridLine[] = [];
  let previous = 0;
  for (let i = 1; i < n; i++) {
    const offset = Math.round((i * extent) / n);
    if (offset <= previous || offset >= extent) continue;
    out.push({ index: i, at: start + offset });
    previous = offset;
  }
  return out;
}
/** The n - 1 interior lines of a frame, strictly increasing and inside it. Small frames get fewer lines. */
export function gridLines(frame: Frame, n = 4): GridLines {
  return { cols: lines(frame.x, frame.w, n), rows: lines(frame.y, frame.h, n) };
}
export type Dimension = 'height' | 'width' | 'depth';
/** Views that carry each dimension, and the axis the line runs along in that view. */
export const DIMENSION_VIEWS: Record<Dimension, readonly [ViewName, ViewName]> = {
  height: ['front', 'side'],
  width: ['front', 'top'],
  depth: ['side', 'top'],
};
/**
 * Fraction (0..1) along the other view's axis that pairs with line i of n in `view`.
 * Height and width pair equal fractions. Depth pairs f with 1 - f, because the canonical side's
 * columns run toward -Z and the top's rows run toward +Z.
 */
export function pairedFraction(dimension: Dimension, view: ViewName, i: number, n: number): number {
  if (!DIMENSION_VIEWS[dimension].includes(view)) {
    throw new Error(`The ${view} view does not show ${dimension}.`);
  }
  return dimension === 'depth' ? (n - i) / n : i / n;
}
