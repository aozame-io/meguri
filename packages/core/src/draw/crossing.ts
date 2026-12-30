/** Which shapes a line goes over that it has nothing to do with. */
import { grow, type Box, type Point } from '../canvas/geometry';
import type { Shape, Thing } from '../model';
import { around, type Family, type Placed } from '../shapes/place';
import { CELL, ROW } from '../shapes/tables';
import type { Laid } from './scene';

/** So much may one reach over another before it is told. */
export const GIVE = 2;
const OF_TABLES: ReadonlySet<string> = new Set([ROW, CELL]);

/** Those that take up room of their own on the sheet. */
export const standing = (all: Iterable<Placed>): Placed[] =>
  [...all].filter(
    ({ shape, box }) =>
      shape.placed === undefined && !OF_TABLES.has(shape.shape) && box.width > 0 && box.height > 0,
  );

/** Whether a line has no business on the shape: it neither ends in it, nor in what it lies in. */
export function isStrange(family: Family, { line }: Laid, shape: Shape): boolean {
  if (shape.shape === 'group' || shape.shape === 'text') return false;
  const isIn = (outer: Thing, thing: Thing): boolean =>
    thing === outer || around(family, thing).some((one) => one === outer);
  return ![line.from, line.to].some(({ thing }) => {
    const end = family.byId.get(thing ?? '');
    return end !== undefined && (isIn(shape, end) || (end.kind === 'shape' && isIn(end, shape)));
  });
}

export function goesOver(points: readonly Point[], box: Box): boolean {
  const inner = grow(box, -GIVE);
  return points.slice(1).some((point, i) => crosses(inner, points[i] ?? point, point));
}
/** Whether the straight piece from one point to the other goes through the box. */
function crosses({ x, y, width, height }: Box, a: Point, b: Point): boolean {
  let [from, to] = [0, 1];
  const sides = [
    [a.x - b.x, a.x - x],
    [b.x - a.x, x + width - a.x],
    [a.y - b.y, a.y - y],
    [b.y - a.y, y + height - a.y],
  ] as const;
  return sides.every(([by, room]) => {
    if (by === 0) return room > 0;
    if (by < 0) from = Math.max(from, room / by);
    else to = Math.min(to, room / by);
    return from < to;
  });
}
