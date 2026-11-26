import { useMemo, useState } from 'react';
import { reconstructSection, ASSUMED_ROUND_LABEL } from '../reconstruction/section';
import { buildMesh } from '../reconstruction/mesh';
import { loadFixture, type FixtureId, type HeadResolution } from './fixtureCatalog';
import { MeshView, type CameraRequest, type Pose, type ShadeMode } from '../preview/MeshView';
import { AxisLegend, CameraButtons, ResolutionButtons, ShadeButtons } from './viewControls';

const PICK: ReadonlyArray<{ id: FixtureId; label: string; tip: string }> = [
  { id: 'head', label: 'Head', tip: 'Head: compare on the head from front and side drawings.' },
  { id: 'stepped-2', label: 'Steps, 2 views', tip: 'Steps, 2 views: compare on the staircase from front and side.' },
  { id: 'stepped-3', label: 'Steps, 3 views', tip: 'Steps, 3 views: compare with the top view added.' },
];

const EXPONENTS: ReadonlyArray<{ n: number; label: string; tip: string }> = [
  { n: 2, label: 'Ellipse (2)', tip: 'Ellipse: set the exponent to 2.' },
  { n: 4, label: 'Squircle (4)', tip: 'Squircle: set the exponent to 4.' },
  { n: 12, label: 'Near box (12)', tip: 'Near box: set the exponent to 12, close to the strict hull.' },
];

export function Compare() {
  const [id, setId] = useState<FixtureId>('head');
  const [headN, setHeadN] = useState<HeadResolution>(64);
  const [exponent, setExponent] = useState(2);
  const [mode, setMode] = useState<ShadeMode>('solid');
  const [request, setRequest] = useState<CameraRequest>({ preset: 'reset', nonce: 0 });
  const [pose, setPose] = useState<Pose | null>(null);
  const fixture = useMemo(() => loadFixture(id, headN), [id, headN]);
  const strict = fixture.result;
  const assumed = useMemo(() => reconstructSection(fixture.views, { dims: fixture.dims, exponent }), [fixture, exponent]);
  const strictMesh = useMemo(() => buildMesh(strict.occupancy, strict.dims, strict.size), [strict]);
  const assumedMesh = useMemo(() => buildMesh(assumed.occupancy, assumed.dims, assumed.size), [assumed]);
  const removed = strict.count - assumed.count;
  const fmt = (n: number) => n.toLocaleString('en-US');

  return (
    <main className="page">
      <header>
        <h1>Strict hull next to an assumed round section</h1>
        <p className="lead">
          Left: the shape the drawings agree on. Right: the same drawings with a rounded cross-section that you choose.
          The right side is an assumption, and it is labeled as one. Both are surfaced meshes.
        </p>
        <a className="btn link-btn" href="./" title="Back: return to the single preview.">
          Back to the preview
        </a>
      </header>

      <section className="row" aria-label="Choose an example">
        {PICK.map((f) => (
          <button key={f.id} className={`btn${f.id === id ? ' on' : ''}`} title={f.tip} onClick={() => setId(f.id)} aria-pressed={f.id === id}>
            {f.label}
          </button>
        ))}
      </section>

      {fixture.limitation && <p className="warn">{fixture.limitation}</p>}

      <section className="slider-row" aria-label="Section exponent">
        <label htmlFor="exp">Exponent: {exponent}</label>
        <input
          id="exp"
          type="range"
          min={1}
          max={12}
          step={0.5}
          value={exponent}
          title="Exponent: slide to change how round the cross-section is."
          onChange={(e) => setExponent(Number(e.target.value))}
        />
        {EXPONENTS.map((e) => (
          <button key={e.n} className="btn" title={e.tip} onClick={() => setExponent(e.n)}>
            {e.label}
          </button>
        ))}
      </section>

      <section className="compare-grid">
        <div className="panel">
          <h2>Strict hull</h2>
          <p className="tag">What the drawings show.</p>
          <MeshView mesh={strictMesh} size={strict.size} mode={mode} request={request} resetKey={id} pose={pose} onPose={setPose} label={`${fixture.label}, strict hull`} />
          <p className="facts-inline">
            {fmt(strict.count)} voxels, {fmt(strictMesh.triangleCount)} triangles.
          </p>
        </div>
        <div className="panel assumed">
          <h2>{ASSUMED_ROUND_LABEL[0]!.toUpperCase() + ASSUMED_ROUND_LABEL.slice(1)}</h2>
          <p className="tag">Your assumption, exponent {exponent}. Not recovered shape.</p>
          <MeshView mesh={assumedMesh} size={assumed.size} mode={mode} request={request} resetKey={id} pose={pose} onPose={setPose} label={`${fixture.label}, assumed round section, exponent ${exponent}`} />
          <p className="facts-inline">
            {fmt(assumed.count)} voxels ({fmt(removed)} fewer than the strict hull), {fmt(assumedMesh.triangleCount)} triangles.
          </p>
        </div>
      </section>

      <CameraButtons request={request} onRequest={setRequest} />
      <div className="row">
        <ShadeButtons mode={mode} onMode={setMode} />
        {id === 'head' && <ResolutionButtons value={headN} onValue={setHeadN} />}
      </div>
      <p className="legend">Both views move together. Drag to orbit, scroll to zoom.</p>
      <AxisLegend />

      {strict.notes.map((n) => (
        <p key={n} className="note">
          {n}
        </p>
      ))}
      <p className="note">Silhouettes do not recover eye sockets, nostrils, mouth detail or other internal features.</p>
    </main>
  );
}
