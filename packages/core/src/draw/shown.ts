/**
 * Shapes that show another page of the same drawing, as a slide shows the diagram that the talk is about. The picture in
 * one is made from that page, and made anew when the page is changed. A file of our own only says which page it is.
 */
import type { PageId } from '../brands';
import type { Diagram, Page, Thing } from '../model';
import { isDarkPage } from './dark';
import { hasShowing, isShowing, type Showing } from './showing';
import { drawSvg } from './svg';

type Theme = 'light' | 'dark';
const themeOn = (page: Page): Theme => (isDarkPage(page) ? 'dark' : 'light');
/** A little, so that no line at the edge is cut in half. */
const MARGIN = 2;
const known = new WeakMap<Page, Map<Theme, string>>();

/** `path`: the pages that are being drawn already. One of them would never come to an end in itself. */
function pictureOf(
  diagram: Diagram,
  source: Page,
  theme: Theme,
  path: readonly string[],
): string | undefined {
  if (path.includes(source.id)) return undefined;
  const isPlain = !hasShowing(source);
  const before = isPlain ? known.get(source)?.get(theme) : undefined;
  if (before !== undefined) return before;
  const within = [...path, source.id];
  const things = isPlain
    ? source.things
    : source.things.map((thing) => {
        const next = isShowing(thing)
          ? diagram.pages.find(({ id }) => id === thing.shows)
          : undefined;
        return next === undefined
          ? thing
          : { ...thing, image: pictureOf(diagram, next, themeOn(source), within) };
      });
  const page = diagram.pages.indexOf(source);
  const pages = diagram.pages.with(page, { ...source, things });
  const svg = drawSvg({ ...diagram, pages }, { page, theme, margin: MARGIN });
  const picture = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  if (isPlain)
    known.set(source, (known.get(source) ?? new Map<Theme, string>()).set(theme, picture));
  return picture;
}

/**
 * The drawing with the pictures of its pages as they are now. Without `before`, only those that are missing are made: one
 * that came in a file stays, so that saving the file changes nothing in it.
 */
export function withShown(diagram: Diagram, before?: Diagram): Diagram {
  if (diagram === before || !diagram.pages.some(hasShowing)) return diagram;
  const byId = new Map(diagram.pages.map((page) => [page.id, page]));
  const old = new Map(before?.pages.map((page) => [page.id, page]));
  const isChanged = (id: PageId, path: readonly string[] = []): boolean => {
    const page = byId.get(id);
    if (page === undefined || path.includes(id)) return false;
    return (
      page !== old.get(id) ||
      page.things.some((thing) => isShowing(thing) && isChanged(thing.shows, [...path, id]))
    );
  };
  const freshOn = (page: Page, thing: Showing): Thing => {
    const source = byId.get(thing.shows);
    // What it showed was deleted: the picture is all that is left of it
    if (source === undefined)
      return thing.image === undefined ? thing : { ...thing, shows: undefined };
    const was = old.get(page.id);
    const isStill = !isChanged(thing.shows);
    if (thing.image !== undefined && (before === undefined || isStill)) {
      const last = was?.things.find(({ id }) => id === thing.id);
      // Somebody chose another picture for it
      const isSame = last !== undefined && isShowing(last) && last.shows === thing.shows;
      if (isSame && last.image !== undefined && last.image !== thing.image)
        return { ...thing, shows: undefined };
      if (was === undefined || themeOn(was) === themeOn(page)) return thing;
    }
    const image = pictureOf(diagram, source, themeOn(page), [page.id]);
    return image === thing.image ? thing : { ...thing, image };
  };
  const pages = diagram.pages.map((page) => {
    if (!hasShowing(page)) return page;
    const things = page.things.map((thing) => (isShowing(thing) ? freshOn(page, thing) : thing));
    return things.every((thing, i) => thing === page.things[i]) ? page : { ...page, things };
  });
  return pages.every((page, i) => page === diagram.pages[i]) ? diagram : { ...diagram, pages };
}
