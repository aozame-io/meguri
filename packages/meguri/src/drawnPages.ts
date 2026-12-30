/** The pages of a drawing that something is drawn on: one that is a table makes no picture, no slide and no sheet of paper. */
import type { Diagram } from '@meguri-dev/core';

/** With the place of the page among them. A drawing of nothing but tables stays as it is. */
export function drawnPages(diagram: Diagram, place: number): { diagram: Diagram; page: number } {
  const pages = diagram.pages.filter(({ cells }) => cells === undefined);
  if (pages.length === 0 || pages.length === diagram.pages.length) return { diagram, page: place };
  const at = pages.findIndex(({ id }) => id === diagram.pages[place]?.id);
  return { diagram: { ...diagram, pages }, page: Math.max(0, at) };
}
