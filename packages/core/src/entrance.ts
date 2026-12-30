/**
 * How the things of a slide come up while it is shown to others: one turn after the other, each with a press. What says
 * nothing of it is there from the beginning.
 */
import type { ThingId } from './brands';
import type { Page, Thing } from './model';
import { around, familyOf, type Family } from './shapes/place';

/** At once, slowly out of the paper, or that and a little upwards. */
export const ENTRANCES = ['once', 'fade', 'rise'] as const;
export type Entrance = {
  /** Which press brings it, counted from 1. All with the same number come together. */
  readonly turn: number;
  readonly as: (typeof ENTRANCES)[number];
};
/** How long it takes, in milliseconds. */
export const ENTRANCE_TIME = 400;
/** How far a thing rises, in pixels of the slide. */
export const RISE = 24;

type Coming = ReadonlyMap<ThingId, Entrance>;
/** The later of two; with the same turn, the one that is asked first. */
const later = (a: Entrance | undefined, b: Entrance | undefined): Entrance | undefined =>
  a === undefined || (b !== undefined && b.turn > a.turn) ? b : a;

function entranceOf(family: Family, thing: Thing): Entrance | undefined {
  const own = [thing, ...around(family, thing)].reduce<Entrance | undefined>(
    (last, { enters }) => later(last, enters),
    undefined,
  );
  if (thing.kind !== 'line') return own;
  // A line is not seen without what it is tied to
  return [thing.from, thing.to].reduce((last, end) => {
    const tied = end.thing === undefined ? undefined : family.byId.get(end.thing);
    // One that is tied to another line goes by its own
    return tied === undefined || tied.kind === 'line'
      ? last
      : later(last, entranceOf(family, tied));
  }, own);
}
/**
 * When everything on a slide comes that is not there from the beginning, by id: with what it lies in, and a line with what
 * it is tied to. The turns are 1, 2, 3 and so on, whatever numbers the slide has.
 */
export function comingOn(page: Page): Coming {
  if (page.slide === undefined || page.things.every(({ enters }) => enters === undefined))
    return new Map();
  const family = familyOf(page.things);
  const found = page.things.flatMap((thing): [ThingId, Entrance][] => {
    const entrance = thing.kind === 'layer' ? undefined : entranceOf(family, thing);
    return entrance === undefined ? [] : [[thing.id, entrance]];
  });
  const numbers = [...new Set(found.map(([, { turn }]) => turn))].toSorted((a, b) => a - b);
  return new Map(found.map(([id, { turn, as }]) => [id, { as, turn: numbers.indexOf(turn) + 1 }]));
}
/** How many presses it takes until all is there. */
export const turnsIn = (coming: Coming): number =>
  Math.max(0, ...[...coming.values()].map(({ turn }) => turn));

/** The slide after so many presses. */
export function pageAfter(page: Page, turns: number): Page {
  const coming = comingOn(page);
  if (turnsIn(coming) <= turns) return page;
  return {
    ...page,
    things: page.things.map((thing) =>
      (coming.get(thing.id)?.turn ?? 0) > turns ? { ...thing, hidden: true } : thing,
    ),
  };
}
