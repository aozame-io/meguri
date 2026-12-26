/** What lies behind the things of a page, which is drawn again only when it changes. */
import type { Mark } from '../canvas/marks';
import { behind } from '../draw/backdrop';
import type { DrawOptions } from '../draw/thingParts';
import type { Diagram, Page } from '../model';

export function createBack() {
  let last: { readonly by: readonly unknown[]; readonly marks: readonly Mark[] } | undefined;
  return (diagram: Diagram, page: Page, drawing: DrawOptions): readonly Mark[] => {
    const { backdrop } = page;
    if (backdrop === undefined) return [];
    const other =
      'page' in backdrop ? diagram.pages.find(({ id }) => id === backdrop.page) : undefined;
    const by = [backdrop, drawing.measure, other];
    if (last?.by.some((one, i) => one !== by[i]) !== false)
      last = { by, marks: behind(diagram, page, drawing).marks };
    return last.marks;
  };
}
