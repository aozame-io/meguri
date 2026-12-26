/** A page as a JPEG or WebP file, for what takes no PNG, or where that would be too large. */
import type { Diagram } from '../model';
import { onPaper, type PngOptions } from './png';
import { drawnOn, fileOf } from './raster';

export type PictureOptions = Omit<PngOptions, 'embed' | 'painter'> & {
  /** From 0 to 1: how much of it is kept, against how large the file is. */
  readonly quality?: number | undefined;
};
const NONE = new Set(['none', 'transparent']);

/** The drawing as a picture of that kind. It takes a browser, and Safari makes no WebP. */
export async function drawPicture(
  diagram: Diagram,
  kind: 'jpeg' | 'webp',
  options: PictureOptions = {},
): Promise<Blob> {
  const { scale = 2, quality = 0.92, background, ...rest } = options;
  // A JPEG cannot be seen through: without anything behind it, it would be black
  const isBare = kind === 'jpeg' && background !== undefined && NONE.has(background);
  const svg = onPaper(diagram, { ...rest, background: isBare ? undefined : background });
  const { canvas } = await drawnOn(svg, scale);
  return fileOf(canvas, `image/${kind}`, Math.min(1, Math.max(0, quality)));
}
