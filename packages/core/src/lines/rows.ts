/** Lines between the rows of tables that stand over each other. */
import type { ThingId } from '../brands';
import { middle, type Point } from '../canvas/geometry';
import type { Placed } from '../shapes/place';

export type Find = (id: ThingId) => Placed | undefined;

/** Room for the signs of how many there are. */
const BESIDE = 40;

/** A row of a table, or of a class: as wide as what it lies in. */
const isRow = ({ shape, box }: Placed, find: Find): boolean => {
  const holder =
    shape.shape === 'text' && shape.parent !== undefined ? find(shape.parent) : undefined;
  return holder?.shape.shape === 'swimlane' && holder.box.width - box.width < 1;
};
/** Around their right: a line that goes across would run through the tables. */
export function besideRows(
  [a, b]: readonly [Placed | undefined, Placed | undefined],
  find: Find,
): Point[] | undefined {
  if (a === undefined || b === undefined || !isRow(a, find) || !isRow(b, find)) return undefined;
  const [right, far] = [a.box.x + a.box.width, b.box.x + b.box.width];
  if (Math.max(a.box.x, b.box.x) >= Math.min(right, far)) return undefined;
  const [first, last] = [middle(a.box).y, middle(b.box).y];
  const out = Math.max(right, far) + BESIDE;
  return [
    { x: right, y: first },
    { x: out, y: first },
    { x: out, y: last },
    { x: far, y: last },
  ];
}
