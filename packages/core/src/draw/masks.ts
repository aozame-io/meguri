/** Shapes that are not seen themselves, but whose form cuts what stands in front of them in the same thing. */
import type { ThingId } from '../brands';
import type { Shape, Thing } from '../model';
import type { Family } from '../shapes/place';

export const isMask = (thing: Thing): thing is Shape =>
  thing.kind === 'shape' && thing.masks === true && !thing.hidden;

/** By the list that the things stand in: one is kept from step to step while nothing in it changes. */
const known = new WeakMap<readonly Thing[], ReadonlyMap<ThingId, ThingId>>();
const NONE: ReadonlyMap<ThingId, ThingId> = new Map();

/** The mask of each thing in the list: the nearest one behind it. */
function masksIn(list: readonly Thing[]): ReadonlyMap<ThingId, ThingId> {
  const before = known.get(list);
  if (before !== undefined) return before;
  const found = new Map<ThingId, ThingId>();
  let mask: ThingId | undefined;
  list.forEach((thing) => {
    if (isMask(thing)) mask = thing.id;
    else if (mask !== undefined) found.set(thing.id, mask);
  });
  const made = found.size === 0 ? NONE : found;
  known.set(list, made);
  return made;
}
function listOf({ byId, within }: Family, { parent }: Thing): readonly Thing[] {
  const home = parent !== undefined && byId.has(parent) ? parent : undefined;
  return within.get(home) ?? [];
}

export const maskOf = (family: Family, thing: Thing): ThingId | undefined =>
  masksIn(listOf(family, thing)).get(thing.id);
/** One that has nothing in front of it is a shape like any other. */
export const doesMask = (family: Family, thing: Thing): boolean =>
  isMask(thing) &&
  masksIn(listOf(family, thing))
    .values()
    .some((id) => id === thing.id);
