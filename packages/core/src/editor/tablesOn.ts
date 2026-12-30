/** The tables of a database among what is drawn. */
import { NO_THING, type ThingId } from '../brands';
import { databaseIn } from '../database/tables';
import { around, withInner } from '../shapes/place';
import type { Scope } from '../written/scribe';

/** The tables with all that lies around and in them, and the lines between them. */
export function tablesOn({ family, things }: Scope): Scope {
  const { tables } = databaseIn({ things });
  const tops = tables.map(({ id }) => {
    const table = family.byId.get(id);
    const above = table && around(family, table).findLast(({ kind }) => kind !== 'layer');
    return above?.id ?? id;
  });
  const all = withInner(family, tops);
  const isIn = (id: ThingId | undefined): boolean => all.has(id ?? NO_THING);
  return {
    family,
    things: things.filter(
      (thing) =>
        all.has(thing.id) ||
        (thing.kind === 'line' && isIn(thing.from.thing) && isIn(thing.to.thing)),
    ),
  };
}

/** Whether there are tables, and nothing beside them. */
export const areAllTables = (scope: Scope): boolean =>
  scope.things.length > 0 && tablesOn(scope).things.length === scope.things.length;
