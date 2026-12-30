/** Where things of a text go when others were moved by hand: those stay, and new ones come beside what they are joined to. */
import { NO_THING, type ThingId } from '../brands';
import { add, grow, minus, overlaps, type Box, type Point } from '../canvas/geometry';
import type { End, Shape, Thing } from '../model';

type Keyed = ReadonlyMap<string, Thing>;
const shapeIn = (all: Keyed, thing: Thing): Shape | undefined => {
  const found = all.get(thing.told?.key ?? '');
  return found?.kind === 'shape' ? found : undefined;
};
const NEAR = 1;
/** Room around a new shape. */
const APART = 20;
const PAD = 20;
const BELOW = 50;

/** Whether somebody moved one of the shapes, and not only all of them together. */
export function isMoved(things: readonly Thing[], before: Keyed): boolean {
  const shifts = new Map<string | undefined, Point>();
  return things.some((thing) => {
    const was = shapeIn(before, thing);
    if (thing.kind !== 'shape' || was === undefined || thing.placed !== undefined) return false;
    if (thing.parent !== was.parent) return true;
    const by = minus(thing.box, was.box);
    const first = shifts.get(thing.parent);
    if (first === undefined) shifts.set(thing.parent, by);
    return first !== undefined && Math.hypot(first.x - by.x, first.y - by.y) > NEAR;
  });
}

/** The box on the page, only larger or smaller where its text is another one now. A table grows down, as its columns do. */
function sized(own: Box, was: Box | undefined, is: Box, isTable: boolean): Box {
  if (was === undefined || (was.width === is.width && was.height === is.height)) return own;
  if (own.width !== was.width || own.height !== was.height) return own;
  if (isTable) return { ...own, width: is.width, height: is.height };
  return {
    x: own.x + (own.width - is.width) / 2,
    y: own.y + (own.height - is.height) / 2,
    width: is.width,
    height: is.height,
  };
}

/** The columns of a table from above, by their ids. */
const rowsIn = (all: Iterable<Thing>, table: string): string =>
  [...all]
    .filter((thing): thing is Shape => thing.kind === 'shape' && thing.parent === table)
    .toSorted((a, b) => a.box.y - b.box.y)
    .map(({ id }) => id)
    .join(' ');

/** Where the text would have a line end is for the places that it would give the shapes. */
const endFor = (is: End, was: End | undefined, own: End | undefined): End =>
  own !== undefined && was?.thing === is.thing ? own : { ...is, at: undefined };

/**
 * What a text tells now, with the places that its things have on the page. `known` are those, and `before` is what the
 * text told until now, all by their keys.
 */
export function inPlace(now: readonly Thing[], before: Keyed, known: Keyed): Thing[] {
  const boxes = new Map<ThingId, Box>();
  const laid = new Map(now.map((thing) => [thing.id, thing]));
  const parentOf = (id: ThingId): string | undefined => laid.get(id)?.parent;
  const isFixed = (thing: Shape): boolean => {
    const [own, was] = [shapeIn(known, thing), shapeIn(before, thing)];
    return own !== undefined && (own.parent === thing.parent || was?.parent === thing.parent);
  };
  const shapes = now.filter((thing): thing is Shape => thing.kind === 'shape');
  const stacks = new Set(shapes.flatMap(({ id, stack }) => (stack === undefined ? [] : [id])));
  /** Tables with other columns than before, or with the same ones in another order. */
  const turned = new Set(
    [...stacks].filter((id) => rowsIn(now, id) !== rowsIn(before.values(), id)),
  );
  const fresh = shapes.filter((thing) => {
    if (thing.placed !== undefined) return false;
    if (turned.has(thing.parent ?? NO_THING)) {
      // The columns stand as the text has them, one below the other
      boxes.set(thing.id, thing.box);
      return false;
    }
    const own = shapeIn(known, thing);
    if (own === undefined || !isFixed(thing)) return true;
    boxes.set(
      thing.id,
      sized(own.box, shapeIn(before, thing)?.box, thing.box, stacks.has(thing.id)),
    );
    return false;
  });
  const freshIds = new Set(fresh.map(({ id }) => id));
  const besideIn = (parent: string | undefined): Box[] =>
    [...boxes].flatMap(([id, box]) => (parentOf(id) === parent ? [box] : []));
  /** A thing and all that it lies in. */
  const outward = (id: ThingId | undefined): readonly ThingId[] =>
    id === undefined ? [] : [id, ...outward(laid.get(id)?.parent)];
  /** The ends of the lines, with what they lie in: a relation joins the columns of two tables. */
  const joins = now.flatMap((thing) =>
    thing.kind === 'line' ? [[outward(thing.from.thing), outward(thing.to.thing)] as const] : [],
  );
  const neighbors = (id: ThingId): readonly ThingId[] =>
    joins.flatMap(([from, to]) => {
      const [isFrom, isTo] = [from.includes(id), to.includes(id)];
      if (isFrom === isTo) return [];
      return isFrom ? to : from;
    });
  const place = (shape: Shape): void => {
    const beside = neighbors(shape.id).find((id) => boxes.has(id) && parentOf(id) === shape.parent);
    const others = besideIn(shape.parent);
    const near = laid.get(beside ?? NO_THING);
    let spot: Point = shape.box;
    if (near?.kind === 'shape')
      spot = add(boxes.get(near.id) ?? near.box, minus(shape.box, near.box));
    else if (others.length > 0)
      spot = {
        x: Math.min(...others.map(({ x }) => x)),
        y: Math.max(...others.map(({ y, height }) => y + height)) + BELOW,
      };
    const { width, height } = shape.box;
    const isTaken = (): boolean =>
      others.some((box) => overlaps(grow(box, APART - 1), { ...spot, width, height }));
    // oxlint-disable-next-line no-restricted-syntax -- goes on until a place is free
    while (isTaken()) spot = { x: spot.x + APART, y: spot.y };
    boxes.set(shape.id, { ...shape.box, x: spot.x, y: spot.y });
  };
  // What is joined to one that has a place comes first, and then what is joined to that
  // oxlint-disable-next-line no-restricted-syntax -- each turn places one, until none is left
  while (freshIds.size > 0) {
    const [first] = freshIds;
    const next = [...freshIds].find((id) => neighbors(id).some((one) => boxes.has(one))) ?? first;
    const shape = laid.get(next ?? NO_THING);
    freshIds.delete(next ?? NO_THING);
    // What is in a new group is laid out in it already
    if (shape?.kind === 'shape' && fresh.some(({ id }) => id === shape.parent))
      boxes.set(shape.id, shape.box);
    else if (shape?.kind === 'shape') place(shape);
  }
  // A group is as large as it has to be for what came into it
  shapes.toReversed().forEach((group) => {
    const own = boxes.get(group.id);
    const inner = besideIn(group.id);
    if (own === undefined || !fresh.some(({ parent }) => parent === group.id)) return;
    const right = Math.max(...inner.map(({ x, width }) => x + width)) + PAD;
    const bottom = Math.max(...inner.map(({ y, height }) => y + height)) + PAD;
    boxes.set(group.id, {
      ...own,
      width: Math.max(own.width, right),
      height: Math.max(own.height, bottom),
    });
  });

  return now.map((thing): Thing => {
    const own = known.get(thing.told?.key ?? '');
    const was = before.get(thing.told?.key ?? '');
    if (thing.kind === 'shape') {
      const box = boxes.get(thing.id);
      if (box !== undefined) return { ...thing, box };
      return own?.kind === 'shape' ? { ...thing, box: own.box, placed: own.placed } : thing;
    }
    if (thing.kind === 'layer') return thing;
    const line = own?.kind === 'line' ? own : undefined;
    const old = was?.kind === 'line' ? was : undefined;
    return {
      ...thing,
      from: endFor(thing.from, old?.from, line?.from),
      to: endFor(thing.to, old?.to, line?.to),
      ...(line === undefined ? {} : { parent: line.parent, via: line.via }),
      ...(line === undefined ? {} : { textAt: line.textAt, textBy: line.textBy }),
    };
  });
}
