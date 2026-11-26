import { useMemo, useState } from 'react';
import { FIXTURES, loadFixture, type FixtureId } from './fixtureCatalog';
import { VoxelView, type CameraPreset, type CameraRequest } from './VoxelView';
import { MaskThumb } from './MaskThumb';

const PRESETS: ReadonlyArray<{ id: CameraPreset; label: string; tip: string; icon: string }> = [
  { id: 'front', label: 'Front', tip: 'Front: look from the front (+Z).', icon: 'M6 6h22v22H6z' },
  { id: 'left', label: 'Left side', tip: 'Left side: look from +X. The face is on the left.', icon: 'M6 6h22v22H6zM6 17h12' },
  { id: 'top', label: 'Top', tip: 'Top: look down from above.', icon: 'M17 6a11 11 0 1 0 0.01 0z' },
  { id: 'iso', label: 'Reset', tip: 'Reset: return to the starting angle.', icon: 'M6 22l11-16 11 16z' },
];

export function App() {
  const [id, setId] = useState<FixtureId>('head');
  const [request, setRequest] = useState<CameraRequest>({ preset: 'iso', nonce: 0 });
  const fixture = useMemo(() => loadFixture(id), [id]);
  const r = fixture.result;

  return (
    <main className="page">
      <header>
        <h1>Solid Sketch: voxel check</h1>
        <p className="lead">
          A diagnostic view for checking axes, mirroring and basic shape. It draws blocks, so it is not
          the final look.
        </p>
        <a className="btn link-btn" href="compare.html" title="Compare: see the strict hull next to an assumed round section.">
          Compare strict hull and assumed round section
        </a>
      </header>

      <section className="row" aria-label="Choose an example">
        {FIXTURES.map((f) => (
          <button
            key={f.id}
            className={`btn${f.id === id ? ' on' : ''}`}
            title={f.tip}
            onClick={() => setId(f.id)}
            aria-pressed={f.id === id}
          >
            {f.label}
          </button>
        ))}
      </section>

      <section className="grid">
        <div className="stage">
          <VoxelView result={r} request={request} resetKey={id} />
          <div className="row presets" aria-label="Camera">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                className="btn icon-btn"
                title={p.tip}
                onClick={() => setRequest({ preset: p.id, nonce: request.nonce + 1 })}
              >
                <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
                  <path d={p.icon} fill="none" stroke="currentColor" strokeWidth="2.5" />
                </svg>
                {p.label}
              </button>
            ))}
          </div>
          <p className="legend">
            <span className="chip x" /> Red arrow is +X (right).{' '}
            <span className="chip y" /> Green arrow is +Y (up).{' '}
            <span className="chip z" /> Blue arrow is +Z (toward the front camera).
          </p>
        </div>

        <aside className="side">
          <h2>{fixture.label}</h2>
          <p>{fixture.description}</p>
          {fixture.limitation && <p className="warn">{fixture.limitation}</p>}
          <div className="thumbs">
            <MaskThumb mask={fixture.masks.front} label="Front" note="Seen from +Z." />
            <MaskThumb mask={fixture.masks.side} label="Left side" note="Seen from +X. The face is on the left." />
            {fixture.masks.top && <MaskThumb mask={fixture.masks.top} label="Top" note="Seen from above. Top of image is the back." />}
          </div>
          <dl className="facts">
            <dt>Views used</dt>
            <dd>{r.viewsUsed.join(', ')}</dd>
            <dt>Constraint</dt>
            <dd>{r.constraint}</dd>
            <dt>Grid</dt>
            <dd>
              {r.dims.nx} x {r.dims.ny} x {r.dims.nz} voxels, {r.count} filled
            </dd>
            <dt>Size</dt>
            <dd>
              width {r.size.W.toFixed(2)}, height {r.size.H.toFixed(2)}, depth {r.size.D.toFixed(2)}
            </dd>
            <dt>Status</dt>
            <dd>{r.status}</dd>
          </dl>
          {r.notes.map((n) => (
            <p key={n} className="note">
              {n}
            </p>
          ))}
          {r.warnings.map((w) => (
            <p key={w} className="warn">
              {w}
            </p>
          ))}
          <p className="note">
            Silhouettes do not recover eye sockets, nostrils, mouth detail or other internal features.
          </p>
        </aside>
      </section>
    </main>
  );
}
