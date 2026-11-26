import { useMemo, useState } from 'react';
import { FIXTURES, loadFixture, type FixtureId, type HeadResolution } from './fixtureCatalog';
import { MeshView, type CameraRequest, type ShadeMode } from '../preview/MeshView';
import { buildMesh } from '../reconstruction/mesh';
import { MaskThumb } from './MaskThumb';
import { AxisLegend, CameraButtons, ResolutionButtons, ShadeButtons } from './viewControls';

export function App() {
  const [id, setId] = useState<FixtureId>('head');
  const [headN, setHeadN] = useState<HeadResolution>(64);
  const [mode, setMode] = useState<ShadeMode>('solid');
  const [request, setRequest] = useState<CameraRequest>({ preset: 'reset', nonce: 0 });
  const fixture = useMemo(() => loadFixture(id, headN), [id, headN]);
  const r = fixture.result;
  const mesh = useMemo(() => buildMesh(r.occupancy, r.dims, r.size), [r]);

  return (
    <main className="page">
      <header>
        <h1>Solid Sketch: preview</h1>
        <p className="lead">The surfaced strict hull: the shape the drawings agree on, as a closed mesh.</p>
        <a className="btn link-btn" href="compare.html" title="Compare: see the strict hull next to an assumed round section.">
          Compare strict hull and assumed round section
        </a>
      </header>

      <section className="row" aria-label="Choose an example">
        {FIXTURES.map((f) => (
          <button key={f.id} className={`btn${f.id === id ? ' on' : ''}`} title={f.tip} onClick={() => setId(f.id)} aria-pressed={f.id === id}>
            {f.label}
          </button>
        ))}
      </section>

      <section className="grid">
        <div className="stage">
          <MeshView mesh={mesh} size={r.size} mode={mode} request={request} resetKey={id} label={`${fixture.label}, strict hull`} />
          <CameraButtons request={request} onRequest={setRequest} />
          <div className="row">
            <ShadeButtons mode={mode} onMode={setMode} />
            {id === 'head' && <ResolutionButtons value={headN} onValue={setHeadN} />}
          </div>
          <AxisLegend />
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
              {r.dims.nx} x {r.dims.ny} x {r.dims.nz} voxels, {r.count.toLocaleString('en-US')} filled
            </dd>
            <dt>Mesh</dt>
            <dd>
              {mesh.vertexCount.toLocaleString('en-US')} vertices, {mesh.triangleCount.toLocaleString('en-US')} triangles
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
          <p className="note">Silhouettes do not recover eye sockets, nostrils, mouth detail or other internal features.</p>
        </aside>
      </section>
    </main>
  );
}
