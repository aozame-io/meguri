/** The small picture of a drawing in the list. */
import { drawSvg, type Diagram } from 'meguri/preact';

/** So many letters at most: all pictures of the list are read at once. */
const MOST = 200_000;
/** With more things on the page it would be longer, and drawing it takes long. */
const THINGS = 2000;

export function pictureOf(diagram: Diagram): string | undefined {
  if ((diagram.pages[0]?.things.length ?? 0) > THINGS) return undefined;
  try {
    const picture = drawSvg(diagram);
    return picture.length > MOST ? undefined : picture;
  } catch {
    return undefined;
  }
}
