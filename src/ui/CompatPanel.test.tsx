import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { renderToStaticMarkup } from 'react-dom/server';
import { CompatPanel } from './CompatPanel';
import { linkedDimensions } from '../alignment/dimensions';
import { rect, renderShapes, tightFrame } from '../reconstruction/mask';
import type { ViewName } from '../reconstruction/convention';

const slot = () => {
  const mask = renderShapes(40, 40, [rect(5, 5, 35, 35)]);
  return { mask, frame: tightFrame(mask) };
};
const render = (views: ViewName[], twoView: boolean) => {
  const slots: Record<string, ReturnType<typeof slot>> = {};
  for (const v of views) slots[v] = slot();
  const s = slots as Parameters<typeof CompatPanel>[0]['slots'];
  const dims = s.front && s.side ? linkedDimensions({ front: s.front.frame, side: s.side.frame, top: s.top?.frame }, 1) : null;
  return renderToStaticMarkup(<CompatPanel slots={s} twoView={twoView} dims={dims} emptyResult={false} />);
};

describe('CompatPanel missing views (task 19)', () => {
  it('three-view mode with Top missing names Top and does not say Views agree', () => {
    const html = render(['front', 'side'], false);
    expect(html).toMatch(/Top view is missing/);
    expect(html).not.toMatch(/Views agree/);
  });
  it('two-view mode with Front and Side still says Views agree', () => {
    expect(render(['front', 'side'], true)).toMatch(/Views agree/);
  });
  it('three views loaded say Views agree', () => {
    expect(render(['front', 'side', 'top'], false)).toMatch(/Views agree/);
  });
  it('property: Views agree only when every required view is loaded', () => {
    fc.assert(fc.property(fc.subarray(['front', 'side', 'top'] as ViewName[]), fc.boolean(), (views, twoView) => {
      const html = render(views, twoView);
      const required: ViewName[] = twoView ? ['front', 'side'] : ['front', 'side', 'top'];
      if (!required.every((v) => views.includes(v))) expect(html).not.toMatch(/Views agree/);
    }), { numRuns: 40 });
  });
});
