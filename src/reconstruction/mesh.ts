/**
 * Closed triangle mesh from a voxel occupancy grid: culled voxel faces (option A, design section 10).
 *
 * - One quad (two triangles) for every voxel face that separates an occupied voxel from an empty
 *   voxel or from the outside of the grid. Winding is counter-clockwise seen from outside.
 * - Voxels are 6-connected solids. Voxels that touch only along an edge or at a corner are separate
 *   solids that touch: where they meet, the shared position gets one vertex per group of incident
 *   faces that are connected around it through shared edges.
 * - Always watertight and consistently oriented, with the exact voxel volume. Manifold (every edge in
 *   exactly two triangles) unless the shape touches itself along an edge whose two diagonal cells are
 *   joined elsewhere ("self-touch", design section 10); that edge then has four triangles.
 * - Deterministic: the same occupancy gives byte-identical arrays.
 * - The triangle cap is checked before any mesh buffer is allocated (R7.4).
 */
import type { Dims, Size } from './convention';
import { LIMITS, assertTriangleCount, countExposedFaces, type Limits } from './limits';
import { validateDims } from './validate';
import { assertPositiveFinite } from './errors';

export interface Mesh {
  /** x, y, z per vertex. */
  readonly positions: Float32Array;
  /** Three vertex indices per triangle, counter-clockwise from outside. */
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
}

export const EMPTY_MESH: Mesh = {
  positions: new Float32Array(0),
  indices: new Uint32Array(0),
  vertexCount: 0,
  triangleCount: 0,
};

// ---------------------------------------------------------------------------------------------
// Fan table. Around a lattice corner there is a 2 x 2 x 2 block of cells. Cell c has offsets
// (c & 1, (c >> 1) & 1, (c >> 2) & 1); an offset of 0 is on the negative side of the corner.
// The corner pattern is an 8-bit mask of which cells are occupied. A face between two cells of the
// block contains the corner. It is identified by (lower cell, axis), id = lower * 3 + axis.
// ---------------------------------------------------------------------------------------------
const FAN = new Int8Array(256 * 24).fill(-1);
const FAN_COUNT = new Uint8Array(256);

(function buildFanTable() {
  for (let pattern = 0; pattern < 256; pattern++) {
    const occ = (c: number) => (pattern >> c) & 1;
    const owner = new Map<number, number>(); // exposed face id -> occupied cell that owns it
    for (let c = 0; c < 8; c++) {
      for (let ax = 0; ax < 3; ax++) {
        if ((c >> ax) & 1) continue;
        const upper = c | (1 << ax);
        if (occ(c) !== occ(upper)) owner.set(c * 3 + ax, occ(c) ? c : upper);
      }
    }
    const ids = [...owner.keys()];
    const parent = new Map<number, number>(ids.map((id) => [id, id]));
    const find = (x: number): number => {
      while (parent.get(x) !== x) x = parent.get(x)!;
      return x;
    };
    const union = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent.set(Math.max(ra, rb), Math.min(ra, rb));
    };
    // Six half-edges leave the corner: along axis e, to the negative (side 0) or positive (side 1) side.
    for (let e = 0; e < 3; e++) {
      for (let side = 0; side < 2; side++) {
        const f = (e + 1) % 3;
        const g = (e + 2) % 3;
        // The four cells around this half-edge have bit e equal to `side`.
        const cell = (bf: number, bg: number) => (side << e) | (bf << f) | (bg << g);
        const around: number[] = [];
        for (const [af, ag, bf, bg, axis] of [
          [0, 0, 1, 0, f], [0, 1, 1, 1, f], // faces perpendicular to f
          [0, 0, 0, 1, g], [1, 0, 1, 1, g], // faces perpendicular to g
        ] as const) {
          const lower = cell(af, ag);
          const upper = cell(bf, bg);
          if (lower === upper) continue;
          const lo = Math.min(lower, upper);
          const hi = Math.max(lower, upper);
          if (hi !== (lo | (1 << axis))) continue;
          const id = lo * 3 + axis;
          if (owner.has(id)) around.push(id);
        }
        if (around.length === 2) {
          union(around[0]!, around[1]!);
        } else if (around.length === 4) {
          // Pinched edge: two solids touch along it. Link the two faces of each solid separately.
          const byOwner = new Map<number, number[]>();
          for (const id of around) {
            const o = owner.get(id)!;
            byOwner.set(o, [...(byOwner.get(o) ?? []), id]);
          }
          for (const group of byOwner.values()) if (group.length === 2) union(group[0]!, group[1]!);
        }
      }
    }
    const fanOfRoot = new Map<number, number>();
    for (const id of [...ids].sort((a, b) => a - b)) {
      const root = find(id);
      if (!fanOfRoot.has(root)) fanOfRoot.set(root, fanOfRoot.size);
      FAN[pattern * 24 + id] = fanOfRoot.get(root)!;
    }
    FAN_COUNT[pattern] = fanOfRoot.size;
  }
})();

/** Exposed for tests: how many vertices a corner with this occupancy pattern needs. */
export function fanCountForPattern(pattern: number): number {
  return FAN_COUNT[pattern]!;
}

export interface MeshOptions {
  readonly limits?: Limits;
}

/**
 * Build the mesh. `size` is the physical box (W, H, D) centered on the origin, as in the hull result.
 * Throws a LimitError before allocating any mesh buffer if the triangle cap would be exceeded.
 */
export function buildMesh(occupancy: Uint8Array, dimsIn: Dims, size: Size, options: MeshOptions = {}): Mesh {
  const dims = validateDims(dimsIn);
  const { nx, ny, nz } = dims;
  if (occupancy.length !== nx * ny * nz) {
    throw new RangeError(`occupancy has ${occupancy.length} values but the grid has ${nx * ny * nz} cells.`);
  }
  assertPositiveFinite(size.W, 'width');
  assertPositiveFinite(size.H, 'height');
  assertPositiveFinite(size.D, 'depth');
  const faces = countExposedFaces(occupancy, dims);
  if (faces === 0) return EMPTY_MESH;
  const triangleCount = assertTriangleCount(2 * faces, options.limits ?? LIMITS); // before any buffer

  const sx = size.W / nx;
  const sy = size.H / ny;
  const sz = size.D / nz;
  const x0 = -size.W / 2;
  const y0 = -size.H / 2;
  const z0 = -size.D / 2;

  const cellsPerLayer = (nx + 1) * (ny + 1);
  // Padded copies of one occupancy slice (fixed k), with an empty border, so corner patterns can be
  // read without bounds checks. Slice index s holds cells (i, j) at padded position (i + 1, j + 1).
  const pw = nx + 2;
  const slicePad = (k: number, out: Uint8Array) => {
    out.fill(0);
    if (k < 0 || k >= nz) return;
    for (let j = 0; j < ny; j++) {
      const src = (j * nz + k) * nx;
      const dst = (j + 1) * pw + 1;
      for (let i = 0; i < nx; i++) out[dst + i] = occupancy[src + i]!;
    }
  };
  const lowSlice = new Uint8Array(pw * (ny + 2));
  const highSlice = new Uint8Array(pw * (ny + 2));

  /** Fill pattern and base-vertex arrays for lattice layer l. Returns the new running vertex count. */
  const layer = (
    l: number, pat: Uint8Array, base: Int32Array, vcount: number, positions: Float32Array | null,
  ): number => {
    // Cells around corner layer l have k = l - 1 (bit 2 = 0) and k = l (bit 2 = 1).
    slicePad(l - 1, lowSlice);
    slicePad(l, highSlice);
    for (let cj = 0; cj <= ny; cj++) {
      // Corner (ci, cj) touches cells (ci - 1 .. ci, cj - 1 .. cj): padded rows cj and cj + 1.
      const r0 = cj * pw;
      const r1 = r0 + pw;
      for (let ci = 0; ci <= nx; ci++) {
        const pattern =
          lowSlice[r0 + ci]! | (lowSlice[r0 + ci + 1]! << 1) | (lowSlice[r1 + ci]! << 2) | (lowSlice[r1 + ci + 1]! << 3) |
          (highSlice[r0 + ci]! << 4) | (highSlice[r0 + ci + 1]! << 5) | (highSlice[r1 + ci]! << 6) | (highSlice[r1 + ci + 1]! << 7);
        const idx = ci + cj * (nx + 1);
        pat[idx] = pattern;
        base[idx] = vcount;
        const n = FAN_COUNT[pattern]!;
        if (n && positions) {
          const px = x0 + ci * sx;
          const py = y0 + cj * sy;
          const pz = z0 + l * sz;
          for (let f = 0; f < n; f++) {
            const o = 3 * (vcount + f);
            positions[o] = px;
            positions[o + 1] = py;
            positions[o + 2] = pz;
          }
        }
        vcount += n;
      }
    }
    return vcount;
  };

  // Pass 1: count vertices (no allocation of mesh buffers yet).
  let vertexCount = 0;
  {
    const pat = new Uint8Array(cellsPerLayer);
    const base = new Int32Array(cellsPerLayer);
    for (let l = 0; l <= nz; l++) vertexCount = layer(l, pat, base, vertexCount, null);
  }

  const positions = new Float32Array(3 * vertexCount);
  const indices = new Uint32Array(3 * triangleCount);

  // Pass 2: fill. Two lattice layers are alive at a time. No allocation inside the loops.
  let pat0 = new Uint8Array(cellsPerLayer);
  let pat1 = new Uint8Array(cellsPerLayer);
  let base0 = new Int32Array(cellsPerLayer);
  let base1 = new Int32Array(cellsPerLayer);
  let vcount = layer(0, pat0, base0, 0, positions);
  let t = 0;
  const strideJ = nx * nz;
  const quad = new Int32Array(4);
  // Corner offsets (u, w) per corner, counter-clockwise from outside. Indexed by side: 0 = negative face, 1 = positive face.
  const ORDER = [new Int8Array([0, 0, 0, 1, 1, 1, 1, 0]), new Int8Array([0, 0, 1, 0, 1, 1, 0, 1])];

  /** Emit the quad on face (axis a, side s) of voxel (i, j, k). `low` and `high` are the live layers. */
  const emitFace = (
    i: number, j: number, k: number, a: number, s: number,
    patLow: Uint8Array, baseLow: Int32Array, patHigh: Uint8Array, baseHigh: Int32Array,
  ) => {
    const u = a === 2 ? 0 : a + 1;
    const w = a === 0 ? 2 : (a === 1 ? 0 : 1);
    const vi = a === 0 ? i : (a === 1 ? j : k);
    const plane = vi + s;
    const order = ORDER[s]!;
    for (let q = 0; q < 4; q++) {
      const du = order[2 * q]!;
      const dw = order[2 * q + 1]!;
      // Lattice corner coordinates: axis a at the plane, axes u and w offset from the voxel.
      const cu = (u === 0 ? i : (u === 1 ? j : k)) + du;
      const cw = (w === 0 ? i : (w === 1 ? j : k)) + dw;
      const ci = a === 0 ? plane : (u === 0 ? cu : cw);
      const cj = a === 1 ? plane : (u === 1 ? cu : (w === 1 ? cw : 0));
      const cl = a === 2 ? plane : (u === 2 ? cu : cw);
      const cidx = ci + cj * (nx + 1);
      const useLow = cl === k;
      const pattern = (useLow ? patLow : patHigh)[cidx]!;
      const baseIdx = (useLow ? baseLow : baseHigh)[cidx]!;
      // The voxel's cell in the corner's 2 x 2 x 2 block, and the lower cell of the face's pair.
      const bits = (i - (ci - 1)) | ((j - (cj - 1)) << 1) | ((k - (cl - 1)) << 2);
      const lower = bits & ~(1 << a);
      quad[q] = baseIdx + FAN[pattern * 24 + lower * 3 + a]!;
    }
    const o = 3 * t;
    indices[o] = quad[0]!; indices[o + 1] = quad[1]!; indices[o + 2] = quad[2]!;
    indices[o + 3] = quad[0]!; indices[o + 4] = quad[2]!; indices[o + 5] = quad[3]!;
    t += 2;
  };

  for (let k = 0; k < nz; k++) {
    vcount = layer(k + 1, pat1, base1, vcount, positions);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const c = (j * nz + k) * nx + i;
        if (occupancy[c] !== 1) continue;
        if (i === 0 || !occupancy[c - 1]) emitFace(i, j, k, 0, 0, pat0, base0, pat1, base1);
        if (i === nx - 1 || !occupancy[c + 1]) emitFace(i, j, k, 0, 1, pat0, base0, pat1, base1);
        if (j === 0 || !occupancy[c - strideJ]) emitFace(i, j, k, 1, 0, pat0, base0, pat1, base1);
        if (j === ny - 1 || !occupancy[c + strideJ]) emitFace(i, j, k, 1, 1, pat0, base0, pat1, base1);
        if (k === 0 || !occupancy[c - nx]) emitFace(i, j, k, 2, 0, pat0, base0, pat1, base1);
        if (k === nz - 1 || !occupancy[c + nx]) emitFace(i, j, k, 2, 1, pat0, base0, pat1, base1);
      }
    }
    [pat0, pat1] = [pat1, pat0];
    [base0, base1] = [base1, base0];
  }

  if (vcount !== vertexCount || t !== triangleCount) {
    throw new Error(`mesh bookkeeping mismatch: vertices ${vcount}/${vertexCount}, triangles ${t}/${triangleCount}`);
  }
  return { positions, indices, vertexCount, triangleCount };
}
