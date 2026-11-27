export type InputErrorCode = 'empty-file' | 'file-too-large' | 'unsupported-type' | 'corrupt-header' | 'image-too-large' | 'image-too-small' | 'decode-failed';
/** A user-caused import problem with a plain message, like ReconstructionError in the core. */
export class InputError extends Error {
  constructor(public readonly code: InputErrorCode, message: string, public readonly field?: string) {
    super(message);
    this.name = 'InputError';
  }
}
