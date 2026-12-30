/** What the history of an editor goes back to. */
import type { ThingId } from '../brands';
import type { Selection } from '../canvas/selection';
import { newPage, type Diagram, type Page } from '../model';

export type Moment = {
  readonly diagram: Diagram;
  readonly page: string;
  readonly selection: Selection<ThingId>;
};

/** A drawing as it is opened: with its first page, or the one of that id, in sight. */
export const momentOf = (now: Diagram, page?: string): Moment => {
  const all = now.pages.length === 0 ? { ...now, pages: [newPage('Page-1')] } : now;
  const shown = all.pages.find((one) => one.id === page) ?? all.pages[0];
  return { diagram: all, page: shown?.id ?? '', selection: [] };
};
/** The same drawing after somebody else changed it: the page and what is chosen stay, as far as they are still there. */
export const followed = (now: Moment, next: Diagram): Moment => {
  const moment = momentOf(next, now.page);
  const page = moment.diagram.pages.find(({ id }) => id === moment.page);
  const known = new Set(page?.things.map(({ id }) => id));
  return { ...moment, selection: now.selection.filter((id) => known.has(id)) };
};
/** The comments stay as they are now, whatever step of the drawing is shown. */
export const withCommentsOf = (moment: Moment, { diagram: { pages } }: Moment): Moment => {
  const all = moment.diagram.pages.map((page) => {
    const now = pages.find(({ id }) => id === page.id);
    return now === undefined ? page : commented(page, now.comments);
  });
  // The same drawing stays the same object: apps know by it that nothing has changed
  if (all.every((page, i) => page === moment.diagram.pages[i])) return moment;
  return { ...moment, diagram: { ...moment.diagram, pages: all } };
};
const commented = (page: Page, comments: Page['comments']): Page =>
  page.comments === comments ? page : { ...page, comments };
/** The drawing with something done to each page that an edit changed. New pages stay as they come. */
export function eachChanged(
  before: Diagram,
  next: Diagram,
  change: (page: Page, was: Page) => Page,
): Diagram {
  const old = new Map(before.pages.map((page) => [page.id, page]));
  const pages = next.pages.map((page) => {
    const was = old.get(page.id);
    return was === undefined || was === page ? page : change(page, was);
  });
  return pages.every((page, i) => page === next.pages[i]) ? next : { ...next, pages };
}
