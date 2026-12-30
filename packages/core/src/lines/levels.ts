/** Lines that stay level or upright: with one bend of their own choice, or at a shape that they only leave squarely. */
import { holds, middle, type Box, type Point } from '../canvas/geometry';
import type { Leaning } from '../routing';
import type { Placed } from '../shapes/place';
import { meets, type Way } from './edge';

/** The name among the numbers of a shape for: lines leave it at the height that they go to, as from a lifeline. */
export const SQUARELY = 'squarely';
export const isSquare = (placed: Placed | undefined): boolean =>
  placed?.shape.params[SQUARELY] === 1;

type Axis = 'x' | 'y';
const LENGTHS = { x: 'width', y: 'height' } as const;
const isWithin = (box: Box, axis: Axis, value: number): boolean =>
  value >= box[axis] && value <= box[axis] + box[LENGTHS[axis]];

/** Where a line that comes from a place gets to the shape: straight across or down, if it can. */
export function meetsSquarely(placed: Placed, from: Point): Point {
  const { box } = placed;
  const center = middle(box);
  if (isWithin(box, 'y', from.y)) return meets(placed, from, { x: center.x, y: from.y });
  if (isWithin(box, 'x', from.x)) return meets(placed, from, { x: from.x, y: center.y });
  return meets(placed, from, center);
}

/** Whether a place lies beside a box or over or under it, not off a corner nor in it. */
export const besides = (box: Box, { x, y }: Point): boolean =>
  isWithin(box, 'x', x) !== isWithin(box, 'y', y);
export function sideTo(box: Box, { x, y }: Point): Way {
  if (isWithin(box, 'y', y)) return x < box.x ? 'w' : 'e';
  return y < box.y ? 'n' : 's';
}

/** The leanings with one piece in the middle, which a single bend moves. */
export const isLevel = (leans: Leaning | undefined): leans is 'down' | 'across' =>
  leans === 'down' || leans === 'across';

/** One end of a line: a shape as a whole, or a fixed place, which is no larger than a point. */
export type Reach = { readonly placed: Placed | undefined; readonly box: Box };

/**
 * A line with one piece across between two that go up and down (`y`), or one down between two across (`x`). The piece in
 * the middle lies halfway between the two ends, or where they lie beside each other, halfway through what they share:
 * then the line is straight. `undefined` where a corner would lie in one of the ends.
 */
export function levelWay(
  [from, to]: readonly [Reach, Reach],
  axis: Axis,
  via: Point | undefined,
): Point[] | undefined {
  const long = LENGTHS[axis];
  const [a, b] = [from.box, to.box];
  const lane =
    via?.[axis] ??
    (Math.max(a[axis], b[axis]) + Math.min(a[axis] + a[long], b[axis] + b[long])) / 2;
  const on = (box: Box): Point =>
    axis === 'y' ? { x: middle(box).x, y: lane } : { x: lane, y: middle(box).y };
  const [first, last] = [on(a), on(b)];
  const [startsLevel, endsLevel] = [isWithin(a, axis, lane), isWithin(b, axis, lane)];
  if ((!endsLevel && holds(a, last)) || (!startsLevel && holds(b, first))) return undefined;
  const corners = [...(startsLevel ? [] : [first]), ...(endsLevel ? [] : [last])];
  const start = tip(from, corners[0] ?? last, startsLevel ? first : middle(a));
  const end = tip(to, corners.at(-1) ?? first, endsLevel ? last : middle(b));
  return [start, ...corners, end];
}
const tip = ({ placed }: Reach, towards: Point, inner: Point): Point =>
  placed === undefined ? inner : meets(placed, towards, inner);
