/** Ways of a line with slants in them. */
import { between, distance, middle, type Box, type Point } from '../canvas/geometry';
import type { Apart } from '../routing';

/** How far a line between tables goes straight out before it turns. */
const OUT = 30;
type Side = { readonly point: Point; readonly to: -1 | 1 };
const lengthOf = ([, b, c]: readonly Point[]): number =>
  b === undefined || c === undefined ? 0 : distance(b, c);
/** Of the two sides of each end, those between which the way is the shortest. */
export function entityWay(from: readonly Side[], to: readonly Side[]): Point[] {
  const ways = from.flatMap((a) =>
    to.map((b) => [
      a.point,
      { x: a.point.x + a.to * OUT, y: a.point.y },
      { x: b.point.x + b.to * OUT, y: b.point.y },
      b.point,
    ]),
  );
  return ways.toSorted((a, b) => lengthOf(a) - lengthOf(b))[0] ?? [];
}

/** The slope of the edges of an isometric drawing. */
const SLOPE = Math.tan(Math.PI / 6);
/** The corner between two points, reached with one slope and left with the other. */
export function isometricCorner(from: Point, to: Point, isDown: boolean): Point {
  const slope = isDown ? -SLOPE : SLOPE;
  const x = (to.x - from.x + (to.y - from.y) / slope) / 2;
  return { x: from.x + x, y: from.y + x * slope };
}

/** What two boxes have in common on an axis, by its middle. */
function shared(a: Box, b: Box, axis: 'x' | 'y', length: 'width' | 'height'): number | undefined {
  const [low, high] = [
    Math.max(a[axis], b[axis]),
    Math.min(a[axis] + a[length], b[axis] + b[length]),
  ];
  return low < high ? (low + high) / 2 : undefined;
}
/** Where to aim at in each of two boxes so that a line between them goes straight across or down, if one can. */
export function uprightAims(from: Box, to: Box): readonly [Point, Point] | undefined {
  const [a, b] = [middle(from), middle(to)];
  const x = shared(from, to, 'x', 'width');
  if (x !== undefined)
    return [
      { x, y: a.y },
      { x, y: b.y },
    ];
  const y = shared(from, to, 'y', 'height');
  return y === undefined
    ? undefined
    : [
        { x: a.x, y },
        { x: b.x, y },
      ];
}

/** The way without so much of its beginning. Something of it is always left. */
function cutAt(points: readonly Point[], by: number): readonly Point[] {
  const [first, second] = points;
  if (first === undefined || second === undefined || by <= 0) return points;
  const long = distance(first, second);
  if (long > by) return [between(first, second, by / long), ...points.slice(1)];
  return points.length === 2
    ? [between(first, second, 0.5), second]
    : cutAt(points.slice(1), by - long);
}
export const keptApart = (points: readonly Point[], { from, to }: Apart): Point[] =>
  cutAt(cutAt(points, from).toReversed(), to).toReversed();
