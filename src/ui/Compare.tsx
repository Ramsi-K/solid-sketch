import { useMemo, useState } from 'react';
import { reconstructSection, ASSUMED_ROUND_LABEL } from '../reconstruction/section';
import { loadFixture, type FixtureId } from './fixtureCatalog';
import { VoxelView, type CameraPreset, type CameraRequest, type Pose } from './VoxelView';

const PICK: ReadonlyArray<{ id: FixtureId; label: string; tip: string }> = [
  { id: 'head', label: 'Head', tip: 'Head: compare on the head from front and side drawings.' },
  { id: 'stepped-2', label: 'Steps, 2 views', tip: 'Steps, 2 views: compare on the staircase from front and side.' },
  { id: 'stepped-3', label: 'Steps, 3 views', tip: 'Steps, 3 views: compare with the top view added.' },
];

const CAMERAS: ReadonlyArray<{ id: CameraPreset; label: string; tip: string }> = [
  { id: 'front', label: 'Front', tip: 'Front: look from the front.' },
  { id: 'left', label: 'Left side', tip: 'Left side: look from +X. The face is on the left.' },
  { id: 'top', label: 'Top', tip: 'Top: look down from above.' },
  { id: 'iso', label: 'Reset', tip: 'Reset: return to the starting angle.' },
];

const EXPONENTS: ReadonlyArray<{ n: number; label: string; tip: string }> = [
  { n: 2, label: 'Ellipse (2)', tip: 'Ellipse: set the exponent to 2.' },
  { n: 4, label: 'Squircle (4)', tip: 'Squircle: set the exponent to 4.' },
  { n: 12, label: 'Near box (12)', tip: 'Near box: set the exponent to 12, close to the strict hull.' },
];

export function Compare() {
  const [id, setId] = useState<FixtureId>('head');
  const [exponent, setExponent] = useState(2);
  const [request, setRequest] = useState<CameraRequest>({ preset: 'iso', nonce: 0 });
  const [pose, setPose] = useState<Pose | null>(null);
  const fixture = useMemo(() => loadFixture(id), [id]);
  const strict = fixture.result;
  const assumed = useMemo(
    () => reconstructSection(fixture.views, { dims: fixture.dims, exponent }),
    [fixture, exponent],
  );
  const removed = strict.count - assumed.count;

  return (
    <main className="page">
      <header>
        <h1>Strict hull next to an assumed round section</h1>
        <p className="lead">
          Left: the shape the drawings agree on. Right: the same drawings with a rounded cross-section that you
          choose. The right side is an assumption, and it is labeled as one. This is a block diagnostic. The decision
          about using it comes later, from surfaced meshes.
        </p>
        <a className="btn link-btn" href="./" title="Back: return to the single voxel view.">
          Back to the voxel check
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
          <VoxelView result={strict} request={request} resetKey={id} pose={pose} onPose={setPose} />
          <p className="facts-inline">{strict.count} voxels filled.</p>
        </div>
        <div className="panel assumed">
          <h2>{ASSUMED_ROUND_LABEL[0]!.toUpperCase() + ASSUMED_ROUND_LABEL.slice(1)}</h2>
          <p className="tag">Your assumption, exponent {exponent}. Not recovered shape.</p>
          <VoxelView result={assumed} request={request} resetKey={id} pose={pose} onPose={setPose} />
          <p className="facts-inline">
            {assumed.count} voxels filled, {removed} fewer than the strict hull.
          </p>
        </div>
      </section>

      <section className="row presets" aria-label="Camera">
        {CAMERAS.map((c) => (
          <button key={c.id} className="btn" title={c.tip} onClick={() => setRequest({ preset: c.id, nonce: request.nonce + 1 })}>
            {c.label}
          </button>
        ))}
      </section>
      <p className="legend">Both views move together. Drag to orbit, scroll to zoom.</p>

      {strict.notes.map((n) => (
        <p key={n} className="note">
          {n}
        </p>
      ))}
      <p className="note">
        Silhouettes do not recover eye sockets, nostrils, mouth detail or other internal features.
      </p>
    </main>
  );
}
