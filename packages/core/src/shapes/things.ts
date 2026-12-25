/**
 * The lists of the things of a page, which are never changed: an edit makes another list. Most edits, and every step of a
 * drag, change a few things among many. Which ones is kept beside the list, so that nobody has to look for them.
 */
import type { Page, Thing } from '../model';

type Things = Page['things'];
type Kin = {
  /** The list that this one was made from, over all steps in between. */
  readonly root: Things;
  /** The places where it may have another thing than the root. */
  readonly at: ReadonlySet<number>;
};
const kin = new WeakMap<Things, Kin>();
const kinOf = (things: Things): Kin => kin.get(things) ?? { root: things, at: new Set() };

/** With more changed than this, the list is a new one, that all is worked out from. */
const FEW = 64;
const MOST = 1 / 8;

/** The list with other things at some places. Each has to have the id of the one that was there. */
export function withChanged(things: Things, changes: ReadonlyMap<number, Thing>): Things {
  const next = [...things];
  changes.forEach((thing, i) => {
    next[i] = thing;
  });
  const { root, at } = kinOf(things);
  const all = new Set([...at, ...changes.keys()]);
  if (all.size <= Math.max(FEW, things.length * MOST)) kin.set(next, { root, at: all });
  return next;
}

/** Looks only at the things at those places: a drag asks at each step, and a page may have many. */
export function changedAt(page: Page, at: Iterable<number>, change: (thing: Thing) => Thing): Page {
  const changes = new Map<number, Thing>();
  // oxlint-disable-next-line no-restricted-syntax -- takes any iterable, at each step of a drag
  for (const i of at) {
    const thing = page.things[i];
    const next = thing === undefined ? undefined : change(thing);
    if (next !== undefined && next !== thing) changes.set(i, next);
  }
  return changes.size === 0 ? page : { ...page, things: withChanged(page.things, changes) };
}

/** The places where the lists differ; nothing when neither was made from the other, or both from one. */
export function changedBetween(before: Things, now: Things): readonly number[] | undefined {
  const [was, is] = [kinOf(before), kinOf(now)];
  if (was.root !== is.root) return undefined;
  return [...new Set([...was.at, ...is.at])].filter((i) => before[i] !== now[i]);
}
/** The list that this one was made from, and the places where it differs; nothing when it was made from none. */
export function rootOf(things: Things): Kin | undefined {
  return kin.get(things);
}

const places = new WeakMap<Things, ReadonlyMap<string, number>>();
/** Where each thing is in the list. Of two with the same id, which a file may hold, the last one. */
export function placesIn(things: Things): ReadonlyMap<string, number> {
  const { root } = kinOf(things);
  const known = places.get(root);
  if (known !== undefined) return known;
  const now = new Map(root.map(({ id }, i) => [id, i]));
  places.set(root, now);
  return now;
}

/** The places of the things with these ids, also of several with the same one. */
export function placesOf(things: Things, ids: Iterable<string>): ReadonlySet<number> {
  const all = placesIn(things);
  const chosen = new Set(ids);
  if (all.size !== things.length)
    return new Set(things.flatMap(({ id }, i) => (chosen.has(id) ? [i] : [])));
  return new Set([...chosen].flatMap((id) => all.get(id) ?? []));
}

/**
 * Whether any thing of a list is of a kind, without asking each of them at every step. It may still say so right after
 * the last one became another: then what follows finds nothing to do.
 */
export function anyOf(is: (thing: Thing) => boolean): (things: Things) => boolean {
  const known = new WeakMap<Things, boolean>();
  return (things) => {
    const { root, at } = kinOf(things);
    const before = known.get(root);
    const had = before ?? root.some((thing) => is(thing));
    if (before === undefined) known.set(root, had);
    return had || at.values().some((i) => things[i] !== undefined && is(things[i]));
  };
}

const ends = new WeakMap<Things, ReadonlyMap<string, readonly number[]>>();
function endsIn(root: Things): ReadonlyMap<string, readonly number[]> {
  const known = ends.get(root);
  if (known !== undefined) return known;
  const now = new Map<string, number[]>();
  root.forEach((thing, i) => {
    if (thing.kind !== 'line') return;
    new Set([thing.from.thing, thing.to.thing]).forEach((id) => {
      if (id === undefined) return;
      const list = now.get(id);
      if (list === undefined) now.set(id, [i]);
      else list.push(i);
    });
  });
  ends.set(root, now);
  return now;
}
/** The places of the lines that end at any of the things; maybe of some more. */
export function linesAt(things: Things, ids: Iterable<string>): ReadonlySet<number> {
  const { root, at } = kinOf(things);
  const all = endsIn(root);
  // A line that changed may end somewhere else now
  return new Set([...at, ...[...ids].flatMap((id) => all.get(id) ?? [])]);
}
