// Spec 6, Q1: baseline run. S0, strict Blocks and Smooth (distance) on the six Blender shapes at 64 and 128.
// Writes docs/kiro-workflows/reconstruction-quality/results-baselines.json. Evaluation only: nothing here
// feeds the reconstruction. Not part of `npm test`; run with `npm run quality:baselines`.
import { expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, BLENDER_TRUTH, blenderInside, blenderMasks, type BlenderShapeName } from '../../src/reconstruction/blenderFixtures';
import { tightFrame } from '../../src/reconstruction/mask';
import { signedVolume } from '../../src/reconstruction/meshCheck';
import type { Frame } from '../../src/reconstruction/convention';
import { CANDIDATE_LABEL, runCandidate, validatedViews, type CandidateName, type CandidateResult } from './candidates';
import {
  CHAIR_LEG_FRACTIONS, TORSO_ARM_FRACTIONS, axisAlignedShare, surfaceError, thinWidths, topology, torsoArmSelect, validity, viewSilhouette, volumeScores,
} from './metrics';
import { REPO_ROOT, alignment, castColumns, closednessOfPositions, exactOccupancy, readObj, referenceFile, referenceToModel, truthAgreement, truthVolume } from './reference';

const OUT = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/results-baselines.json');
const RESOLUTIONS = [64, 128] as const;
const CANDIDATES: readonly CandidateName[] = ['s0', 'blocks', 'smooth'];
const ORGANIC = new Set<BlenderShapeName>(['torso', 'head', 'bottle', 'mug']);
const SAMPLES = 20000;

function fnv1a(...arrays: ArrayBufferView[]): string {
  let h = 0x811c9dc5;
  for (const a of arrays) {
    const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]!; h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h.toString(16).padStart(8, '0');
}
const round = (_: string, v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : v === Infinity ? 'Infinity' : typeof v === 'number' && Number.isNaN(v) ? 'NaN' : v);

it('baseline candidates on the six shapes', () => {
  const unionReport = JSON.parse(readFileSync(resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/task-Q1/reference-union-report.json'), 'utf8'));
  const references: Record<string, unknown> = {};
  const rows: Record<string, unknown>[] = [];
  for (const name of BLENDER_SHAPE_NAMES) {
    const data = BLENDER_SHAPES[name], truth = BLENDER_TRUTH[name];
    const masks = blenderMasks(name);
    const views = validatedViews(masks);
    const frames: Record<'front' | 'side' | 'top', Frame> = { front: tightFrame(masks.front), side: tightFrame(masks.side), top: tightFrame(masks.top) };

    // ---- reference: original check, the surface used, and agreement with the truth intervals
    const file = referenceFile(name, existsSync);
    const refPart = readObj(file);
    expect(refPart.length).toBe(1);
    const refBlender = refPart[0]!.mesh;
    const closed = closednessOfPositions(refBlender);
    const cast = truthAgreement(castColumns(refBlender, truth), truth);
    const original = readObj(`docs/fixtures/blender-${name}-model.obj`);
    references[name] = {
      file, kind: file.endsWith('-union.obj') ? 'exact union of the parts' : 'original (single closed part)',
      originalParts: original.map((p) => ({ name: p.name, ...closednessOfPositions(p.mesh) })),
      originalPartsOverlap: unionReport.shapes[name].overlapping,
      reference: { triangles: refBlender.triangleCount, ...closed },
      truthAgreement: cast,
      blenderVolumeUnits3: unionReport.shapes[name].union?.volume ?? unionReport.shapes[name].sumPartVolume,
      truthVolumeUnits3: truthVolume(truth),
    };

    let sizeOnce: ReturnType<typeof alignment> | null = null;
    for (const resolution of RESOLUTIONS) {
      const results: CandidateResult[] = CANDIDATES.map((c) => runCandidate(c, views, resolution));
      const size = results[0]!.size;
      const align = (sizeOnce ??= alignment(data.window, data.imageSize, frames.front, frames.side, size));
      const reference = referenceToModel(refBlender, align);
      expect(signedVolume(reference)).toBeGreaterThan(0);
      // truth occupancy at the voxel centers of this grid
      const n = resolution;
      const truthOcc = new Uint8Array(n ** 3);
      const zTop = align.zBottom + align.zh;
      for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
        truthOcc[(j * n + k) * n + i] = blenderInside(name, align.x0 + (i + 0.5) * (align.xw / n), align.y0 + (n - 1 - k + 0.5) * (align.yw / n), zTop - (n - 1 - j + 0.5) * (align.zh / n)) ? 1 : 0;
      }
      const exactOcc = exactOccupancy(refBlender, align, n);
      const scale = size.H / align.zh;
      const truthVolumeModel = truthVolume(truth) * scale ** 3;
      for (const r of results) {
        const sil = Object.fromEntries((['front', 'side', 'top'] as const).map((v) => [v, viewSilhouette(r.mesh, masks[v], v, frames[v], r.size, resolution)]));
        const thin = name === 'chair' ? { part: 'chair legs', heights: thinWidths(r.mesh, CHAIR_LEG_FRACTIONS), reference: thinWidths(reference, CHAIR_LEG_FRACTIONS) }
          : name === 'torso' ? { part: 'torso arms', heights: thinWidths(r.mesh, TORSO_ARM_FRACTIONS, torsoArmSelect), reference: thinWidths(reference, TORSO_ARM_FRACTIONS, torsoArmSelect) }
          : null;
        const surf = surfaceError(r.mesh, reference, SAMPLES);
        const topo = topology(r.mesh);
        rows.push({
          shape: name, group: ORGANIC.has(name) ? 'organic' : 'mechanical', resolution, candidate: r.name, label: CANDIDATE_LABEL[r.name],
          volume: { ...volumeScores(r.occupancy, truthOcc), meshVolumeRatio: signedVolume(r.mesh) / truthVolumeModel },
          volumeExact: volumeScores(r.occupancy, exactOcc),
          surfaceError: surf,
          silhouette: sil,
          topology: { components: topo.components, genus: topo.genus, perComponent: topo.perComponent.slice(0, 8) },
          thinParts: thin,
          validity: validity(r.mesh),
          axisAlignedShareDiagnostic: axisAlignedShare(r.mesh),
          cost: { wallMs: r.wallMs, typedArrayBytes: r.typedArrayBytes, triangles: r.mesh.triangleCount },
          hashes: { occupancy: fnv1a(r.occupancy), mesh: fnv1a(r.mesh.positions, r.mesh.indices) },
        });
      }
    }
  }
  // repeat one candidate to record determinism
  const masks = blenderMasks('torso');
  const v = validatedViews(masks);
  const a = runCandidate('s0', v, 64), b = runCandidate('s0', v, 64);
  expect(fnv1a(a.mesh.positions, a.mesh.indices)).toBe(fnv1a(b.mesh.positions, b.mesh.indices));
  mkdirSync(resolve(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify({
    spec: 'reconstruction-quality', task: 'Q1', when: new Date().toISOString(), resolutions: RESOLUTIONS, samplesPerDirection: SAMPLES,
    notes: [
      'Inputs: the six Blender shapes at the full 1024 x 1024 mask size, tight frames, height 1, cubic grids.',
      'Volume scores use the 256-column truth intervals sampled at the voxel centers (nearest column). They cannot resolve features smaller than one raster column (about 0.0013 of the window).',
      'volumeExact scores the same occupancy against casts through the reference surface at the voxel centers. It has no raster limit. At 128 the voxel centers fall on the boundaries of the 256 truth columns, so the nearest-column lookup picks a side by rounding; the two scores can differ there (see coder notes).',
      'Volume scores describe the occupancy (S0: rounded occupancy before smoothing; smooth: field < 0), the surface error and silhouette numbers describe the mesh.',
      'Surface error: points uniform by area, distance to the nearest reference triangle, angle between face normals (nearest triangle, not interpolated). Samples are seeded.',
      'typedArrayBytes is an accounting of the large typed arrays (see candidates.ts), not a process measurement. wallMs is one run on this machine.',
      'Axis-aligned share is a diagnostic and decides nothing.',
      'The improvement gates (R7.1) apply to the organic shapes with Rounded shapes on (S0 and later candidates). On crate and chair only the strict Blocks hashes matter; their S0 rows are diagnostics.',
    ],
    references, rows,
  }, round, 1) + '\n');
  const summary = rows.map((r) => r as { shape: string; resolution: number; candidate: string; volume: { iou: number } });
  expect(summary.length).toBe(6 * 2 * 3);
}, 1_800_000);
