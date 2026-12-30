/** What on a page belongs to a text: the group that was made of it, and what somebody put there or joined to it later. */
import type { ThingId } from '../brands';
import { minus, overlaps, type Box, type Point } from '../canvas/geometry';
import { databaseIn } from '../database/tables';
import type { Page, Shape, Thing } from '../model';
import { around, familyOf, placeOf, withInner, type Family } from '../shapes/place';
import { shiftedLine } from '../shapes/shift';
import type { Scope } from '../written/scribe';
import { tellsTables, writesDrizzle } from '../written/written';

/** The outermost thing that one lies in, on its layer. */
const topOf = (family: Family, thing: Thing): Thing =>
  around(family, thing).findLast(({ kind }) => kind !== 'layer') ?? thing;

/** Whether a thing has a text of tables, in SQL or as a schema of Drizzle. */
const isSql = ({ told }: Thing): boolean =>
  told?.text !== undefined && (tellsTables(told.text) || writesDrizzle(told.text));
/** The tables on a page, where only one group tells SQL: there is no other text that they could belong to. */
function tablesFor(page: Page, group: Shape): ReadonlySet<string> {
  return isSql(group) && page.things.every((thing) => thing.id === group.id || !isSql(thing))
    ? new Set(databaseIn(page).tables.map(({ id }) => id))
    : new Set();
}
/** Shapes that stand on a layer by themselves and belong to the group: on it, or joined to what does, or tables for its SQL. */
function guestsOf(
  page: Page,
  family: Family,
  group: Shape,
  inside: ReadonlySet<string>,
): Set<ThingId> {
  const { box } = placeOf(family, group);
  // Those that other texts tell are none of this one
  const others = new Set(
    page.things.flatMap((thing) =>
      thing.kind === 'shape' && thing.told?.text !== undefined ? [topOf(family, thing).id] : [],
    ),
  );
  const isGuest = (thing: Thing | undefined): thing is Shape =>
    thing?.kind === 'shape' &&
    !thing.hidden &&
    family.byId.get(thing.parent ?? '')?.kind === 'layer' &&
    !others.has(thing.id);
  const tables = tablesFor(page, group);
  const guests = new Set(
    page.things.flatMap((thing) =>
      isGuest(thing) && (tables.has(thing.id) || overlaps(box, thing.box)) ? [thing.id] : [],
    ),
  );
  const joined = new Map<ThingId, ThingId[]>();
  const topIn = (id: string | undefined): ThingId | undefined => {
    const thing = family.byId.get(id ?? '');
    if (thing === undefined) return undefined;
    return inside.has(thing.id) ? group.id : topOf(family, thing).id;
  };
  page.things.forEach((thing) => {
    if (thing.kind !== 'line') return;
    const [a, b] = [topIn(thing.from.thing), topIn(thing.to.thing)];
    if (a === undefined || b === undefined || a === b) return;
    joined.set(a, [...(joined.get(a) ?? []), b]);
    joined.set(b, [...(joined.get(b) ?? []), a]);
  });
  const left = [group.id, ...guests];
  // oxlint-disable-next-line no-restricted-syntax -- a stack that grows while it is worked off
  for (let id = left.pop(); id !== undefined; id = left.pop())
    joined.get(id)?.forEach((other) => {
      if (guests.has(other) || !isGuest(family.byId.get(other))) return;
      guests.add(other);
      left.push(other);
    });
  return guests;
}

export function scopeOf(page: Page, group: Shape): Scope {
  const family = familyOf(page.things);
  const inside = withInner(family, [group.id]);
  const all = inside.union(withInner(family, guestsOf(page, family, group, inside)));
  const isIn = (id: ThingId | undefined): boolean => id !== undefined && all.has(id);
  const things = page.things.filter(
    (thing) =>
      thing.id !== group.id &&
      (all.has(thing.id) ||
        (thing.kind === 'line' && isIn(thing.from.thing) && isIn(thing.to.thing))),
  );
  return { family, things };
}

const shifted = (thing: Thing, by: Point): Thing => {
  if (thing.kind === 'line') return shiftedLine(thing, by);
  if (thing.kind === 'layer') return thing;
  const box: Box = { ...thing.box, x: thing.box.x + by.x, y: thing.box.y + by.y };
  return { ...thing, box };
};
/** The page with all that belongs to the text in its group, each under the key that the text has for it. */
export function gathered(
  page: Page,
  group: Shape,
  { family, things }: Scope,
  keys: ReadonlyMap<string, string>,
): Page {
  const inside = withInner(family, [group.id]);
  const corner = placeOf(family, group).box;
  const own = new Map(
    things.map((thing) => {
      const key = keys.get(thing.id);
      const told = key === undefined ? undefined : { ...thing.told, key };
      const isGuest =
        !inside.has(thing.id) && family.byId.get(thing.parent ?? '')?.kind === 'layer';
      const put = isGuest
        ? { ...shifted(thing, minus({ x: 0, y: 0 }, corner)), parent: group.id }
        : thing;
      return [thing.id, { ...put, told }];
    }),
  );
  // Behind the group, so that all of it lies together
  const moving = new Set([...own.keys()].filter((id) => !inside.has(id)));
  const last = page.things.findLastIndex(({ id }) => inside.has(id));
  const stays = (from: number, to?: number): Thing[] =>
    page.things
      .slice(from, to)
      .flatMap((thing) => (moving.has(thing.id) ? [] : [own.get(thing.id) ?? thing]));
  const guests = page.things.flatMap(({ id }) => (moving.has(id) ? (own.get(id) ?? []) : []));
  return { ...page, things: [...stays(0, last + 1), ...guests, ...stays(last + 1)] };
}
