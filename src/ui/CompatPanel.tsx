import { useMemo } from 'react';
import { compareViews, PROFILE_LINES, type PairReport, type ViewInput } from '../alignment/consistency';
import type { LinkedDimensions } from '../alignment/dimensions';
import type { Frame, ViewName } from '../reconstruction/convention';
import type { Mask } from '../reconstruction/mask';

interface PanelSlot { mask: Mask; frame: Frame }
const LINE_WORD = { height: 'row', width: 'column', depth: 'row' } as const;
const PAIR_NAME = (p: PairReport) => `${p.views[0]} and ${p.views[1]}`;

/** Linked dimensions and the compatibility check (R9.3, R9.4, R10). Never blocks Build. */
export function CompatPanel({ slots, twoView, dims, emptyResult, depthTyped = false }: {
  slots: Partial<Record<ViewName, PanelSlot>>;
  twoView: boolean;
  dims: LinkedDimensions | null;
  emptyResult: boolean;
  /** True when the user typed a Depth: the stretch is then deliberate. */
  depthTyped?: boolean;
}) {
  const { front, side, top } = slots;
  const useTop = top && !twoView ? top : undefined;
  const report = useMemo(() => {
    if (!front || !side) return null;
    const views: ViewInput[] = [{ view: 'front', ...front }, { view: 'side', ...side }];
    if (useTop) views.push({ view: 'top', ...useTop });
    return compareViews(views);
  }, [front, side, useTop]);
  if (!front || !side || !dims || !report) return null;
  const bad = report.pairs.filter((p) => !p.ok);
  const topMissing = !twoView && !top;
  return <section className="side" aria-label="Compatibility">
    <h3>Linked dimensions</h3>
    <p>Front and side frames share one physical height H. Resizing a frame changes the model's proportions, not only the alignment: a wider front frame changes W, a wider side frame changes D.</p>
    <p>Size in model units: W {dims.size.W.toFixed(3)} : H {dims.size.H.toFixed(3)} : D {dims.size.D.toFixed(3)}</p>
    <p>Height: front {front.frame.h} px, side {side.frame.h} px (shared). Width: front {front.frame.w} px{useTop ? ', top ' + useTop.frame.w + ' px' : ''}. Depth: side {side.frame.w} px{useTop ? ', top ' + useTop.frame.h + ' px' : ''}.</p>
    {useTop && <p>Top frame width to height {dims.topAspect.toFixed(2)}, wanted W : D {dims.wantedAspect.toFixed(2)}.</p>}
    {dims.warning && (depthTyped
      ? <p className="note" role="status">Top view stretched to match your depth.</p>
      : <p className="warn" role="status">{dims.warning}</p>)}
    <h3>Do the views agree?</h3>
    {report.pairs.map((p) => <p key={p.dimension} className={p.ok ? undefined : 'warn'} data-testid={'compat-' + p.dimension}>
      {p.ok ? 'OK' : 'Warning'}: {PAIR_NAME(p)}, {p.count} of {PROFILE_LINES} lines differ ({Math.round(p.share * 100)}%).</p>)}
    {topMissing && <p className="warn" role="status">The Top view is missing, so agreement is not checked for all required views. Load a Top view or switch to two-view mode.</p>}
    {report.ok
      ? (!topMissing && <p role="status">Views agree.</p>)
      : bad.map((p) => <div key={p.dimension} role="status">
        <p className="warn">{p.message}</p>
        <p>Lines that differ ({LINE_WORD[p.dimension]}, counted from {p.dimension === 'width' ? 'the left' : p.dimension === 'height' ? 'the top' : 'the back'}, first is 1): {p.lines.map((i) => i + 1).join(', ')}.</p>
      </div>)}
    {twoView && <p className="note">Two-view mode: only the front and side pair is checked.</p>}
    {!report.ok && <p className="note">This does not stop Build. Adjust the frames or the drawings.</p>}
    {emptyResult && <p className="warn" role="status">The drawings share no volume, so the model is empty. {report.ok ? 'Check the frames.' : 'See the warnings above.'}</p>}
  </section>;
}
