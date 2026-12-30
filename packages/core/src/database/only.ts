/** A drawing that only takes the tables of a database, and what refers from one to another. */
import type { ThingId } from '../brands';
import type { Diagram, Page, Shape, Thing } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import { rowsOf } from './tables';

/** What an app can hold the editor to: the tables of a database, or where the things of the drawing stand. */
export type Only = 'database' | 'places';

/** The table that something is, or is a row of. */
export const tableAt = (family: Family, id: string | undefined): Shape | undefined => {
  const thing = family.byId.get(id ?? '');
  return thing === undefined
    ? undefined
    : [thing, ...around(family, thing)].find(
        (one): one is Shape => one.kind === 'shape' && rowsOf(family, one) !== undefined,
      );
};

/** The tables of the columns among these, and the others as they are: a column is nothing without its table. */
export const withTables = (family: Family, ids: readonly ThingId[]): readonly ThingId[] => [
  ...new Set(ids.map((id) => tableAt(family, id)?.id ?? id)),
];

function belongs(family: Family, thing: Thing): boolean {
  if (thing.kind === 'layer') return true;
  if (thing.kind === 'line')
    return [thing.from.thing, thing.to.thing].every((id) => tableAt(family, id) !== undefined);
  // What is in a group is looked at by itself
  return thing.shape === 'group' || tableAt(family, thing.id) !== undefined;
}
/** What is not the same any more has to be looked at again: also a column that has left its table. */
const formOf = (thing: Thing | undefined): string | undefined =>
  thing?.kind === 'shape' ? `${thing.shape} ${thing.parent ?? ''}` : thing?.kind;

function isHeldOn(before: Page | undefined, next: Page): boolean {
  if (before?.things === next.things) return true;
  const known = new Map(before?.things.map((thing) => [thing.id, formOf(thing)]));
  const fresh = next.things.filter((thing) => known.get(thing.id) !== formOf(thing));
  if (fresh.length === 0) return true;
  const family = familyOf(next.things);
  return fresh.every((thing) => belongs(family, thing));
}
type Stays = readonly [Thing['kind'], unknown];
/** A thing without its place. A line still says what it joins, and not at which side. */
function apartFromPlace(thing: Thing): Stays {
  if (thing.kind === 'layer') return ['layer', thing];
  if (thing.kind === 'shape') {
    const { box: _box, ...own } = thing;
    return ['shape', own];
  }
  const { from, to, via: _via, passage: _passage, textAt: _at, textBy: _by, ...own } = thing;
  return ['line', { ...own, from: from.thing, to: to.thing }];
}
const areSame = (one: object, other: object): boolean =>
  JSON.stringify(one) === JSON.stringify(other);
const thingsIn = ({ pages }: Diagram): readonly Thing[] => pages.flatMap(({ things }) => things);
/** All but what stands on the pages. */
const bareOf = ({ pages, ...all }: Diagram) => [
  all,
  pages.map(({ things: _things, guides: _guides, ...page }) => page),
];
/** Whether an edit only puts things elsewhere on their pages. */
function movesOnly(before: Diagram, next: Diagram): boolean {
  const [old, now] = [thingsIn(before), thingsIn(next)];
  return (
    old.length === now.length &&
    old.every((thing, i) => {
      const own = now[i];
      return (
        own !== undefined && (own === thing || areSame(apartFromPlace(thing), apartFromPlace(own)))
      );
    }) &&
    areSame(bareOf(before), bareOf(next))
  );
}
/** Whether all that an edit brings is a table, a row of one, or a line between two. What was there before may stay. */
const bringsOnlyTables = (before: Diagram, next: Diagram): boolean =>
  next.pages.every((page) =>
    isHeldOn(
      before.pages.find(({ id }) => id === page.id),
      page,
    ),
  );
/** Whether the app lets that edit be. */
export const isLet = (only: Only | undefined, before: Diagram, next: Diagram): boolean => {
  if (only === 'places') return movesOnly(before, next);
  return only === undefined || bringsOnlyTables(before, next);
};
