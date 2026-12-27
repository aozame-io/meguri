/** A drawing that only takes the tables of a database, and what refers from one to another. */
import type { Diagram, Page, Shape, Thing } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import { rowsOf } from './tables';

/** What an app can hold the editor to. */
export type Only = 'database';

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
export const withTables = (family: Family, ids: readonly string[]): readonly string[] => [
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
/** Whether all that an edit brings is a table, a row of one, or a line between two. What was there before may stay. */
export const bringsOnlyTables = (before: Diagram, next: Diagram): boolean =>
  next.pages.every((page) =>
    isHeldOn(
      before.pages.find(({ id }) => id === page.id),
      page,
    ),
  );
