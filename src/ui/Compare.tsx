import { useMemo, useState } from 'react';
import { ASSUMED_ROUND_LABEL } from '../reconstruction/section';
import { MeshView, type CameraRequest, type Pose, type ShadeMode } from '../preview/MeshView';
import { EXAMPLES, ROUNDED_DEFAULT_EXPONENT, TWO_VIEW_TIP, runExample, type ExampleId } from './examples';
import { useExample } from './useExample';
import { LoadStatus } from './LoadStatus';
import { AxisLegend, CameraButtons, ExampleButtons, GridButtons, ShadeButtons, Switch } from './viewControls';

const EXPONENTS: ReadonlyArray<{ n: number; label: string; tip: string }> = [
  { n: 2, label: 'Ellipse (2)', tip: 'Ellipse: set the exponent to 2, the default.' },
  { n: 4, label: 'Squircle (4)', tip: 'Squircle: set the exponent to 4.' },
  { n: 12, label: 'Near box (12)', tip: 'Near box: set the exponent to 12, close to the strict hull.' },
];

const fmt = (n: number) => n.toLocaleString('en-US');

export function Compare() {
  const [id, setId] = useState<ExampleId>('head');
  const [attempt, setAttempt] = useState(0);
  // Picking the same example again retries it (useful after a failed load).
  const pick = (next: ExampleId) => (next === id ? setAttempt((a) => a + 1) : setId(next));
  const info = EXAMPLES.find((e) => e.id === id)!;
  const [grid, setGrid] = useState(64);
  const [twoViewMode, setTwoViewMode] = useState(false);
  const [exponent, setExponent] = useState(ROUNDED_DEFAULT_EXPONENT);
  const [mode, setMode] = useState<ShadeMode>('solid');
  const [request, setRequest] = useState<CameraRequest>({ preset: 'reset', nonce: 0 });
  const [pose, setPose] = useState<Pose | null>(null);
  const { masks, loadedId, loading, error } = useExample(id, attempt);
  const n = info.grids.includes(grid) ? grid : info.grids[0]!;
  const strict = useMemo(() => (masks ? runExample(masks, { grid: n, twoViewMode, rounded: false }) : null), [masks, n, twoViewMode]);
  const assumed = useMemo(() => (masks ? runExample(masks, { grid: n, twoViewMode, rounded: true, exponent }) : null), [masks, n, twoViewMode, exponent]);
  const shown = EXAMPLES.find((e) => e.id === loadedId) ?? info;

  return (
    <main className="page">
      <header>
        <h1>Strict hull next to rounded shapes</h1>
        <p className="lead">
          Left: the shape the drawings agree on. Right: the same drawings with each slice rounded into an oval, which is what the
          Rounded shapes switch does. The right side is an assumption, and it is labeled as one.
        </p>
        <a className="btn link-btn" href="./" title="Back: return to the single preview.">
          Back to the preview
        </a>
      </header>

      <ExampleButtons value={id} onValue={pick} />

      <section className="slider-row" aria-label="Section exponent">
        <label htmlFor="exp">Exponent: {exponent}</label>
        <input id="exp" type="range" min={1} max={12} step={0.5} value={exponent} title="Exponent: slide to change how round the cross-section is." onChange={(e) => setExponent(Number(e.target.value))} />
        {EXPONENTS.map((e) => (
          <button key={e.n} className="btn" title={e.tip} onClick={() => setExponent(e.n)}>
            {e.label}
          </button>
        ))}
        <Switch label="Two-view mode" tip={TWO_VIEW_TIP} on={twoViewMode} onChange={setTwoViewMode} />
      </section>

      {strict?.result.warnings.map((w) => (
        <p key={w} className="warn">
          {w}
        </p>
      ))}
      <LoadStatus requested={info.label} shown={loadedId ? shown.label : null} loading={loading} error={error} />

      <section className="compare-grid">
        <div className="panel">
          <h2>Strict hull</h2>
          <p className="tag">What the drawings show.</p>
          {strict ? (
            <MeshView mesh={strict.mesh} size={strict.result.size} mode={mode} request={request} resetKey={loadedId ?? ''} pose={pose} onPose={setPose} label={`${shown.label}, strict hull`} />
          ) : (
            <div className="voxel-host placeholder">Loading the example.</div>
          )}
          {strict && (
            <p className="facts-inline">
              {fmt(strict.result.count)} voxels, {fmt(strict.mesh.triangleCount)} triangles.
            </p>
          )}
        </div>
        <div className="panel assumed">
          <h2>{ASSUMED_ROUND_LABEL[0]!.toUpperCase() + ASSUMED_ROUND_LABEL.slice(1)}</h2>
          <p className="tag">Your assumption, exponent {exponent}. Not recovered shape.</p>
          {assumed ? (
            <MeshView mesh={assumed.mesh} size={assumed.result.size} mode={mode} request={request} resetKey={loadedId ?? ''} pose={pose} onPose={setPose} label={`${shown.label}, assumed round section, exponent ${exponent}`} />
          ) : (
            <div className="voxel-host placeholder">Loading the example.</div>
          )}
          {strict && assumed && (
            <p className="facts-inline">
              {fmt(assumed.result.count)} voxels ({fmt(strict.result.count - assumed.result.count)} fewer than the strict hull), {fmt(assumed.mesh.triangleCount)} triangles.
            </p>
          )}
        </div>
      </section>

      <CameraButtons request={request} onRequest={setRequest} />
      <div className="row">
        <ShadeButtons mode={mode} onMode={setMode} />
        <GridButtons values={info.grids} value={n} onValue={setGrid} />
      </div>
      <p className="legend">Both views move together. Drag to orbit, scroll to zoom.</p>
      <AxisLegend />
      <p className="note">Rounding helps characters and round objects, and cuts away parts of boxy ones such as the crate and the chair.</p>
      <p className="note">Silhouettes do not recover eye sockets, nostrils, mouth detail, or anything hidden inside, such as the inside of a cup.</p>
    </main>
  );
}
