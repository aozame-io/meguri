/** Lets the corners of a line go along when only one of its ends moves, or each another way. */
import { add, middle, minus, type Point } from '../canvas/geometry';
import type { End, Line } from '../model';
import { around, placeOf, type Family } from '../shapes/place';

/** Two ends that are nearly in line say too little of what is between them: there the corners move by half of both ways. */
const LEAST = 20;

const along = (
  at: number,
  [a, b]: readonly [number, number],
  [to, end]: readonly [number, number],
): number =>
  Math.abs(b - a) < LEAST ? at + (to - a + end - b) / 2 : to + ((at - a) * (end - to)) / (b - a);

/** `goes` is how far a thing moves on the sheet. Pieces that run across or down still do. */
export function followed(
  line: Line,
  family: Family,
  goes: (id: string | undefined) => Point | undefined,
): Line {
  const outer = around(family, line).find((one) => one.kind === 'shape');
  const { x, y } = outer?.kind === 'shape' ? placeOf(family, outer).box : { x: 0, y: 0 };
  const spotOf = ({ thing, point }: End): Point | undefined => {
    const shape = family.byId.get(thing ?? '');
    return shape?.kind === 'shape' ? minus(middle(placeOf(family, shape).box), { x, y }) : point;
  };
  const [from, to] = [spotOf(line.from), spotOf(line.to)];
  if (from === undefined || to === undefined) return line;
  const zero = { x: 0, y: 0 };
  const [start, end] = [
    add(from, goes(line.from.thing) ?? zero),
    add(to, goes(line.to.thing) ?? zero),
  ];
  return {
    ...line,
    via: line.via.map((point) => ({
      x: along(point.x, [from.x, to.x], [start.x, end.x]),
      y: along(point.y, [from.y, to.y], [start.y, end.y]),
    })),
  };
}
