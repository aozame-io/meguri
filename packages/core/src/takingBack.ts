/** Makes one of the changes of a drawing undone, whichever came after it. */
import { pageBefore, type Change } from './comparing';
import { sameNamed } from './comparingTables';
import { databaseIn } from './database/tables';
import type { Diagram, Page, Thing } from './model';

const byId = (page: Page): Map<string, Thing> =>
  new Map(page.things.map((thing) => [thing.id, thing]));
/** What a thing cannot be without: what it lies in, and what a line goes between. */
const needsOf = (thing: Thing): string[] =>
  [thing.parent, ...(thing.kind === 'line' ? [thing.from.thing, thing.to.thing] : [])].filter(
    (id) => id !== undefined,
  );
const columnsOf = (page: Page, table: string): string[] =>
  databaseIn(page)
    .tables.filter(({ id }) => id === table)
    .flatMap(({ columns }) => columns.map(({ id }) => id));
/** What lies in itself by way of others, as when each of two was in the other one at another time. */
function isInItself(things: ReadonlyMap<string, Thing>, id: string): boolean {
  const seen = new Set<string>();
  const outOf = (one: string): boolean => {
    const { parent } = things.get(one) ?? {};
    if (parent === undefined || seen.has(parent)) return false;
    seen.add(parent);
    return parent === id || outOf(parent);
  };
  return outOf(id);
}

/** What else has to be as it was, for those that are. */
function followers(
  before: ReadonlyMap<string, Thing>,
  now: ReadonlyMap<string, Thing>,
  back: ReadonlySet<string>,
): string[] {
  // What is on neither page is not missed
  const isHere = (id: string): boolean =>
    (back.has(id) ? before : now).has(id) || (!before.has(id) && !now.has(id));
  const things = new Map(
    [...new Set([...now.keys(), ...back])].flatMap((id) => {
      const thing = (back.has(id) ? before : now).get(id);
      return thing === undefined ? [] : [[id, thing] as const];
    }),
  );
  const isBrought = (id: string): boolean => back.has(id) && before.has(id) && !now.has(id);
  const loose = [...things.values()].flatMap((thing) => {
    const missing = needsOf(thing).filter((id) => !isHere(id));
    if (missing.length === 0) return isInItself(things, thing.id) ? [thing.id] : [];
    return back.has(thing.id) ? missing : [thing.id];
  });
  // What went away with a thing comes with it again
  const along = [...before.values()].flatMap((thing) =>
    !now.has(thing.id) &&
    needsOf(thing).some((id) => isBrought(id)) &&
    needsOf(thing).every((id) => isHere(id))
      ? [thing.id]
      : [],
  );
  return [...loose, ...along].filter((id) => !back.has(id));
}
function allBack(
  before: ReadonlyMap<string, Thing>,
  now: ReadonlyMap<string, Thing>,
  back: ReadonlySet<string>,
): ReadonlySet<string> {
  const more = followers(before, now, back);
  return more.length === 0 ? back : allBack(before, now, new Set([...back, ...more]));
}

/** The page on which this one change is as it was in the earlier drawing, with what cannot be without it. */
export function takenBack(earlier: Diagram, page: Page, { id }: Pick<Change, 'id'>): Page {
  const old = pageBefore(earlier, page);
  const was = old === undefined ? { ...page, things: [] } : sameNamed(old, page);
  const [before, now] = [byId(was), byId(page)];
  // A table goes back with its columns
  const back = allBack(before, now, new Set([id, ...columnsOf(was, id), ...columnsOf(page, id)]));
  const kept = page.things.flatMap((thing) => {
    const mine = back.has(thing.id) ? before.get(thing.id) : thing;
    return mine === undefined ? [] : [mine];
  });
  const things = was.things.reduce<Thing[]>((all, thing, at) => {
    if (!back.has(thing.id) || now.has(thing.id)) return all;
    // Right over what it was over
    const under = was.things
      .slice(0, at)
      .findLast((one) => all.some((other) => other.id === one.id));
    return all.toSpliced(all.findIndex((one) => one.id === under?.id) + 1, 0, thing);
  }, kept);
  return { ...page, things };
}
