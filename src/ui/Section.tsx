import { useEffect, useRef, useState, type ReactNode } from 'react';
/** 34 px icons from lines: a chevron (open or closed) and a warning triangle. */
const CHEVRON = { open: 'M9 13l8 9 8-9', closed: 'M13 8l9 9-9 9' } as const;
const WARNING = 'M17 5L30 29H4zM17 13v8M17 25v1';
function Mark({ d }: { d: string }) {
  return <svg className="icon" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false"><path d={d} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}
/**
 * A collapsible section of the properties panel. The header is a button that states open or closed.
 * The body stays in the page when closed (hidden), so settings and typed text are kept. A closed section
 * with a warning inside shows a warning mark and the count, so a warning is never hidden.
 */
export function Section({ id, title, label, defaultOpen = true, reveal = 0, children }: { id: string; title: string; label?: string; defaultOpen?: boolean; reveal?: number; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen), [warnings, setWarnings] = useState(0), body = useRef<HTMLDivElement>(null), box = useRef<HTMLElement>(null);
  // A changed `reveal` opens the section and scrolls it into view inside the properties panel.
  useEffect(() => { if (reveal > 0) { setOpen(true); requestAnimationFrame(() => box.current?.scrollIntoView?.({ block: 'start' })); } }, [reveal]);
  useEffect(() => { setWarnings(body.current?.querySelectorAll('.warn').length ?? 0); });
  return <section ref={box} className="prop-section" aria-label={label ?? title}>
    <h2><button type="button" className="sec-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>
      <Mark d={open ? CHEVRON.open : CHEVRON.closed} />{title}
      {!open && warnings > 0 && <span className="sec-warn"><Mark d={WARNING} />{warnings} {warnings === 1 ? 'warning' : 'warnings'}</span>}
    </button></h2>
    <div id={id} ref={body} className="sec-body" hidden={!open}>{children}</div>
  </section>;
}
