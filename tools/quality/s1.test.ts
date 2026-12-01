// Spec 6, Q3b: S1 (the S2 field extracted with marching cubes) on the six Blender shapes at 64 and 128 with the same six
// smoothing settings as S2. Reports validity, topology, surface error and volume beside the S2 row of the same cell,
// and checks that the existing candidates' hashes equal the Q1 hashes. Writes
// docs/kiro-workflows/reconstruction-quality/task-Q3b/results-s1.json. Evaluation only; not part of `npm test`.
// Run with `npm run quality:s1`.
import { expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, BLENDER_TRUTH, blenderInside, blenderMasks } from '../../src/reconstruction/blenderFixtures';
import { tightFrame } from '../../src/reconstruction/mask';
import { signedVolume } from '../../src/reconstruction/meshCheck';
import type { Frame } from '../../src/reconstruction/convention';
import type { FieldSmoothing } from '../../src/reconstruction/field';
import { runCandidate, runS1, runS2, validatedViews, type CandidateName } from './candidates';
import { surfaceError, topology, validity, viewSilhouette, volumeScores } from './metrics';
import { REPO_ROOT, alignment, readObj, referenceFile, referenceToModel, truthVolume } from './reference';

const OUT = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/task-Q3b/results-s1.json');
const BASELINES = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/results-baselines.json');
const RESOLUTIONS = [64, 128] as const;
const SAMPLES = 20000;
const SETTINGS: readonly { id: string; smoothing: FieldSmoothing }[] = [
  ...[0.008, 0.016, 0.024].map((radius) => ({ id: `physical ${radius}`, smoothing: { kind: 'physical', radius } as FieldSmoothing })),
  ...[0.5, 1, 1.5].map((radius) => ({ id: `voxels ${radius}`, smoothing: { kind: 'voxels', radius } as FieldSmoothing })),
];
function fnv1a(...arrays: ArrayBufferView[]): string {
  let h = 0x811c9dc5;
  for (const a of arrays) {
    const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]!; h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h.toString(16).padStart(8, '0');
}
const round = (_: string, v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : v === Infinity ? 'Infinity' : typeof v === 'number' && Number.isNaN(v) ? 'NaN' : v);
interface BaselineRow { shape: string; resolution: number; candidate: string; hashes: { occupancy: string; mesh: string } }

it('S1 on the six shapes', () => {
  const baseline = JSON.parse(readFileSync(BASELINES, 'utf8')) as { rows: BaselineRow[] };
  const base = (shape: string, resolution: number, candidate: string) => baseline.rows.find((r) => r.shape === shape && r.resolution === resolution && r.candidate === candidate)!;
  const rows: Record<string, unknown>[] = [];
  const hashCheck: { shape: string; resolution: number; candidate: string; unchanged: boolean }[] = [];
  for (const name of BLENDER_SHAPE_NAMES) {
    const data = BLENDER_SHAPES[name], truth = BLENDER_TRUTH[name];
    const masks = blenderMasks(name);
    const views = validatedViews(masks);
    const frames: Record<'front' | 'side' | 'top', Frame> = { front: tightFrame(masks.front), side: tightFrame(masks.side), top: tightFrame(masks.top) };
    const refBlender = readObj(referenceFile(name, existsSync))[0]!.mesh;
    for (const resolution of RESOLUTIONS) {
      for (const c of ['s0', 'blocks', 'smooth'] as CandidateName[]) {
        const r = runCandidate(c, views, resolution);
        const b = base(name, resolution, c);
        hashCheck.push({ shape: name, resolution, candidate: c, unchanged: fnv1a(r.occupancy) === b.hashes.occupancy && fnv1a(r.mesh.positions, r.mesh.indices) === b.hashes.mesh });
      }
      let align: ReturnType<typeof alignment> | null = null;
      let reference: ReturnType<typeof referenceToModel> | null = null;
      let truthOcc: Uint8Array | null = null;
      let truthVolumeModel = 0;
      for (const setting of SETTINGS) {
        const r = runS1(views, resolution, setting.smoothing);
        const s2 = runS2(views, resolution, setting.smoothing);
        if (!align) {
          align = alignment(data.window, data.imageSize, frames.front, frames.side, r.size);
          reference = referenceToModel(refBlender, align);
          const n = resolution;
          truthOcc = new Uint8Array(n ** 3);
          const zTop = align.zBottom + align.zh;
          for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
            truthOcc[(j * n + k) * n + i] = blenderInside(name, align.x0 + (i + 0.5) * (align.xw / n), align.y0 + (n - 1 - k + 0.5) * (align.yw / n), zTop - (n - 1 - j + 0.5) * (align.zh / n)) ? 1 : 0;
          }
          truthVolumeModel = truthVolume(truth) * (r.size.H / align.zh) ** 3;
        }
        const summary = (m: typeof r | typeof s2) => ({
          validity: validity(m.mesh),
          topology: (({ components, genus }) => ({ components, genus }))(topology(m.mesh)),
          surfaceNormalP95: surfaceError(m.mesh, reference!, SAMPLES).candidateToReference.normalAngleDeg.p95,
          outlineP95: Object.fromEntries((['front', 'side', 'top'] as const).map((v) => [v, viewSilhouette(m.mesh, masks[v], v, frames[v], m.size, resolution).displacementModel.p95])),
          volume: { ...volumeScores(m.occupancy, truthOcc!), meshVolumeRatio: signedVolume(m.mesh) / truthVolumeModel },
          cost: { wallMs: m.wallMs, typedArrayBytes: m.typedArrayBytes, triangles: m.mesh.triangleCount, vertices: m.mesh.vertexCount },
          hashes: { occupancy: fnv1a(m.occupancy), mesh: fnv1a(m.mesh.positions, m.mesh.indices) },
        });
        rows.push({ shape: name, resolution, setting: setting.id, sigmaVoxels: r.sigmas, sameOccupancyAsS2: fnv1a(r.occupancy) === fnv1a(s2.occupancy), s1: summary(r), s2: summary(s2) });
      }
    }
  }
  mkdirSync(resolve(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify({
    spec: 'reconstruction-quality', task: 'Q3b', when: new Date().toISOString(), resolutions: RESOLUTIONS, samplesPerDirection: SAMPLES,
    notes: [
      'S1 = reconstructSection (exponent 2) occupancy -> signedDistance3D -> gaussianSmooth (same field as S2) -> extractMarchingCubes. The s2 block of each row is the surface nets run on the same field, run again here.',
      'Same reference, metrics and settings as results-s2.json (Q3). Gates are not recomputed here; compare validity, topology and surface error per cell.',
    ],
    hashCheck: { allUnchanged: hashCheck.every((h) => h.unchanged), entries: hashCheck },
    rows,
  }, round, 1) + '\n');
  expect(hashCheck.every((h) => h.unchanged)).toBe(true);
  expect(rows.length).toBe(6 * 2 * SETTINGS.length);
  expect(rows.every((r) => (r as { sameOccupancyAsS2: boolean }).sameOccupancyAsS2)).toBe(true);
  // every S1 mesh passes the validity check (closed, manifold, consistently wound, finite, no degenerate triangles)
  for (const r of rows as unknown as { shape: string; resolution: number; setting: string; s1: { validity: { ok: boolean; manifold: boolean } }; s2: { validity: { ok: boolean } } }[]) {
    expect(r.s1.validity.ok, `${r.shape} ${r.resolution} ${r.setting}`).toBe(true);
  }
}, 1_800_000);
