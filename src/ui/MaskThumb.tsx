import { useEffect, useRef } from 'react';
import type { Mask } from '../reconstruction/mask';

/** Draws a mask as black on white, scaled up with sharp pixels. */
export function MaskThumb({ mask, label, note }: { mask: Mask; label: string; note: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    canvas.width = mask.width;
    canvas.height = mask.height;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(mask.width, mask.height);
    for (let n = 0; n < mask.data.length; n++) {
      const v = mask.data[n] ? 30 : 255;
      img.data[n * 4] = v;
      img.data[n * 4 + 1] = v;
      img.data[n * 4 + 2] = v;
      img.data[n * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [mask]);
  return (
    <figure className="thumb">
      <canvas ref={ref} className="thumb-canvas" aria-label={`${label} silhouette`} />
      <figcaption>
        <strong>{label}</strong>
        <span>{note}</span>
      </figcaption>
    </figure>
  );
}
