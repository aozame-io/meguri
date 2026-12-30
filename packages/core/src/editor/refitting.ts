/** A group is as large as what lies in it. */
import { add, boxAround, minus, turnedCorners, type Point } from '../canvas/geometry';
import type { End, Line, Page, Thing } from '../model';
import { familyOf } from '../shapes/place';

export const ZERO: Point = { x: 0, y: 0 };
const shiftedEnd = (end: End, by: Point): End =>
  end.point === undefined ? end : { ...end, point: add(end.point, by) };
export const shiftedLine = (line: Line, by: Point): Line => ({
  ...line,
  from: shiftedEnd(line.from, by),
  to: shiftedEnd(line.to, by),
  via: line.via.map((point) => add(point, by)),
});

/** What says how far a thing reaches in what it lies in. */
export function pointsOf(thing: Thing): readonly Point[] {
  if (thing.kind === 'shape') return turnedCorners(thing.box, thing.rotation);
  if (thing.kind === 'layer') return [];
  return [...thing.via, ...[thing.from, thing.to].flatMap((end) => end.point ?? [])];
}

/** The group just around what lies in it. One that is turned stays as it is. */
export function refitted(page: Page, id: string): Page {
  const family = familyOf(page.things);
  const group = family.byId.get(id);
  const inside = (family.within.get(id) ?? []).filter(
    (thing) => thing.kind !== 'shape' || thing.placed === undefined,
  );
  const box = boxAround(inside.flatMap(pointsOf));
  if (group?.kind !== 'shape' || group.rotation !== 0 || box === undefined) return page;
  const by = minus(ZERO, box);
  const isInside = new Set(inside);
  const things = page.things.map((thing): Thing => {
    if (thing === group) return { ...group, box: { ...box, ...add(group.box, box) } };
    if (!isInside.has(thing) || thing.kind === 'layer') return thing;
    if (thing.kind === 'line') return shiftedLine(thing, by);
    return { ...thing, box: { ...thing.box, ...add(thing.box, by) } };
  });
  return { ...page, things };
}
