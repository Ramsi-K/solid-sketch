// Spec 6, Q2: dev-only render page. One contact sheet per shape and resolution: the reference surface and every
// candidate, drawn with the same cameras, framing and lights. Capture only (tools/quality/render/capture.mjs).
// Not part of the shipped build: vite.config.ts does not list it as an input and nothing in src/ imports it.
import {
  AmbientLight, BufferAttribute, BufferGeometry, Color, DirectionalLight, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer,
} from 'three';

interface Tile { key: string; label: string; note: string; file: string; triangles: number }
interface Manifest { shape: string; resolution: number; size: { W: number; H: number; D: number }; tiles: Tile[] }

const TILE_W = 480, TILE_H = 400, HEADER = 128;
/** Fixed views: direction from the model center to the camera, and the up vector. Axes as in the reconstruction convention. */
const VIEWS = [
  { name: 'iso', dir: new Vector3(0.7, 0.55, 0.9).normalize(), up: new Vector3(0, 1, 0) },
  { name: 'front (from +Z)', dir: new Vector3(0, 0, 1), up: new Vector3(0, 1, 0) },
  { name: 'left side (from +X)', dir: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0) },
] as const;

const sheet = document.getElementById('sheet')!;
const status = document.getElementById('status')!;
const title = document.getElementById('title')!;
function label(text: string, x: number, y: number, maxWidth?: number): void {
  const el = document.createElement('div');
  el.className = 'label';
  el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (maxWidth) el.style.maxWidth = `${maxWidth}px`;
  sheet.appendChild(el);
}
function fail(message: string): void {
  status.textContent = `Error: ${message}`;
  status.className = 'label error';
  (window as unknown as { __sheetError: string }).__sheetError = message;
}

async function loadMesh(url: string): Promise<BufferGeometry> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const [vc, ic] = new Uint32Array(buf, 0, 2) as unknown as [number, number];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(buf, 8, vc * 3), 3));
  g.setIndex(new BufferAttribute(new Uint32Array(buf, 8 + vc * 12, ic), 1));
  return g;
}

async function main(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const shape = params.get('shape'), res = params.get('res');
  if (!shape || !res) throw new Error('missing ?shape= and ?res=');
  const mres = await fetch(`/${shape}-${res}.json`);
  if (!mres.ok) throw new Error(`manifest ${shape}-${res}: HTTP ${mres.status} (run npm run quality:render-data)`);
  const manifest = (await mres.json()) as Manifest;
  title.textContent = `${shape}, grid ${manifest.resolution}^3. Same orthographic cameras, framing and lights in every tile. Flat shading.`;
  const width = TILE_W * manifest.tiles.length, height = HEADER + TILE_H * VIEWS.length;
  sheet.style.width = `${width}px`; sheet.style.height = `${height}px`;

  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color('#f4f4f2'));
  sheet.prepend(renderer.domElement);

  // Framing is fixed per shape from the model box (the same for every candidate and the reference).
  const { W, H, D } = manifest.size;
  const half = 0.5 * Math.sqrt(W * W + H * H + D * D) * 1.05;
  const aspect = TILE_W / TILE_H;
  const cameraDistance = half * 4;
  const geometries = await Promise.all(manifest.tiles.map((t) => loadMesh(`/${t.file}`)));

  renderer.setScissor(0, 0, width, height); renderer.setViewport(0, 0, width, height); renderer.clear();
  manifest.tiles.forEach((tile, col) => {
    const scene = new Scene();
    scene.background = new Color('#f4f4f2');
    const material = new MeshStandardMaterial({ color: tile.key === 'reference' ? '#c8a97a' : '#7f9bb5', flatShading: true, roughness: 0.85, metalness: 0 });
    scene.add(new Mesh(geometries[col]!, material));
    VIEWS.forEach((view, row) => {
      const cam = new OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.01, cameraDistance * 2);
      cam.up.copy(view.up);
      cam.position.copy(view.dir).multiplyScalar(cameraDistance);
      cam.lookAt(0, 0, 0);
      // lights ride with the camera so every view is lit the same way
      const key = new DirectionalLight('#ffffff', 2.4); key.position.set(-2, 3, 4);
      const fill = new DirectionalLight('#ffffff', 0.7); fill.position.set(3, -1, 2);
      const amb = new AmbientLight('#ffffff', 0.9);
      cam.add(key, fill, amb, key.target, fill.target);
      scene.add(cam);
      const x = col * TILE_W, yTop = HEADER + row * TILE_H;
      renderer.setViewport(x, height - yTop - TILE_H, TILE_W, TILE_H);
      renderer.setScissor(x, height - yTop - TILE_H, TILE_W, TILE_H);
      renderer.render(scene, cam);
      scene.remove(cam);
    });
  });
  // tile frames and labels
  manifest.tiles.forEach((tile, col) => {
    const text = tile.key === 'reference' ? `${tile.label} (${tile.note}), ${tile.triangles.toLocaleString('en-US')} tri` : `${tile.label}, ${tile.triangles.toLocaleString('en-US')} tri`;
    label(text, col * TILE_W + 8, 52, TILE_W - 16);
  });
  VIEWS.forEach((view, row) => label(view.name, 8, HEADER + row * TILE_H + TILE_H - 40));
  const lines = document.createElement('div');
  lines.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
  for (let c = 1; c < manifest.tiles.length; c++) lines.insertAdjacentHTML('beforeend', `<div style="position:absolute;left:${c * TILE_W - 1}px;top:${HEADER}px;width:2px;height:${height - HEADER}px;background:#1a1a1a"></div>`);
  for (let r = 0; r <= VIEWS.length; r++) lines.insertAdjacentHTML('beforeend', `<div style="position:absolute;left:0;top:${HEADER + r * TILE_H - 1}px;width:${width}px;height:2px;background:#1a1a1a"></div>`);
  sheet.appendChild(lines);
  status.textContent = `Rendered ${manifest.tiles.length} tiles x ${VIEWS.length} views`;
  (window as unknown as { __sheetReady: boolean }).__sheetReady = true;
}
main().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));
