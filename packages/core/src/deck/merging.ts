/** Slides that come into a drawing, and those that were made of the same text before. */
import { PageId, sure } from '../brands';
import { withShown } from '../draw/shown';
import { withStyles } from '../editor/restyling';
import { dressed } from '../editor/theming';
import { newId } from '../id';
import { plain, type Diagram, type Page, type Shape, type Thing } from '../model';
import { isOfText } from './plainIds';

const isOurs = ({ id, slide }: Page): boolean => slide !== undefined && /^slide-\d+$/u.test(id);

/** The id of a page that comes with a talk out of another file: the same one each time. */
export const broughtId = (path: string, at: number): PageId =>
  sure(PageId, `of-${path}#${String(at + 1)}`);
const isBrought = ({ id }: Page): boolean => /^of-.+#\d+$/u.test(id);

const isSameBox = (a: Shape, b: Shape): boolean =>
  (['x', 'y', 'width', 'height'] as const).every((name) => a.box[name] === b.box[name]);
/** What the text says of a thing now, with the place and the look that somebody gave it. */
function settled(was: Thing | undefined, now: Thing, isLaidAlike: boolean): Thing {
  if (was?.kind !== now.kind || was.kind === 'layer' || now.kind === 'layer') return now;
  const { enters, link, tooltip } = was;
  if (now.kind === 'line') return { ...now, enters, link, tooltip };
  const kept = { ...now, enters, link, tooltip };
  if (was.kind !== 'shape' || was.shape !== now.shape || !isLaidAlike) return kept;
  if (was.shows !== undefined || was.image !== undefined || now.slot === undefined)
    return was.shows === now.shows ? { ...kept, box: was.box, look: was.look } : kept;
  // The size of the letters goes by how much there is to say, until somebody makes the place another one
  const { size } = isSameBox(was, now) ? now.textLook : was.textLook;
  return { ...was, text: now.text, textLook: { ...was.textLook, size } };
}
const topsOf = ({ things }: Page): Thing[] => {
  const layers = new Set(things.filter(({ kind }) => kind === 'layer').map(({ id }) => id));
  return things.filter(
    ({ id, parent }) => isOfText(id) && parent !== undefined && layers.has(parent),
  );
};
const alike = (a: readonly Thing[], b: readonly Thing[]): boolean =>
  a.length === b.length && a.every(({ id }, i) => id === b[i]?.id);

/** A table or a diagram that says the same stays as it is, with all that was changed on it. */
const saidIn = (page: Page, id: string): string => {
  const inner = page.things.filter((one) => one.id === id || one.id.startsWith(`${id}-`));
  return inner
    .map((one) => `${one.id} ${plain(one.text)} ${one.told?.text ?? ''}`)
    .toSorted((a, b) => a.localeCompare(b))
    .join('\n');
};
function slideAgain(was: Page, now: Page): Page {
  const isLaidAlike = alike(topsOf(was), topsOf(now));
  const before = new Map(was.things.map((thing) => [thing.id, thing]));
  const same = topsOf(now)
    .filter(
      ({ id }) =>
        /^(?:table|diagram)/u.test(id) && isLaidAlike && saidIn(was, id) === saidIn(now, id),
    )
    .map(({ id }) => id);
  const isSame = (id: string): boolean =>
    same.some((one) => id === one || id.startsWith(`${one}-`));
  const things = now.things.flatMap((thing): Thing[] => {
    const old = before.get(thing.id);
    return [isSame(thing.id) && old !== undefined ? old : settled(old, thing, isLaidAlike)];
  });
  const own = was.things.filter(({ id }) => !isOfText(id));
  return {
    ...was,
    name: now.name,
    slide: now.slide,
    notes: now.notes ?? was.notes,
    background: now.background,
    things: [...things, ...own],
  };
}

const titleOf = (page: Page): string =>
  plain(page.things.find((one) => one.kind === 'shape' && one.slot === 'title')?.text ?? []);

/**
 * The drawing with the slides in it. Those that were made of the text before follow it, by their title or else in turn:
 * what was moved, colored or added by hand stays, and so do comments. A slide that the text has no more is gone.
 */
export function withDeck(earlier: Diagram, deck: Diagram): Diagram {
  // The text may name another theme by now
  const before = withStyles(earlier, {
    ...earlier,
    styles: deck.styles,
    pages: earlier.pages.map((page) => dressed(page, deck.styles, earlier.styles)),
  });
  const [ours, slides] = [before.pages.filter(isOurs), deck.pages.filter(isOurs)];
  const left = new Set(ours);
  const pairs = new Map<Page, Page>();
  const take = (now: Page, was: Page | undefined): void => {
    if (was === undefined || pairs.has(now)) return;
    left.delete(was);
    pairs.set(now, was);
  };
  slides.forEach((now) => {
    take(
      now,
      [...left].find((was) => titleOf(now) !== '' && titleOf(was) === titleOf(now)),
    );
  });
  slides.forEach((now, i) => {
    const was = ours[i];
    take(now, was !== undefined && left.has(was) ? was : undefined);
  });
  const taken = new Set(before.pages.map(({ id }) => id));
  let count = 0;
  const free = (): PageId => {
    count += 1;
    const id = sure(PageId, `slide-${String(count)}`);
    return taken.has(id) ? free() : id;
  };
  const added = (page: Page): Page => ({ ...page, id: free() });
  const next = slides.map((now) => {
    const was = pairs.get(now);
    return was === undefined ? added(now) : slideAgain(was, now);
  });
  const brought = deck.pages.filter((page) => !isOurs(page));
  // One that came with the text goes when the text names it no more
  const others = before.pages.filter(
    (page) => !isOurs(page) && (!isBrought(page) || brought.some(({ id }) => id === page.id)),
  );
  // A slide or a page that somebody added stays behind the one that it came after
  const homeOf = (page: Page): string | undefined => {
    const at = before.pages.indexOf(page);
    return before.pages.slice(0, at).findLast((one) => next.some(({ id }) => id === one.id))?.id;
  };
  const fresh = new Map(brought.map((page) => [page.id, page]));
  const known = new Set(others.map(({ id }) => id));
  const after = (id: string | undefined): Page[] =>
    others.filter((page) => homeOf(page) === id).map((page) => fresh.get(page.id) ?? page);
  const withOthers = (page: Page): Page[] => [page, ...after(page.id)];
  // A drawing gets its talk behind what is in it, and a talk stays where it was
  const pages = [
    ...after(undefined),
    ...next.flatMap((page) => withOthers(page)),
    ...brought.filter(({ id }) => !known.has(id)),
  ];
  return withShown({ ...before, pages, styles: deck.styles }, before);
}

/** The same slides under ids that no other page has, to be put into a drawing by hand. */
export const asNew = ({ pages }: Diagram): Page[] =>
  pages.map((page) => (isOurs(page) ? { ...page, id: sure(PageId, newId()) } : page));
