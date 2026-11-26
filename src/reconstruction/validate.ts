/** Validation of resolution and volume inputs (R7.5). */
import { ReconstructionError, assertPositiveInteger } from './errors';
import type { Dims } from './convention';

/** Resolution must be three positive integers. The error names the offending value. */
export function validateDims(raw: { nx: unknown; ny: unknown; nz: unknown }): Dims {
  if (raw == null || typeof raw !== 'object') {
    throw new ReconstructionError('invalid-dims', 'Resolution must be an object with nx, ny and nz.', 'dims');
  }
  assertPositiveInteger(raw.nx, 'nx');
  assertPositiveInteger(raw.ny, 'ny');
  assertPositiveInteger(raw.nz, 'nz');
  return { nx: raw.nx, ny: raw.ny, nz: raw.nz };
}
