/** Keeps containers in order that lay out what lies in them: after each edit that has to do with one, it does so anew. */
import { add, boxAround, turnedCorners, type Box, type Point } from '../canvas/geometry';
import { canCalculate } from '../engine/engine';
import type { Page, Shape, Thing } from '../model';
import type { Ordering } from '../ordering';
import { around, familyOf, type Family } from '../shapes/place';
import { anyOf } from '../shapes/things';
import { movedLine, patched } from './edits';
import { canBeLaidOut, laidOut } from './layouts';
import { roomOf } from './stackSizes';

/** Between the edge of the container and what lies in it. */
const PADDING = 20;
const hasOrders = anyOf((thing) => thing.kind === 'shape' && thing.ordering !== undefined);

/** What is in the order: all that lies in the container and the lines between those, as one text to compare. */
const joined = (page: Page, ids: ReadonlySet<string>): string =>
  page.things
    .flatMap((thing) =>
      thing.kind === 'line' && ids.has(thing.from.thing ?? '') && ids.has(thing.to.thing ?? '')
        ? [`${thing.id} ${thing.from.thing ?? ''} ${thing.to.thing ?? ''}`]
        : [],
    )
    .join('\n');
const inner = (family: Family, id: string): readonly Thing[] => family.within.get(id) ?? [];
function isAsBefore(home: Shape, before: Page, was: Family, after: Page, now: Family): boolean {
  if (was.byId.get(home.id) !== home) return false;
  const [old, all] = [inner(was, home.id), inner(now, home.id)];
  if (old.length !== all.length || old.some((thing, i) => thing !== all[i])) return false;
  const ids = new Set(all.map(({ id }) => id));
  return joined(before, ids) === joined(after, ids);
}

const boundsOf = ({ box, rotation }: Shape): Box =>
  boxAround(
    rotation === 0
      ? [box, add(box, { x: box.width, y: box.height })]
      : turnedCorners(box, rotation),
  ) ?? box;
const laidIn = (page: Page, id: string): Shape[] =>
  page.things.flatMap((thing) =>
    thing.parent === id && thing.kind === 'shape' && canBeLaidOut(thing) ? [thing] : [],
  );

/** One container, as large as what lies in it asks for. */
function inOrder(page: Page, home: Shape, ordering: Ordering): Page {
  const boxes = new Map(laidIn(page, home.id).map((shape) => [shape.id, boundsOf(shape)]));
  if (boxes.size === 0) return page;
  const next = laidOut(page, boxes, ordering.by, ordering);
  const bounds = laidIn(next, home.id).map(boundsOf);
  const all = boxAround(bounds.flatMap((box) => [box, add(box, { x: box.width, y: box.height })]));
  if (all === undefined) return page;
  const [across, down] = [roomOf(home, 'width').start, roomOf(home, 'height').start];
  const by: Point = {
    x: Math.round(across + PADDING - all.x),
    y: Math.round(down + PADDING - all.y),
  };
  const size = {
    width: Math.ceil(across + all.width + 2 * PADDING),
    height: Math.ceil(down + all.height + 2 * PADDING),
  };
  const isPlaced = by.x === 0 && by.y === 0;
  const isSized = home.box.width === size.width && home.box.height === size.height;
  if (isPlaced && isSized) return next;
  return patched(
    next,
    [home.id, ...inner(familyOf(next.things), home.id).map(({ id }) => id)],
    (thing) => {
      if (thing.id === home.id)
        return thing.kind !== 'shape' || isSized
          ? thing
          : { ...thing, box: { ...thing.box, ...size } };
      if (isPlaced) return thing;
      if (thing.kind === 'line') return movedLine(thing, by);
      return thing.kind === 'shape' && boxes.has(thing.id)
        ? { ...thing, box: { ...thing.box, ...add(thing.box, by) } }
        : thing;
    },
  );
}

export function ordered(before: Page, after: Page): Page {
  if (before === after || !hasOrders(after.things)) return after;
  const [was, now] = [familyOf(before.things), familyOf(after.things)];
  const depthOf = (thing: Thing): number => around(now, thing).length;
  const homes = after.things.flatMap((thing) =>
    thing.kind === 'shape' &&
    thing.ordering !== undefined &&
    thing.stack === undefined &&
    !thing.collapsed &&
    // Places in a turned container are not those on the sheet
    [thing, ...around(now, thing)].every((one) => one.kind !== 'shape' || one.rotation === 0) &&
    (thing.ordering.by !== 'organic' || canCalculate()) &&
    !isAsBefore(thing, before, was, after, now)
      ? [thing]
      : [],
  );
  // What lies deepest first: it is as large then as the outer one has to know
  return homes
    .toSorted((a, b) => depthOf(b) - depthOf(a))
    .reduce((page, { id }) => {
      const home = familyOf(page.things).byId.get(id);
      return home?.kind === 'shape' && home.ordering !== undefined
        ? inOrder(page, home, home.ordering)
        : page;
    }, after);
}
