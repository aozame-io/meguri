/** What draws PowerPoint files is loaded with the first one: most pages never make one. */
import type { Diagram } from '../model';
import type { PptxOptions } from './drawPptx';

export type { PptxOptions } from './drawPptx';

/** The drawing as a `.pptx` file. A page that is no slide is put in the middle of one. */
export async function drawPptx(diagram: Diagram, options?: PptxOptions): Promise<Blob> {
  const { drawPptx: draw } = await import('./drawPptx');
  return draw(diagram, options);
}
