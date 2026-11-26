// Dev-only page for the task 9 extraction spike. Not part of the production build (vite.config.ts
// lists only index.html and compare.html). Shows options A, B and C on the same occupancy.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { buildMesh } from '../../src/reconstruction/mesh';
import { reconstructHull } from '../../src/reconstruction/hull';
import { validateViews } from '../../src/reconstruction/views';
import { headMasks, steppedMasks } from '../../src/reconstruction/fixtures';
import { surfaceNets } from './surfaceNets';
import { marchingTets } from './marchingTets';
import type { SpikeMesh } from './common';
import '../../src/ui/styles.css';

type View = 'iso' | 'front' | 'left' | 'top';
const DIR: Record<View, [number, number, number]> = { iso: [0.65, 0.5, 0.85], front: [0, 0, 1], left: [1, 0, 0], top: [0, 1, 0.001] };

function MeshPanel({ title, mesh, view, wire }: { title: string; mesh: SpikeMesh; view: View; wire: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ea);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8888aa, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(2, 3, 4);
    scene.add(sun);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
    geom.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    geom.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x7fb2c4, roughness: 0.8, flatShading: true, wireframe: wire });
    scene.add(new THREE.Mesh(geom, mat));
    const camera = new THREE.PerspectiveCamera(35, host.clientWidth / host.clientHeight, 0.01, 100);
    camera.position.copy(new THREE.Vector3(...DIR[view]).normalize().multiplyScalar(2.9));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    return () => {
      geom.dispose();
      mat.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, [mesh, view, wire]);
  return (
    <div className="panel">
      <h2>{title}</h2>
      <p className="tag">
        {mesh.vertexCount} vertices, {mesh.triangleCount} triangles
      </p>
      <div className="voxel-host" style={{ height: 420 }} ref={ref} />
    </div>
  );
}

function Page() {
  const [fixture, setFixture] = useState<'head' | 'steps'>('head');
  const [n, setN] = useState(64);
  const [view, setView] = useState<View>('iso');
  const [wire, setWire] = useState(false);
  const meshes = useMemo(() => {
    const m = fixture === 'head' ? headMasks(2) : steppedMasks();
    const views = validateViews({ front: m.front, side: { camera: 'left', mask: m.side } }, { twoViewMode: true });
    const dims = fixture === 'head' ? { nx: n, ny: n, nz: n } : { nx: 8, ny: 8, nz: 8 };
    const r = reconstructHull(views, { dims });
    return {
      A: buildMesh(r.occupancy, r.dims, r.size),
      B: marchingTets(r.occupancy, r.dims, r.size),
      C: surfaceNets(r.occupancy, r.dims, r.size),
    };
  }, [fixture, n]);
  const btn = (on: boolean) => `btn${on ? ' on' : ''}`;
  return (
    <main className="page">
      <h1>Extraction spike (dev only)</h1>
      <p className="lead">The same strict-hull occupancy, surfaced three ways. Flat shading, so every facet shows.</p>
      <section className="row">
        <button className={btn(fixture === 'head')} title="Head: use the head fixture." onClick={() => setFixture('head')}>Head</button>
        <button className={btn(fixture === 'steps')} title="Steps: use the stepped fixture." onClick={() => setFixture('steps')}>Steps</button>
        {[32, 64, 96].map((v) => (
          <button key={v} className={btn(n === v)} title={`Grid ${v}: set the head grid to ${v}.`} onClick={() => setN(v)}>{v}^3</button>
        ))}
      </section>
      <section className="row">
        {(['iso', 'front', 'left', 'top'] as View[]).map((v) => (
          <button key={v} className={btn(view === v)} title={`${v}: change the camera.`} onClick={() => setView(v)}>{v}</button>
        ))}
        <button className={btn(wire)} title="Wireframe: show triangle edges." onClick={() => setWire(!wire)}>Wireframe</button>
      </section>
      <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
        <MeshPanel title="A: culled voxel faces" mesh={meshes.A} view={view} wire={wire} />
        <MeshPanel title="B: marching tetrahedra" mesh={meshes.B} view={view} wire={wire} />
        <MeshPanel title="C: surface nets" mesh={meshes.C} view={view} wire={wire} />
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Page />);
