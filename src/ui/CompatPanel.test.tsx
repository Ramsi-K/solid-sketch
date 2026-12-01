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

describe('CompatPanel top-aspect warning (task 20)', () => {
  const mk = (w: number, h: number) => {
    const mask = renderShapes(100, 100, [rect(0, 0, w, h)]);
    return { mask, frame: tightFrame(mask) };
  };
  const renderAspect = (topW: number, depthTyped: boolean) => {
    const slots = { front: mk(40, 40), side: mk(40, 40), top: mk(topW, 40) };
    const dims = linkedDimensions({ front: slots.front.frame, side: slots.side.frame, top: slots.top.frame }, 1, depthTyped ? 0.5 : undefined);
    return renderToStaticMarkup(<CompatPanel slots={slots} twoView={false} dims={dims} emptyResult={false} {...(depthTyped ? { depthTyped: true } : {})} />);
  };
  it('states the percentage and the stretch sentence once', () => {
    const html = renderAspect(80, false);
    expect(html.match(/stretched to fit/g)?.length).toBe(1);
    expect(html.match(/\d+% off|by \d+%/g)?.length).toBe(1);
  });
  it('typed Depth replaces the warning with a short note', () => {
    const html = renderAspect(40, true);
    expect(html).toMatch(/Top view stretched to match your depth\./);
    expect(html).not.toMatch(/stretched to fit/);
    expect(html).not.toMatch(/differs from the front/);
  });
  it('property: percentage appears once; a typed Depth never shows the warning', () => {
    fc.assert(fc.property(fc.integer({ min: 10, max: 100 }), fc.boolean(), (topW, typed) => {
      const html = renderAspect(topW, typed);
      expect(html.match(/stretched to fit/g)?.length ?? 0).toBeLessThanOrEqual(1);
      expect(html.match(/by \d+%|\d+% off/g)?.length ?? 0).toBeLessThanOrEqual(1);
      if (typed) expect(html).not.toMatch(/differs from the front/);
    }), { numRuns: 40 });
  });
});
