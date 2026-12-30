/** Ids that say what a thing of a slide is, and are the same each time the text is read: `title`, `body`, `table-2-1`. */
import { sure, ThingId, type PageId } from '../brands';
import type { End, Page, Thing } from '../model';
import { CELL, ROW, TABLE } from '../shapes/tables';

const NAMES = [
  'layer',
  'title',
  'subtitle',
  'body',
  'text',
  'table',
  'picture',
  'diagram',
] as const;
/** Whether the text of a talk made this thing, or somebody put it on the slide. */
export const isOfText = (id: string): boolean =>
  new RegExp(`^(?:${NAMES.join('|')})(?:-|$)`, 'u').test(id);

function nameOf(thing: Thing): (typeof NAMES)[number] {
  if (thing.kind === 'layer') return 'layer';
  if (thing.kind === 'line') return 'diagram';
  if ([TABLE, ROW, CELL].includes(thing.shape)) return 'table';
  if (thing.shape === 'image') return 'picture';
  return thing.slot ?? (thing.shape === 'text' ? 'text' : 'diagram');
}
export function withPlainIds(page: Page, called: PageId): Page {
  const layers = new Set(page.things.flatMap(({ kind, id }) => (kind === 'layer' ? [id] : [])));
  const ids = new Map<ThingId, ThingId>();
  const counts = new Map<string, number>();
  page.things.forEach((thing) => {
    const { id, parent } = thing;
    const isInner = parent !== undefined && !layers.has(parent);
    const base = isInner ? (ids.get(parent) ?? nameOf(thing)) : nameOf(thing);
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    ids.set(id, sure(ThingId, isInner || count > 1 ? `${base}-${String(count)}` : base));
  });
  const renamed = (id: ThingId): ThingId => ids.get(id) ?? id;
  const end = (one: End): End => ({ ...one, thing: one.thing && renamed(one.thing) });
  return {
    ...page,
    id: called,
    things: page.things.map((thing): Thing => {
      const own = { id: renamed(thing.id), parent: thing.parent && renamed(thing.parent) };
      if (thing.kind !== 'line') return { ...thing, ...own };
      return { ...thing, ...own, from: end(thing.from), to: end(thing.to) };
    }),
  };
}
