/** Things at another place, with all points of their lines. */
import { add, turnedCorners, type Point } from '../canvas/geometry';
import type { End, Line, Thing } from '../model';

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

/** A line and a shape in the same way. */
export function shifted(thing: Thing, by: Point): Thing {
  if (thing.kind === 'layer') return thing;
  if (thing.kind === 'line') return shiftedLine(thing, by);
  return { ...thing, box: { ...thing.box, ...add(thing.box, by) } };
}
