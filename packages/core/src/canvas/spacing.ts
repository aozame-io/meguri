/** Standing as far apart as others do: between two of them, or in a row with them. */
import type { Gap } from './gaps';
import type { Box, Point } from './geometry';

type Axis = 'x' | 'y';
const SIZE = { x: 'width', y: 'height' } as const;
const OTHER = { x: 'y', y: 'x' } as const;

const start = (box: Box, axis: Axis): number => box[axis];
const end = (box: Box, axis: Axis): number => box[axis] + box[SIZE[axis]];
const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.01;

/** The two that stand before a box in its row, and the two behind it, each from the nearest one on. */
type Row = { before: Box[]; behind: Box[] };
function rowOf(box: Box, others: readonly Box[], axis: Axis, reach: number): Row {
  const across = OTHER[axis];
  const beside = others.filter(
    (one) => start(one, across) < end(box, across) && start(box, across) < end(one, across),
  );
  const [from, to] = [start(box, axis), end(box, axis)];
  const last = (limit: number): Box | undefined =>
    beside.reduce<Box | undefined>((best, one) => {
      if (end(one, axis) > limit) return best;
      return best === undefined || end(one, axis) > end(best, axis) ? one : best;
    }, undefined);
  const first = (limit: number): Box | undefined =>
    beside.reduce<Box | undefined>((best, one) => {
      if (start(one, axis) < limit) return best;
      return best === undefined || start(one, axis) < start(best, axis) ? one : best;
    }, undefined);
  const [left, right] = [last(from + reach), first(to - reach)];
  const further = left === undefined ? undefined : last(start(left, axis));
  const beyond = right === undefined ? undefined : first(end(right, axis));
  return {
    before: [left, further].flatMap((one) => one ?? []),
    behind: [right, beyond].flatMap((one) => one ?? []),
  };
}

const apart = (one: Box, next: Box, axis: Axis): number => start(next, axis) - end(one, axis);

/** How far to move a box along an axis for its gaps to be as large as others. */
export function evenly(
  box: Box,
  others: readonly Box[],
  { axis, reach }: { axis: Axis; reach: number },
): number | undefined {
  const { before, behind } = rowOf(box, others, axis, reach);
  const [left, further] = before;
  const [right, beyond] = behind;
  const [from, to] = [start(box, axis), end(box, axis)];
  const ways = [
    ...(left && right ? [(end(left, axis) + start(right, axis) - to - from) / 2] : []),
    ...(left && further && apart(further, left, axis) > 0
      ? [end(left, axis) + apart(further, left, axis) - from]
      : []),
    ...(right && beyond && apart(right, beyond, axis) > 0
      ? [start(right, axis) - apart(right, beyond, axis) - to]
      : []),
  ].filter((by) => Math.abs(by) <= reach);
  return ways.toSorted((a, b) => Math.abs(a) - Math.abs(b))[0];
}

/** The gaps that are the same on both sides of a box, or as those next to it. */
export function evenGaps(box: Box, others: readonly Box[], axis: Axis): Gap[] {
  const { before, behind } = rowOf(box, others, axis, 0.01);
  const row = [...before.toReversed(), box, ...behind];
  const at = before.length;
  const gaps = row.slice(1).map((next, i) => apart(row[i] ?? next, next, axis));
  // Those beside the box are the first to count, and the ones further out only when they are the same
  const held = [at - 1, at].filter((i) => gaps[i] !== undefined && (gaps[i] ?? 0) > 0.01);
  const same = new Set(
    held.flatMap((i) =>
      gaps.flatMap((gap, j) => (i !== j && near(gap, gaps[i] ?? 0) ? [i, j] : [])),
    ),
  );
  const across = OTHER[axis];
  return [...same]
    .toSorted((a, b) => a - b)
    .flatMap((i): Gap[] => {
      const [one, next] = [row[i], row[i + 1]];
      if (one === undefined || next === undefined) return [];
      const middle =
        (Math.max(start(one, across), start(next, across)) +
          Math.min(end(one, across), end(next, across))) /
        2;
      const point = (along: number): Point =>
        axis === 'x' ? { x: along, y: middle } : { x: middle, y: along };
      return [
        {
          side: axis === 'x' ? 'right' : 'bottom',
          from: point(end(one, axis)),
          to: point(start(next, axis)),
          length: apart(one, next, axis),
        },
      ];
    });
}
