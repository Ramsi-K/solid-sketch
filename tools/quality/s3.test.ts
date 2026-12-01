// Spec 6, Q4: S3 run (continuous rounded field, strict hull intersection, optional light smoothing, existing surface
// nets) on the six Blender shapes at 64 and 128, with no smoothing and the six S2 smoothing settings. Same inputs, metrics
// and gates as the S2 run (s2.test.ts); each row also lists the S2 value of the same setting for comparison.
// Writes docs/kiro-workflows/reconstruction-quality/task-Q4/results-s3.json. Evaluation only; not part of `npm test`.
// Run with `npm run quality:s3`.
import { expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, BLENDER_TRUTH, blenderInside, blenderMasks, type BlenderShapeName } from '../../src/reconstruction/blenderFixtures';
import { tightFrame } from '../../src/reconstruction/mask';
import { signedVolume } from '../../src/reconstruction/meshCheck';
import type { Frame } from '../../src/reconstruction/convention';
import type { FieldSmoothing } from '../../src/reconstruction/field';
import { runCandidate, runS3, validatedViews, type CandidateName } from './candidates';
import {
  CHAIR_LEG_FRACTIONS, TORSO_ARM_FRACTIONS, axisAlignedShare, surfaceError, thinWidths, topology, torsoArmSelect, validity, viewSilhouette, volumeScores,
} from './metrics';
import { REPO_ROOT, alignment, exactOccupancy, readObj, referenceFile, referenceToModel, truthVolume } from './reference';

const OUT = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/task-Q4/results-s3.json');
const S2_RESULTS = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/task-Q3/results-s2.json');
const BASELINES = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/results-baselines.json');
const RESOLUTIONS = [64, 128] as const;
const ORGANIC = new Set<BlenderShapeName>(['torso', 'head', 'bottle', 'mug']);
const SAMPLES = 20000;
const OUTLINE_P95_LIMIT = 0.008; // R7.1, model units; the value is an open point for Ramsi at checkpoint Q
const SETTINGS: readonly { id: string; smoothing: FieldSmoothing | null }[] = [
  { id: 'none', smoothing: null },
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

interface BaselineRow {
  shape: string; resolution: number; candidate: string;
  volume: { missingPct: number };
  surfaceError: { candidateToReference: { normalAngleDeg: { p95: number } } };
  topology: { components: number; genus: number };
  thinParts: { heights: { minWidth: number }[] } | null;
  hashes: { occupancy: string; mesh: string };
}

it('S3 on the six shapes', () => {
  const s2 = JSON.parse(readFileSync(S2_RESULTS, 'utf8')) as { rows: { shape: string; resolution: number; setting: string; surfaceError: { candidateToReference: { normalAngleDeg: { p95: number } } }; axisAlignedShareDiagnostic: unknown; volume: { missingPct: number }; topology: { components: number; genus: number }; validity: { ok: boolean } }[] };
  const s2Row = (shape: string, resolution: number, setting: string) => s2.rows.find((r) => r.shape === shape && r.resolution === resolution && r.setting === setting);
  const baseline = JSON.parse(readFileSync(BASELINES, 'utf8')) as { rows: BaselineRow[] };
  const base = (shape: string, resolution: number, candidate: string) => baseline.rows.find((r) => r.shape === shape && r.resolution === resolution && r.candidate === candidate)!;
  const rows: Record<string, unknown>[] = [];
  const hashCheck: { shape: string; resolution: number; candidate: string; unchanged: boolean }[] = [];
  const perCell: Record<string, { setting: string; resolution: number; shape: string; normalP95: number; s0NormalP95: number; ok: Record<string, boolean>; outlineMaxVoxels: number }[]> = {};

  for (const name of BLENDER_SHAPE_NAMES) {
    const data = BLENDER_SHAPES[name], truth = BLENDER_TRUTH[name];
    const masks = blenderMasks(name);
    const views = validatedViews(masks);
    const frames: Record<'front' | 'side' | 'top', Frame> = { front: tightFrame(masks.front), side: tightFrame(masks.side), top: tightFrame(masks.top) };
    const refBlender = readObj(referenceFile(name, existsSync))[0]!.mesh;
    let sizeOnce: ReturnType<typeof alignment> | null = null;
    for (const resolution of RESOLUTIONS) {
      // existing candidates: hashes must equal the Q1 hashes (the surface nets were moved into a function)
      for (const c of ['s0', 'blocks', 'smooth'] as CandidateName[]) {
        const r = runCandidate(c, views, resolution);
        const b = base(name, resolution, c);
        hashCheck.push({ shape: name, resolution, candidate: c, unchanged: fnv1a(r.occupancy) === b.hashes.occupancy && fnv1a(r.mesh.positions, r.mesh.indices) === b.hashes.mesh });
      }
      const probe = runS3(views, resolution, SETTINGS[0]!.smoothing);
      const size = probe.size;
      const align = (sizeOnce ??= alignment(data.window, data.imageSize, frames.front, frames.side, size));
      const reference = referenceToModel(refBlender, align);
      const n = resolution;
      const truthOcc = new Uint8Array(n ** 3);
      const zTop = align.zBottom + align.zh;
      for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
        truthOcc[(j * n + k) * n + i] = blenderInside(name, align.x0 + (i + 0.5) * (align.xw / n), align.y0 + (n - 1 - k + 0.5) * (align.yw / n), zTop - (n - 1 - j + 0.5) * (align.zh / n)) ? 1 : 0;
      }
      const exactOcc = exactOccupancy(refBlender, align, n);
      const truthVolumeModel = truthVolume(truth) * (size.H / align.zh) ** 3;
      const s0 = base(name, resolution, 's0');
      for (const setting of SETTINGS) {
        const r = setting === SETTINGS[0] ? probe : runS3(views, resolution, setting.smoothing);
        const sil = Object.fromEntries((['front', 'side', 'top'] as const).map((v) => [v, viewSilhouette(r.mesh, masks[v], v, frames[v], r.size, resolution)]));
        const thin = name === 'chair' ? { part: 'chair legs', heights: thinWidths(r.mesh, CHAIR_LEG_FRACTIONS), reference: thinWidths(reference, CHAIR_LEG_FRACTIONS) }
          : name === 'torso' ? { part: 'torso arms', heights: thinWidths(r.mesh, TORSO_ARM_FRACTIONS, torsoArmSelect), reference: thinWidths(reference, TORSO_ARM_FRACTIONS, torsoArmSelect) }
          : null;
        const surf = surfaceError(r.mesh, reference, SAMPLES);
        const topo = topology(r.mesh);
        const valid = validity(r.mesh);
        const volume = { ...volumeScores(r.occupancy, truthOcc), meshVolumeRatio: signedVolume(r.mesh) / truthVolumeModel };
        const voxel = size.H / resolution;
        const ok = {
          validity: valid.ok,
          outline: (['front', 'side', 'top'] as const).every((v) => sil[v]!.displacementModel.p95 <= OUTLINE_P95_LIMIT),
          topology: topo.components === s0.topology.components && topo.genus === s0.topology.genus,
          thinParts: thin === null || name !== 'torso' ? true : thin.heights.every((h, idx) => h.minWidth >= s0.thinParts!.heights[idx]!.minWidth - voxel),
          volume: volume.missingPct <= s0.volume.missingPct + 1,
        };
        const normalP95 = surf.candidateToReference.normalAngleDeg.p95;
        (perCell[`${setting.id}@${resolution}`] ??= []).push({
          setting: setting.id, resolution, shape: name, normalP95, s0NormalP95: s0.surfaceError.candidateToReference.normalAngleDeg.p95, ok,
          outlineMaxVoxels: Math.max(...(['front', 'side', 'top'] as const).map((v) => sil[v]!.displacementVoxels.max)),
        });
        rows.push({
          shape: name, group: ORGANIC.has(name) ? 'organic' : 'mechanical (diagnostic)', resolution, candidate: 's3', setting: setting.id,
          sigmaVoxels: r.sigmas,
          s2SameSetting: (() => { const o = s2Row(name, resolution, setting.id); return o ? { normalP95: o.surfaceError.candidateToReference.normalAngleDeg.p95, missingPct: o.volume.missingPct, components: o.topology.components, genus: o.topology.genus, validity: o.validity.ok, axisAlignedShare: o.axisAlignedShareDiagnostic } : null; })(),
          volume, volumeExact: volumeScores(r.occupancy, exactOcc),
          surfaceError: surf, silhouette: sil,
          topology: { components: topo.components, genus: topo.genus, perComponent: topo.perComponent.slice(0, 8) },
          thinParts: thin, validity: valid, gateChecks: ok,
          axisAlignedShareDiagnostic: axisAlignedShare(r.mesh),
          cost: { wallMs: r.wallMs, typedArrayBytes: r.typedArrayBytes, triangles: r.mesh.triangleCount },
          hashes: { occupancy: fnv1a(r.occupancy), mesh: fnv1a(r.mesh.positions, r.mesh.indices) },
        });
      }
    }
  }
  // Gates per setting and resolution, organic shapes only (R7.1). Visual judgment is Ramsi's and is not computed.
  const gates = Object.entries(perCell).map(([key, cells]) => {
    const organic = cells.filter((c) => ORGANIC.has(c.shape as BlenderShapeName));
    const lowerNormal = organic.filter((c) => c.normalP95 < c.s0NormalP95).map((c) => c.shape);
    const failing = (k: string) => organic.filter((c) => !c.ok[k]).map((c) => c.shape);
    return {
      key, setting: cells[0]!.setting, resolution: cells[0]!.resolution,
      validityFailures: failing('validity'), outlineFailures: failing('outline'), topologyFailures: failing('topology'),
      thinPartFailures: failing('thinParts'), volumeFailures: failing('volume'),
      lowerNormalErrorThanS0: lowerNormal, surfaceGatePass: lowerNormal.length >= 3,
      allComputedGatesPass: ['validity', 'outline', 'topology', 'thinParts', 'volume'].every((k) => failing(k).length === 0) && lowerNormal.length >= 3,
    };
  });
  mkdirSync(resolve(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify({
    spec: 'reconstruction-quality', task: 'Q4', when: new Date().toISOString(), resolutions: RESOLUTIONS, samplesPerDirection: SAMPLES,
    notes: [
      'S3 = roundField (exponent 2): sub-pixel run extents from the per-view signed distance, superellipse test as a signed distance estimate, maximum with the strict hull field, optional gaussianSmooth, extractSurfaceNets (the extractor of S2, task Q3). Same inputs and metrics as results-baselines.json (Q1). Setting none = no field smoothing.',
      's2SameSetting is the S2 row of results-s2.json with the same setting id (absent for none). The rounded shape is an assumption, separate from the strict hull.',
      'physical: sigma_axis = radius / spacing_axis (radius 0.008, 0.016, 0.024 at height 1). voxels: sigma = radius voxels on every axis (0.5, 1, 1.5). Both are listed with their sigmas in voxels (sigmaVoxels).',
      'Gates (R7.1) are computed for the organic shapes only against the Q1 S0 rows: validity, outline p95 <= 0.008 model units in every view, same components and genus, torso arm width >= S0 - one voxel, missing volume <= S0 + 1 point, lower normal-angle p95 (candidate to reference) on at least three of four. The visual gate is Ramsi\'s.',
      'Mechanical shapes (crate, chair) are diagnostics here. Their strict Blocks hashes are in hashCheck.',
      'Axis-aligned share is a diagnostic and decides nothing.',
    ],
    hashCheck: { allUnchanged: hashCheck.every((h) => h.unchanged), entries: hashCheck },
    gates, rows,
  }, round, 1) + '\n');
  expect(hashCheck.every((h) => h.unchanged)).toBe(true);
  expect(rows.length).toBe(6 * 2 * SETTINGS.length);
}, 1_800_000);
