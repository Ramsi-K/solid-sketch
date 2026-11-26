import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { LINES_PER_PART, formatNumber, objHeader, objParts, objText, sanitizeComment } from './obj';
import { parseObj } from './objParse';
import { buildMesh, EMPTY_MESH, type Mesh } from '../reconstruction/mesh';
import { meshBounds } from '../reconstruction/meshCheck';
import { reconstructHull } from '../reconstruction/hull';
import { reconstructSection } from '../reconstruction/section';
import { validateViews } from '../reconstruction/views';
import { cubeMasks, headMasks, steppedMasks } from '../reconstruction/fixtures';

const unitCube = () => {
  const occ = new Uint8Array(27);
  occ[(1 * 3 + 1) * 3 + 1] = 1;
  return buildMesh(occ, { nx: 3, ny: 3, nz: 3 }, { W: 3, H: 3, D: 3 });
};

describe('formatNumber', () => {
  it('writes fixed point with up to 6 decimals, no trailing zeros, no exponent, no -0', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(-0)).toBe('0');
    expect(formatNumber(1)).toBe('1');
    expect(formatNumber(-0.5)).toBe('-0.5');
    expect(formatNumber(0.0078125)).toBe('0.007813');
    expect(formatNumber(1e-7)).toBe('0');
    expect(formatNumber(-1e-7)).toBe('0');
    expect(formatNumber(123456.5)).toBe('123456.5');
    expect(formatNumber(999999999999999)).toBe('999999999999999');
  });

  it('rejects non-finite and absurdly large values instead of writing an exponent', () => {
    expect(() => formatNumber(NaN)).toThrow(RangeError);
    expect(() => formatNumber(Infinity)).toThrow(RangeError);
    expect(() => formatNumber(1e15)).toThrow(/too large/);
    expect(() => formatNumber(-1e21)).toThrow(/too large/);
  });

  it('property: parses back to within 5e-7 and never contains an exponent', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e4, max: 1e4, noNaN: true }), (x) => {
        const s = formatNumber(x);
        expect(s).not.toMatch(/e/i);
        expect(Math.abs(Number(s) - x)).toBeLessThanOrEqual(5e-7 + 1e-9);
      }),
      { numRuns: 500 },
    );
  });
});

describe('header (R9.1)', () => {
  it('states axes, units and scale, and Blender import settings', () => {
    const h = objHeader(unitCube(), { height: 1.5, source: 'strict hull, front + side' });
    expect(h).toContain('+X right, +Y up, +Z toward the viewer');
    expect(h).toContain('Y-up');
    expect(h).toContain('Overall height = 1.5');
    expect(h).toContain('Units: model units');
    expect(h).toContain('Forward -Z and Up Y');
    expect(h).toContain('# Source: strict hull, front + side');
    expect(h).toContain('# Vertices: 8. Triangles: 12.');
  });

  it('a source with line breaks cannot inject OBJ commands', () => {
    const text = objText(unitCube(), { height: 1, source: 'evil\nv 9 9 9\nf 1 2 3' });
    const parsed = parseObj(text);
    expect(parsed.positions.length / 3).toBe(8);
    expect(parsed.faces.length).toBe(12);
  });

  it('the source line strips every kind of line break and control character', () => {
    for (const sep of ['\r', '\n', '\r\n', '\u2028', '\u2029', '\u0085', '\v', '\f', '\u0000', '\t']) {
      const text = objText(unitCube(), { height: 1, source: `evil${sep}v 9 9 9${sep}f 1 2 3` });
      const sourceLine = text.split('\n').find((l) => l.startsWith('# Source:'))!;
      expect(sourceLine).toBe('# Source: evil v 9 9 9 f 1 2 3');
      // Split on every separator a Unicode-aware reader might use: still no injected command.
      for (const line of text.split(/\r\n|[\n\r\u2028\u2029\u0085\v\f]/)) {
        if (line.startsWith('v ') || line.startsWith('f ')) expect(line).not.toBe('v 9 9 9');
      }
    }
    expect(sanitizeComment('  plain text  ')).toBe('plain text');
  });

  it('every header line before the object line is a comment', () => {
    const h = objHeader(unitCube(), { height: 1 });
    const lines = h.trim().split('\n');
    expect(lines.slice(0, -2).every((l) => l.startsWith('#'))).toBe(true);
    expect(lines.slice(-2)).toEqual(['o solid_sketch', 's off']);
  });
});

describe('round trip (R9.4)', () => {
  function roundTrip(mesh: Mesh) {
    const parsed = parseObj(objText(mesh, { height: 1 }));
    expect(parsed.positions.length / 3).toBe(mesh.vertexCount);
    expect(parsed.faces.length).toBe(mesh.triangleCount);
    for (let i = 0; i < mesh.positions.length; i++) {
      expect(Math.abs(parsed.positions[i]! - mesh.positions[i]!)).toBeLessThanOrEqual(5e-7 + 1e-7);
    }
    for (let t = 0; t < mesh.triangleCount; t++) {
      expect(parsed.faces[t]).toEqual([mesh.indices[3 * t]!, mesh.indices[3 * t + 1]!, mesh.indices[3 * t + 2]!]);
    }
    if (mesh.vertexCount) {
      const b = meshBounds(mesh);
      for (let c = 0; c < 3; c++) {
        expect(Math.abs(parsed.bounds!.min[c]! - b.min[c]!)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(parsed.bounds!.max[c]! - b.max[c]!)).toBeLessThanOrEqual(1e-6);
      }
    }
  }

  it('property: random meshes from random occupancy and size keep counts, indices, positions and bounds', () => {
    fc.assert(
      fc.property(
        fc.record({ nx: fc.integer({ min: 1, max: 5 }), ny: fc.integer({ min: 1, max: 5 }), nz: fc.integer({ min: 1, max: 5 }) }),
        fc.array(fc.boolean(), { minLength: 125, maxLength: 125 }),
        fc.record({ W: fc.double({ min: 0.01, max: 50, noNaN: true }), H: fc.double({ min: 0.01, max: 50, noNaN: true }), D: fc.double({ min: 0.01, max: 50, noNaN: true }) }),
        (dims, bits, size) => {
          const occ = Uint8Array.from(bits.slice(0, dims.nx * dims.ny * dims.nz), (b) => (b ? 1 : 0));
          roundTrip(buildMesh(occ, dims, size));
        },
      ),
      { numRuns: 150 },
    );
  });

  it('the three fixtures, the head at 64^3 and the assumed round section', () => {
    const v = (f: unknown, s: unknown, t?: unknown) =>
      validateViews({ front: f, side: { camera: 'left', mask: s }, ...(t ? { top: t } : {}) } as Parameters<typeof validateViews>[0], { twoViewMode: true });
    const c = cubeMasks();
    const st = steppedMasks();
    const h = headMasks(2);
    for (const [views, n] of [[v(c.front, c.side, c.top), 8], [v(st.front, st.side), 8], [v(st.front, st.side, st.top), 8], [v(h.front, h.side), 64]] as const) {
      const r = reconstructHull(views, { dims: { nx: n, ny: n, nz: n } });
      roundTrip(buildMesh(r.occupancy, r.dims, r.size));
    }
    const sec = reconstructSection(v(h.front, h.side), { dims: { nx: 48, ny: 48, nz: 48 }, exponent: 2 });
    roundTrip(buildMesh(sec.occupancy, sec.dims, sec.size));
  });

  it('an empty mesh writes a valid file with a header and nothing else', () => {
    const parsed = parseObj(objText(EMPTY_MESH, { height: 1 }));
    expect(parsed.positions).toEqual([]);
    expect(parsed.faces).toEqual([]);
    expect(parsed.comments.length).toBeGreaterThan(3);
  });
});

describe('parts and determinism', () => {
  it('parts join to the same text, and no part is larger than 20,000 lines', () => {
    const h = headMasks(2);
    const r = reconstructHull(validateViews({ front: h.front, side: { camera: 'left', mask: h.side } }, { twoViewMode: true }), { dims: { nx: 96, ny: 96, nz: 96 } });
    const mesh = buildMesh(r.occupancy, r.dims, r.size);
    const parts = objParts(mesh, { height: 1 });
    expect(parts.length).toBeGreaterThan(2);
    expect(LINES_PER_PART).toBe(20_000);
    const lineCounts = parts.slice(1).map((p) => p.split('\n').length - 1);
    for (const n of lineCounts) expect(n).toBeLessThanOrEqual(LINES_PER_PART);
    // Every part except the last of the vertex run and the last of the face run is full.
    const full = lineCounts.filter((n) => n === LINES_PER_PART).length;
    expect(full).toBeGreaterThanOrEqual(lineCounts.length - 2);
    expect(parts.length).toBe(1 + Math.ceil(mesh.vertexCount / LINES_PER_PART) + Math.ceil(mesh.triangleCount / LINES_PER_PART));
    expect(parts.join('')).toBe(objText(mesh, { height: 1 }));
    expect(objText(mesh, { height: 1 })).toBe(objText(buildMesh(r.occupancy, r.dims, r.size), { height: 1 }));
  });

  it('lines end with a single newline and the file ends with one', () => {
    const text = objText(unitCube(), { height: 1 });
    expect(text.endsWith('\n')).toBe(true);
    expect(text).not.toContain('\r');
    expect(text).not.toContain('\n\n');
  });
});
