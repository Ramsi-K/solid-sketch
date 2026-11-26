/** Clear, named errors for invalid input (R3, R7). */
export class ReconstructionError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = 'ReconstructionError';
  }
}

export function assertPositiveInteger(value: unknown, name: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    throw new ReconstructionError(
      'invalid-integer',
      `${name} must be a positive integer, got ${String(value)}.`,
      name,
    );
  }
}

export function assertPositiveFinite(value: unknown, name: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ReconstructionError(
      'invalid-number',
      `${name} must be a positive finite number, got ${String(value)}.`,
      name,
    );
  }
}
