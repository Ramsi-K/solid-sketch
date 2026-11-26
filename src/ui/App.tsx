import { useMemo, useState } from 'react';
import { MeshView, type CameraRequest, type ShadeMode } from '../preview/MeshView';
import { EXAMPLES, ROUNDED_TIP, TWO_VIEW_TIP, runExample, type ExampleId } from './examples';
import { useExample } from './useExample';
import { LoadStatus } from './LoadStatus';
import { MaskThumb } from './MaskThumb';
import { AxisLegend, CameraButtons, ExampleButtons, GridButtons, ShadeButtons, Switch } from './viewControls';

const fmt = (n: number) => n.toLocaleString('en-US');

export function App() {
  const [id, setId] = useState<ExampleId>('head');
  const [attempt, setAttempt] = useState(0);
  // Picking the same example again retries it (useful after a failed load).
  const pick = (next: ExampleId) => (next === id ? setAttempt((a) => a + 1) : setId(next));
  const info = EXAMPLES.find((e) => e.id === id)!;
  const [grid, setGrid] = useState(64);
  const [twoViewMode, setTwoViewMode] = useState(false);
  const [rounded, setRounded] = useState(false);
  const [mode, setMode] = useState<ShadeMode>('solid');
  const [request, setRequest] = useState<CameraRequest>({ preset: 'reset', nonce: 0 });
  const { masks, loadedId, loading, error } = useExample(id, attempt);
  const n = info.grids.includes(grid) ? grid : info.grids[0]!;
  const run = useMemo(() => (masks ? runExample(masks, { grid: n, twoViewMode, rounded }) : null), [masks, n, twoViewMode, rounded]);
  const shown = EXAMPLES.find((e) => e.id === loadedId) ?? info;

  return (
    <main className="page">
      <header>
        <h1>Solid Sketch: preview</h1>
        <p className="lead">The shape your front, side and top drawings agree on, as a closed mesh.</p>
        <a className="btn link-btn" href="compare.html" title="Compare: see the strict hull next to the rounded shape.">
          Compare with rounded shapes
        </a>
      </header>

      <ExampleButtons value={id} onValue={pick} />

      <LoadStatus requested={info.label} shown={loadedId ? shown.label : null} loading={loading} error={error} />

      <section className="row" aria-label="Options">
        <Switch label="Rounded shapes" tip={ROUNDED_TIP} on={rounded} onChange={setRounded} />
        <Switch label="Two-view mode" tip={TWO_VIEW_TIP} on={twoViewMode} onChange={setTwoViewMode} />
      </section>

      <section className="grid">
        <div className="stage">
          {run ? (
            <MeshView mesh={run.mesh} size={run.result.size} mode={mode} request={request} resetKey={loadedId ?? ''} label={`${shown.label}, ${rounded ? 'assumed round section' : 'strict hull'}`} />
          ) : (
            <div className="voxel-host placeholder">{error ? 'No example loaded.' : 'Loading the example.'}</div>
          )}
          <CameraButtons request={request} onRequest={setRequest} />
          <div className="row">
            <ShadeButtons mode={mode} onMode={setMode} />
            <GridButtons values={info.grids} value={n} onValue={setGrid} />
          </div>
          <AxisLegend />
        </div>

        <aside className="side">
          <h2>{shown.label}</h2>
          <p>{shown.description}</p>
          {run && (
            <>
              {run.result.warnings.map((w) => (
                <p key={w} className="warn">
                  {w}
                </p>
              ))}
              {rounded && <p className="warn">Rounded shapes is on: each slice is rounded into an oval. This is an assumption, not something the drawings show.</p>}
            </>
          )}
          {masks && (
            <div className="thumbs">
              <MaskThumb mask={masks.front} label="Front" note="Seen from +Z." />
              <MaskThumb mask={masks.side} label="Left side" note="Seen from +X. The face is on the left." />
              <MaskThumb mask={masks.top} label="Top" note={twoViewMode ? 'Not used in two-view mode.' : 'Seen from above. Top of image is the back.'} />
            </div>
          )}
          {run && (
            <dl className="facts">
              <dt>Views used</dt>
              <dd>{run.result.viewsUsed.join(', ')}</dd>
              <dt>Shape</dt>
              <dd>{rounded ? 'assumed round section' : 'strict hull'}</dd>
              <dt>Grid</dt>
              <dd>
                {n} x {n} x {n} voxels, {fmt(run.result.count)} filled
              </dd>
              <dt>Mesh</dt>
              <dd>
                {fmt(run.mesh.vertexCount)} vertices, {fmt(run.mesh.triangleCount)} triangles
              </dd>
              <dt>Size</dt>
              <dd>
                width {run.result.size.W.toFixed(2)}, height {run.result.size.H.toFixed(2)}, depth {run.result.size.D.toFixed(2)}
              </dd>
              <dt>Status</dt>
              <dd>{run.result.status}</dd>
            </dl>
          )}
          <p className="note">Silhouettes do not recover eye sockets, nostrils, mouth detail, or anything hidden inside, such as the inside of a cup.</p>
        </aside>
      </section>
    </main>
  );
}
