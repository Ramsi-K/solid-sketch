// Spec 6, Q2 (S1, S2, S3 added in Q4): writes the meshes the dev render page draws. Evaluation only: nothing here feeds the reconstruction.
// Output (git-ignored): scratch/quality-renders/<shape>-<resolution>.json (manifest) and *.bin (one mesh each).
// Not part of `npm test`; run with `npm run quality:render-data`, then `npm run quality:sheets`.
import { expect, it } from 'vitest';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BLENDER_SHAPES, BLENDER_SHAPE_NAMES, blenderMasks } from '../../src/reconstruction/blenderFixtures';
import { tightFrame } from '../../src/reconstruction/mask';
import type { Mesh } from '../../src/reconstruction/mesh';
import type { FieldSmoothing } from '../../src/reconstruction/field';
import { CANDIDATE_LABEL, runCandidate, runS1, runS2, runS3, validatedViews, type CandidateName } from './candidates';
import { REPO_ROOT, alignment, readObj, referenceFile, referenceToModel } from './reference';

const OUT = resolve(REPO_ROOT, 'scratch/quality-renders');
const RESOLUTIONS = [64, 128] as const;
const CANDIDATES: readonly CandidateName[] = ['s0', 'blocks', 'smooth'];
/** The field smoothing shown for S1, S2 and the smoothed S3: physical radius 0.016 at height 1 (the Q3 middle setting). */
const SHOWN: FieldSmoothing = { kind: 'physical', radius: 0.016 };
const SHOWN_NOTE = 'physical 0.016';

/** [u32 vertexCount][u32 indexCount][f32 positions][u32 indices], little endian (the platform's order on every supported machine). */
function pack(mesh: Mesh): Uint8Array {
  const out = new Uint8Array(8 + mesh.positions.byteLength + mesh.indices.byteLength);
  const head = new Uint32Array(out.buffer, 0, 2);
  head[0] = mesh.vertexCount; head[1] = mesh.indices.length;
  out.set(new Uint8Array(mesh.positions.buffer, mesh.positions.byteOffset, mesh.positions.byteLength), 8);
  out.set(new Uint8Array(mesh.indices.buffer, mesh.indices.byteOffset, mesh.indices.byteLength), 8 + mesh.positions.byteLength);
  return out;
}

it('writes render data for every shape, resolution and candidate', () => {
  mkdirSync(OUT, { recursive: true });
  let sheets = 0;
  for (const name of BLENDER_SHAPE_NAMES) {
    const data = BLENDER_SHAPES[name];
    const masks = blenderMasks(name);
    const views = validatedViews(masks);
    const frames = { front: tightFrame(masks.front), side: tightFrame(masks.side) };
    const refFile = referenceFile(name, existsSync);
    const refBlender = readObj(refFile)[0]!.mesh;
    for (const resolution of RESOLUTIONS) {
      const results = CANDIDATES.map((c) => runCandidate(c, views, resolution));
      const extra = [
        { key: 's1', label: `S1 marching cubes, ${SHOWN_NOTE}`, mesh: runS1(views, resolution, SHOWN).mesh },
        { key: 's2', label: `S2 distance field, ${SHOWN_NOTE}`, mesh: runS2(views, resolution, SHOWN).mesh },
        { key: 's3', label: 'S3 continuous round field, no smoothing', mesh: runS3(views, resolution, null).mesh },
        { key: 's3smooth', label: `S3 continuous round field, ${SHOWN_NOTE}`, mesh: runS3(views, resolution, SHOWN).mesh },
      ];
      const size = results[0]!.size;
      const reference = referenceToModel(refBlender, alignment(data.window, data.imageSize, frames.front, frames.side, size));
      const tiles = [{ key: 'reference', label: 'Reference surface', note: refFile.replace(/^docs\/fixtures\//, ''), mesh: reference },
        ...results.map((r) => ({ key: r.name, label: CANDIDATE_LABEL[r.name], note: '', mesh: r.mesh })),
        ...extra.map((e) => ({ ...e, note: '' }))];
      for (const t of tiles) writeFileSync(resolve(OUT, `${name}-${resolution}-${t.key}.bin`), pack(t.mesh));
      writeFileSync(resolve(OUT, `${name}-${resolution}.json`), JSON.stringify({
        shape: name, resolution, size,
        tiles: tiles.map((t) => ({ key: t.key, label: t.label, note: t.note, file: `${name}-${resolution}-${t.key}.bin`, triangles: t.mesh.triangleCount })),
      }, null, 1));
      sheets++;
    }
  }
  expect(sheets).toBe(BLENDER_SHAPE_NAMES.length * RESOLUTIONS.length);
}, 1_800_000);
