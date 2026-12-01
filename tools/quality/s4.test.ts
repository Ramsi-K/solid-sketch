// Spec 6, Q5: the combined rounded pipeline (continuous rounded field + physical smoothing 0.016 + marching cubes), with and
// without local depth (separated runs only), on the four organic shapes at 64, 96 and 128. Same inputs, metrics and gates as
// the S3 run (s3.test.ts). Also: the Blocks, S0 and Smooth (distance) hashes at 64 and 128 against the Q1 baselines; the
// torso arm and body sections with local depth off and on; the arm-top notch profile; a generated body deeper than wide.
// Writes docs/kiro-workflows/reconstruction-quality/task-Q5/results-s4.json. Evaluation only; not part of `npm test`.
// Run with `npm run quality:s4`.
import { expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, BLENDER_TRUTH, blenderInside, blenderMasks, type BlenderShapeName } from '../../src/reconstruction/blenderFixtures';
import { renderShapes, rect, tightFrame, validateMask } from '../../src/reconstruction/mask';
import { signedVolume } from '../../src/reconstruction/meshCheck';
import { validateViews } from '../../src/reconstruction/views';
import { reconstructRound, COMBINED_SMOOTHING } from '../../src/reconstruction/roundField';
import type { Frame } from '../../src/reconstruction/convention';
import { PEAK_BUDGET_BYTES, LIMITS } from '../../src/reconstruction/limits';
import { runCandidate, runS4, validatedViews, type CandidateName } from './candidates';
import {
  TORSO_ARM_FRACTIONS, axisAlignedShare, sliceLoops, surfaceError, thinWidths, topology, torsoArmSelect, validity, viewSilhouette, volumeScores,
} from './metrics';
import { REPO_ROOT, alignment, exactOccupancy, readObj, referenceFile, referenceToModel, truthVolume } from './reference';
const OUT = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/task-Q5/results-s4.json');
const S3_RESULTS = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/task-Q4/results-s3.json');
const BASELINES = resolve(REPO_ROOT, 'docs/kiro-workflows/reconstruction-quality/results-baselines.json');
const RESOLUTIONS = [64, 96, 128] as const;
const ORGANIC = ['torso', 'head', 'bottle', 'mug'] as const satisfies readonly BlenderShapeName[];
const SAMPLES = 20000;
const OUTLINE_P95_LIMIT = 0.008;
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
const sections = (mesh: Parameters<typeof sliceLoops>[0], fractions: readonly number[]) => {
  let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    y0 = Math.min(y0, mesh.positions[i + 1]!); y1 = Math.max(y1, mesh.positions[i + 1]!);
    x0 = Math.min(x0, mesh.positions[i]!); x1 = Math.max(x1, mesh.positions[i]!);
  }
  const hw = (x1 - x0) / 2;
  return fractions.map((f) => {
    const loops = sliceLoops(mesh, y0 + f * (y1 - y0));
    const arms = loops.filter((l) => torsoArmSelect(l, hw)), body = loops.filter((l) => !torsoArmSelect(l, hw));
    return {
      heightFraction: f,
      arms: arms.map((l) => ({ cx: l.cx, extentX: l.extentX, extentZ: l.extentZ })),
      body: body.map((l) => ({ cx: l.cx, extentX: l.extentX, extentZ: l.extentZ })),
    };
  });
};
it('S4 combined pipeline on the four organic shapes', () => {
  const s3 = JSON.parse(readFileSync(S3_RESULTS, 'utf8')) as { rows: { shape: string; resolution: number; setting: string; surfaceError: { candidateToReference: { normalAngleDeg: { p95: number } } }; volume: { excessPct: number; missingPct: number }; cost: { wallMs: number; triangles: number } }[] };
  const s3Row = (shape: string, resolution: number) => s3.rows.find((r) => r.shape === shape && r.resolution === resolution && r.setting === 'physical 0.016');
  const baseline = JSON.parse(readFileSync(BASELINES, 'utf8')) as { rows: BaselineRow[] };
  const base = (shape: string, resolution: number, candidate: string) => baseline.rows.find((r) => r.shape === shape && r.resolution === resolution && r.candidate === candidate)!;
  const rows: Record<string, unknown>[] = [];
  const hashCheck: { shape: string; resolution: number; candidate: string; unchanged: boolean }[] = [];
  const cells: { key: string; resolution: number; localDepth: boolean; shape: string; normalP95: number; s0NormalP95: number; ok: Record<string, boolean> }[] = [];
  // Blocks, S0 and Smooth (distance): same hashes as Q1, all six shapes at 64 and 128
  for (const name of BLENDER_SHAPE_NAMES) {
    const views = validatedViews(blenderMasks(name));
    for (const resolution of [64, 128]) for (const c of ['s0', 'blocks', 'smooth'] as CandidateName[]) {
      const r = runCandidate(c, views, resolution), b = base(name, resolution, c);
      hashCheck.push({ shape: name, resolution, candidate: c, unchanged: fnv1a(r.occupancy) === b.hashes.occupancy && fnv1a(r.mesh.positions, r.mesh.indices) === b.hashes.mesh });
    }
  }
  const torsoSections: Record<string, unknown> = {};
  for (const name of ORGANIC) {
    const data = BLENDER_SHAPES[name], truth = BLENDER_TRUTH[name];
    const masks = blenderMasks(name);
    const views = validatedViews(masks);
    const frames: Record<'front' | 'side' | 'top', Frame> = { front: tightFrame(masks.front), side: tightFrame(masks.side), top: tightFrame(masks.top) };
    const refBlender = readObj(referenceFile(name, existsSync))[0]!.mesh;
    let sizeOnce: ReturnType<typeof alignment> | null = null;
    for (const resolution of RESOLUTIONS) {
      for (const localDepth of [false, true]) {
        const r = runS4(views, resolution, localDepth);
        const size = r.size;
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
        const sil = Object.fromEntries((['front', 'side', 'top'] as const).map((v) => [v, viewSilhouette(r.mesh, masks[v], v, frames[v], r.size, resolution)]));
        const thin = name === 'torso' ? { part: 'torso arms', heights: thinWidths(r.mesh, TORSO_ARM_FRACTIONS, torsoArmSelect), reference: thinWidths(reference, TORSO_ARM_FRACTIONS, torsoArmSelect) } : null;
        const surf = surfaceError(r.mesh, reference, SAMPLES);
        const topo = topology(r.mesh), valid = validity(r.mesh);
        const volume = { ...volumeScores(r.occupancy, truthOcc), meshVolumeRatio: signedVolume(r.mesh) / truthVolumeModel };
        // S0 gate reference: the Q1 row at this resolution; 96 has none, so S0 is run here (same code as Q1).
        const s0Run = resolution === 96 ? runCandidate('s0', views, 96) : null;
        const s0Base = resolution === 96 ? null : base(name, resolution, 's0');
        let s0 = s0Base ? { missing: s0Base.volume.missingPct, normal: s0Base.surfaceError.candidateToReference.normalAngleDeg.p95, components: s0Base.topology.components, genus: s0Base.topology.genus, arm: s0Base.thinParts?.heights.map((h) => h.minWidth) ?? null } : null;
        if (!s0 && s0Run) {
          const t0 = topology(s0Run.mesh);
          s0 = {
            missing: volumeScores(s0Run.occupancy, truthOcc).missingPct, normal: surfaceError(s0Run.mesh, reference, SAMPLES).candidateToReference.normalAngleDeg.p95,
            components: t0.components, genus: t0.genus, arm: name === 'torso' ? thinWidths(s0Run.mesh, TORSO_ARM_FRACTIONS, torsoArmSelect).map((h) => h.minWidth) : null,
          };
        }
        const voxel = size.H / resolution;
        const ok = {
          validity: valid.ok,
          outline: (['front', 'side', 'top'] as const).every((v) => sil[v]!.displacementModel.p95 <= OUTLINE_P95_LIMIT),
          topology: topo.components === s0!.components && topo.genus === s0!.genus,
          thinParts: thin === null || s0!.arm === null ? true : thin.heights.every((h, idx) => h.minWidth >= s0!.arm![idx]! - voxel),
          volume: volume.missingPct <= s0!.missing + 1,
        };
        const normalP95 = surf.candidateToReference.normalAngleDeg.p95;
        cells.push({ key: `${resolution}|${localDepth}`, resolution, localDepth, shape: name, normalP95, s0NormalP95: s0!.normal, ok });
        if (name === 'torso') {
          torsoSections[`${resolution}|localDepth ${localDepth ? 'on' : 'off'}`] = {
            armAndBodySections: sections(r.mesh, [0.251, 0.301, 0.351, 0.451, 0.551, 0.751]),
          };
        }
        const s3r = s3Row(name, resolution);
        rows.push({
          shape: name, resolution, candidate: 's4', localDepth, sigmaVoxels: r.sigmas,
          s3SurfaceNets0016: s3r ? { normalP95: s3r.surfaceError.candidateToReference.normalAngleDeg.p95, excessPct: s3r.volume.excessPct, missingPct: s3r.volume.missingPct, triangles: s3r.cost.triangles } : null,
          s0Gate: s0,
          volume, volumeExact: volumeScores(r.occupancy, exactOcc), surfaceError: surf, silhouette: sil,
          topology: { components: topo.components, genus: topo.genus }, thinParts: thin, validity: valid, gateChecks: ok,
          axisAlignedShareDiagnostic: axisAlignedShare(r.mesh),
          cost: { wallMs: r.wallMs, appTypedArrayBytes: r.appTypedArrayBytes, typedArrayBytesWithScoringOccupancy: r.typedArrayBytes, triangles: r.mesh.triangleCount, withinTriangleCap: r.mesh.triangleCount <= LIMITS.maxTriangles, withinPeakBudget: r.typedArrayBytes < PEAK_BUDGET_BYTES },
          hashes: { occupancy: fnv1a(r.occupancy), mesh: fnv1a(r.mesh.positions, r.mesh.indices) },
        });
      }
    }
  }
  // Torso arm-top profile: arm loop depth (extentZ) at heights across the shoulder, local depth off and on, at 128.
  const tm = blenderMasks('torso'), tv = validatedViews(tm);
  const notch: Record<string, { h: number; armExtentZ: number | null; bodyExtentZ: number | null }[]> = {};
  for (const localDepth of [false, true]) {
    const mesh = reconstructRound(tv, { dims: { nx: 128, ny: 128, nz: 128 }, smoothing: COMBINED_SMOOTHING, extractor: 'mc', localDepth }).mesh;
    const out: { h: number; armExtentZ: number | null; bodyExtentZ: number | null }[] = [];
    for (let i = 0; i < 41; i++) {
      const f = 0.2 + i * 0.0075 + 0.0003;
      const s = sections(mesh, [f])[0]!;
      out.push({ h: f, armExtentZ: s.arms.length ? Math.max(...s.arms.map((a) => a.extentZ)) : null, bodyExtentZ: s.body.length ? Math.max(...s.body.map((a) => a.extentZ)) : null });
    }
    notch[localDepth ? 'on' : 'off'] = out;
  }
  // Generated body deeper than wide with separate arms (same figure as roundField.test.ts), at 128
  const figFront = renderShapes(120, 100, [rect(40, 0, 80, 100), rect(0, 20, 120, 30), rect(0, 30, 30, 70), rect(90, 30, 120, 70)]);
  const full = (w: number, h: number) => validateMask({ width: w, height: h, data: new Uint8Array(w * h).fill(1) });
  const fig = validateViews({ front: figFront, side: { camera: 'left', mask: full(80, 100) }, top: full(120, 80) });
  const generated: Record<string, unknown> = {};
  for (const localDepth of [false, true]) {
    const r = reconstructRound(fig, { dims: { nx: 128, ny: 128, nz: 128 }, smoothing: COMBINED_SMOOTHING, extractor: 'mc', localDepth });
    generated[localDepth ? 'on' : 'off'] = { size: r.size, sections: sections(r.mesh, [0.451, 0.551]) };
  }
  const gates = [...new Set(cells.map((c) => c.key))].map((key) => {
    const cs = cells.filter((c) => c.key === key);
    const failing = (k: string) => cs.filter((c) => !c.ok[k]).map((c) => c.shape);
    const lower = cs.filter((c) => c.normalP95 < c.s0NormalP95).map((c) => c.shape);
    return {
      resolution: cs[0]!.resolution, localDepth: cs[0]!.localDepth,
      validityFailures: failing('validity'), outlineFailures: failing('outline'), topologyFailures: failing('topology'), thinPartFailures: failing('thinParts'), volumeFailures: failing('volume'),
      lowerNormalErrorThanS0: lower, surfaceGatePass: lower.length >= 3,
      allComputedGatesPass: ['validity', 'outline', 'topology', 'thinParts', 'volume'].every((k) => failing(k).length === 0) && lower.length >= 3,
    };
  });
  mkdirSync(resolve(OUT, '..'), { recursive: true });
  writeFileSync(OUT, JSON.stringify({
    spec: 'reconstruction-quality', task: 'Q5', when: new Date().toISOString(), resolutions: RESOLUTIONS, samplesPerDirection: SAMPLES,
    notes: [
      'S4 = roundField (exponent 2) + physical Gaussian smoothing 0.016 + marching cubes, localDepth false and true (separated runs only; the main body run keeps its depth). Same inputs, metrics and gates as results-s3.json (Q4). Gates are computed for the four organic shapes.',
      'S0 reference at 64 and 128 comes from results-baselines.json; at 96 S0 is run here with the same code (runCandidate s0).',
      's3SurfaceNets0016 is the Q4 row (S3, physical 0.016, surface nets) for comparison; absent at 96 (not run in Q4).',
      'cost.wallMs is one run per cell, measured with nothing else deliberately running; appTypedArrayBytes counts the padded field, the three view tables, marching cubes case bytes and edge table, and the mesh arrays (an accounting of the large arrays, not a process measurement).',
      'The visual gate is Ramsi\'s. Mechanical shapes stay on the unchanged strict path; their hashes are in hashCheck.',
    ],
    hashCheck: { allUnchanged: hashCheck.every((h) => h.unchanged), entries: hashCheck },
    gates, rows, torsoSections, torsoArmTopProfile128: notch, generatedDeepBody128: generated,
  }, round, 1) + '\n');
  expect(hashCheck.every((h) => h.unchanged)).toBe(true);
  expect(rows.length).toBe(4 * RESOLUTIONS.length * 2);
}, 1_800_000);
