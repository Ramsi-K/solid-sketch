/** Shared buttons for the preview pages: examples, camera, shading, grid, and on/off switches. */
import type { CameraPreset, CameraRequest, ShadeMode } from '../preview/MeshView';
import { EXAMPLES, type ExampleId } from './examples';

const PRESETS: ReadonlyArray<{ id: CameraPreset; label: string; tip: string; icon: string }> = [
  { id: 'front', label: 'Front', tip: 'Front: look from the front (+Z).', icon: 'M6 6h22v22H6z' },
  { id: 'left', label: 'Left side', tip: 'Left side: look from +X. The face is on the left.', icon: 'M6 6h22v22H6zM6 17h12' },
  { id: 'top', label: 'Top', tip: 'Top: look down from above.', icon: 'M17 6a11 11 0 1 0 0.01 0z' },
  { id: 'iso', label: 'Isometric', tip: 'Isometric: look along the corner diagonal.', icon: 'M17 4l12 7v12l-12 7-12-7V11z' },
  { id: 'reset', label: 'Reset', tip: 'Reset: return to the starting angle.', icon: 'M8 17a9 9 0 1 0 3-6.7M8 6v5h5' },
];

export function ExampleButtons({ value, onValue }: { value: ExampleId; onValue: (id: ExampleId) => void }) {
  return (
    <section className="row" aria-label="Choose an example">
      {EXAMPLES.map((e) => (
        <button key={e.id} className={`btn${e.id === value ? ' on' : ''}`} title={e.tip} aria-pressed={e.id === value} onClick={() => onValue(e.id)}>
          {e.label}
        </button>
      ))}
    </section>
  );
}

export function CameraButtons({ request, onRequest, iconOnly }: { request: CameraRequest; onRequest: (r: CameraRequest) => void; iconOnly?: boolean }) {
  return (
    <div className="row presets" aria-label="Camera">
      {PRESETS.map((p) => (
        <button key={p.id} className="btn icon-btn" title={p.tip} {...(iconOnly ? { "aria-label": p.label } : {})} onClick={() => onRequest({ preset: p.id, nonce: request.nonce + 1 })}>
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
            <path d={p.icon} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
          {!iconOnly && p.label}
        </button>
      ))}
    </div>
  );
}

export function ShadeButtons({ mode, onMode }: { mode: ShadeMode; onMode: (m: ShadeMode) => void }) {
  return (
    <div className="row" role="group" aria-label="Shading">
      <button className={`btn${mode === 'solid' ? ' on' : ''}`} aria-pressed={mode === 'solid'} title="Solid: show the surface." onClick={() => onMode('solid')}>
        Solid
      </button>
      <button className={`btn${mode === 'wireframe' ? ' on' : ''}`} aria-pressed={mode === 'wireframe'} title="Wireframe: show the triangle edges." onClick={() => onMode('wireframe')}>
        Wireframe
      </button>
    </div>
  );
}

export function GridButtons({ values, value, onValue }: { values: readonly number[]; value: number; onValue: (n: number) => void }) {
  if (values.length < 2) return null;
  return (
    <div className="row" role="group" aria-label="Grid">
      {values.map((n) => (
        <button key={n} className={`btn${value === n ? ' on' : ''}`} aria-pressed={value === n} title={`Grid ${n}: rebuild on a ${n} x ${n} x ${n} grid.`} onClick={() => onValue(n)}>
          {n} grid
        </button>
      ))}
    </div>
  );
}

/** An on/off switch drawn as a button with a track and a knob. */
export function Switch({ label, tip, on, onChange, disabled }: { label: string; tip: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button className={`btn switch${on ? ' on' : ''}`} role="switch" aria-checked={on} title={tip} disabled={disabled} onClick={() => onChange(!on)}>
      <svg width="52" height="34" viewBox="0 0 52 34" aria-hidden="true">
        <rect x="2" y="6" width="48" height="22" rx="11" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" />
        <circle cx={on ? 39 : 13} cy="17" r="8" fill={on ? '#1d1b16' : 'currentColor'} />
      </svg>
      {label}: {on ? 'on' : 'off'}
    </button>
  );
}

export function AxisLegend() {
  return (
    <p className="legend">
      <span className="chip x" /> Red arrow is +X (right). <span className="chip y" /> Green arrow is +Y (up).{' '}
      <span className="chip z" /> Blue arrow is +Z (toward the front camera).
    </p>
  );
}
