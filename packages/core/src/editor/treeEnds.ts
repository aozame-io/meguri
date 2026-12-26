/** Where the lines of a tree begin and end: in the middle of the sides that look at each other. */
import type { Box, Point } from '../canvas/geometry';
import type { LayoutName } from './layouts';

const ACROSS: ReadonlySet<LayoutName> = new Set(['treeRight', 'mind']);
const DOWN: ReadonlySet<LayoutName> = new Set(['tree', 'chart']);
type Ends = readonly [from: Point, to: Point];
const HALF = 0.5;

/** The ends of a line between two places of a tree, as parts of their boxes. None where the two are in one row. */
export function treeEnds(name: LayoutName, gap: number, from: Box, to: Box): Ends | undefined {
  if (ACROSS.has(name)) {
    if (from.x + from.width <= to.x)
      return [
        { x: 1, y: HALF },
        { x: 0, y: HALF },
      ];
    if (to.x + to.width <= from.x)
      return [
        { x: 0, y: HALF },
        { x: 1, y: HALF },
      ];
  }
  if (!DOWN.has(name)) return undefined;
  /** What hangs in a chart is gone to from the side. */
  const isHung = (one: Box, other: Box): boolean =>
    name === 'chart' && Math.abs(other.x - one.x - one.width / 2 - gap / 2) < 0.01;
  // Only the lower one can hang
  const at = (one: Box, other: Box, y: 0 | 1): Point =>
    y === 0 && isHung(other, one) ? { x: 0, y: HALF } : { x: HALF, y };
  if (from.y + from.height <= to.y) return [at(from, to, 1), at(to, from, 0)];
  if (to.y + to.height <= from.y) return [at(from, to, 0), at(to, from, 1)];
  return undefined;
}
