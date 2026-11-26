/** Shared camera, shading and resolution buttons for the preview pages. */
import type { CameraPreset, CameraRequest, ShadeMode } from '../preview/MeshView';
import { HEAD_RESOLUTIONS, type HeadResolution } from './fixtureCatalog';

const PRESETS: ReadonlyArray<{ id: CameraPreset; label: string; tip: string; icon: string }> = [
  { id: 'front', label: 'Front', tip: 'Front: look from the front (+Z).', icon: 'M6 6h22v22H6z' },
  { id: 'left', label: 'Left side', tip: 'Left side: look from +X. The face is on the left.', icon: 'M6 6h22v22H6zM6 17h12' },
  { id: 'top', label: 'Top', tip: 'Top: look down from above.', icon: 'M17 6a11 11 0 1 0 0.01 0z' },
  { id: 'iso', label: 'Isometric', tip: 'Isometric: look along the corner diagonal.', icon: 'M17 4l12 7v12l-12 7-12-7V11z' },
  { id: 'reset', label: 'Reset', tip: 'Reset: return to the starting angle.', icon: 'M8 17a9 9 0 1 0 3-6.7M8 6v5h5' },
];

export function CameraButtons({ request, onRequest }: { request: CameraRequest; onRequest: (r: CameraRequest) => void }) {
  return (
    <div className="row presets" aria-label="Camera">
      {PRESETS.map((p) => (
        <button key={p.id} className="btn icon-btn" title={p.tip} onClick={() => onRequest({ preset: p.id, nonce: request.nonce + 1 })}>
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
            <path d={p.icon} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
          {p.label}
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

export function ResolutionButtons({ value, onValue }: { value: HeadResolution; onValue: (n: HeadResolution) => void }) {
  return (
    <div className="row" role="group" aria-label="Head grid">
      {HEAD_RESOLUTIONS.map((n) => (
        <button key={n} className={`btn${value === n ? ' on' : ''}`} aria-pressed={value === n} title={`Grid ${n}: rebuild the head on a ${n} x ${n} x ${n} grid.`} onClick={() => onValue(n)}>
          {n} grid
        </button>
      ))}
    </div>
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
