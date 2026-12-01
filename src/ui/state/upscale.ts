/** The Upscale setting and the input revision: the revision moves only when the value changes (R12.7). */
export function changeUpscale(current: boolean, value: boolean, revision: number): { upscale: boolean; revision: number } {
  return value === current ? { upscale: current, revision } : { upscale: value, revision: revision + 1 };
}
