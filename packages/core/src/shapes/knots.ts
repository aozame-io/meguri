/**
 * Forms drawn with the pen: points with a handle before and after each, by which the way bends there. They are written as
 * parts of the width and height of the shape, so that they are pulled larger with it.
 */
import { add, between, distance, minus, samePoint, type Box, type Point } from '../canvas/geometry';
import { CLOSE, type Move, type Path } from './path';

/** A point of the way. Without handles the pieces beside it go straight there. */
export type Knot = {
  readonly at: Point;
  /** Where the way comes from. */
  readonly before?: Point | undefined;
  /** Where it goes on to. */
  readonly after?: Point | undefined;
};
/** How several forms are made one. */
export const COMBINES = ['unite', 'subtract', 'intersect', 'exclude'] as const;
export type Combine = (typeof COMBINES)[number];
export type Way = {
  readonly knots: readonly Knot[];
  /** Whether it goes back to its first point. */
  readonly closed: boolean;
  /**
   * Where in the knots further rings begin, after the first one: a hole, which goes the other way around, or a part that
   * lies apart. Left out, there is only one.
   */
  readonly starts?: readonly number[] | undefined;
  /** What it was made of, from the back to the front, so that each can still be moved. Any other change loses them. */
  readonly made?: Made | undefined;
};
export type Made = { readonly how: Combine; readonly of: readonly Way[] };

/** From where to where the knots are of one ring, for each ring. */
export const spansOf = ({ knots, starts = [] }: Way): [number, number][] =>
  [0, ...starts].map((start, i) => [start, starts[i] ?? knots.length]);
/** The knot before or after that one, in the same ring. Nothing beyond the ends of an open one. */
export function besideKnot(way: Way, index: number, by: 1 | -1): number | undefined {
  const span = spansOf(way).find(([from, to]) => index >= from && index < to);
  if (span === undefined) return undefined;
  const [from, to] = span;
  const next = index + by;
  if (next >= from && next < to) return next;
  return way.closed && to - from > 1 ? (by === 1 ? from : to - 1) : undefined;
}

/** Two neighbors, and the place of the piece between them. */
type Piece = { readonly index: number; readonly from: Knot; readonly to: Knot };
export function piecesOf(way: Way): Piece[] {
  return way.knots.flatMap((from, index) => {
    const next = besideKnot(way, index, 1);
    const to = next === undefined ? undefined : way.knots[next];
    return to === undefined ? [] : [{ index, from, to }];
  });
}
const isStraight = ({ from, to }: Piece): boolean =>
  from.after === undefined && to.before === undefined;

/** The points of a piece as a curve has them. */
const curveOf = ({ from, to }: Piece): readonly [Point, Point, Point, Point] => [
  from.at,
  from.after ?? from.at,
  to.before ?? to.at,
  to.at,
];

export function pathOfWay(way: Way): Path {
  const pieces = piecesOf(way);
  return spansOf(way).flatMap(([start, end]): Move[] => {
    const first = way.knots[start];
    if (first === undefined) return [];
    const moves: Move[] = [{ by: 'jump', to: first.at }];
    pieces
      .filter(({ index }) => index >= start && index < end)
      .forEach((piece) => {
        const [, one, two, to] = curveOf(piece);
        if (!isStraight(piece)) moves.push({ by: 'curve', one, two, to });
        // What closes a straight one is drawn by closing it
        else if (piece.to !== first) moves.push({ by: 'line', to });
      });
    if (way.closed) moves.push(CLOSE);
    return moves;
  });
}

const knotAt = ({ at, before, after }: Knot, put: (point: Point) => Point): Knot => ({
  at: put(at),
  ...(before === undefined ? {} : { before: put(before) }),
  ...(after === undefined ? {} : { after: put(after) }),
});
export const wayAt = (way: Way, put: (point: Point) => Point): Way => ({
  ...way,
  knots: way.knots.map((knot) => knotAt(knot, put)),
  ...(way.made === undefined
    ? {}
    : { made: { ...way.made, of: way.made.of.map((one) => wayAt(one, put)) } }),
});

type Curve = readonly [number, number, number, number];
const along = ([a, b, c, d]: Curve, t: number): number => {
  const s = 1 - t;
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
};
/** Where a curve turns back, in one direction. */
function turnsOf([a, b, c, d]: Curve): number[] {
  const [square, linear, fixed] = [d - 3 * c + 3 * b - a, 2 * (c - 2 * b + a), b - a];
  if (Math.abs(square) < 1e-9) return Math.abs(linear) < 1e-9 ? [] : [-fixed / linear];
  const root = Math.sqrt(linear * linear - 4 * square * fixed);
  return Number.isNaN(root)
    ? []
    : [(-linear + root) / (2 * square), (-linear - root) / (2 * square)];
}
function reach(curves: readonly Curve[], ends: readonly number[]): [number, number] {
  const all = [
    ...ends,
    ...curves.flatMap((curve) =>
      turnsOf(curve)
        .filter((t) => t > 0 && t < 1)
        .map((t) => along(curve, t)),
    ),
  ];
  return [Math.min(...all), Math.max(...all)];
}
/** What the way takes up, without its handles. */
export function boundsOfWay(way: Way): Box {
  if (way.knots.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const curves = piecesOf(way).map(curveOf);
  const side = (name: 'x' | 'y'): [number, number] =>
    reach(
      curves.map(([a, b, c, d]): Curve => [a[name], b[name], c[name], d[name]]),
      way.knots.map(({ at }) => at[name]),
    );
  const [[left, right], [top, bottom]] = [side('x'), side('y')];
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** So fine that nothing is seen of it, and short enough for a file. */
const part = (length: number, side: number): number =>
  side < 1e-6 ? 0 : Math.round((length / side) * 1e5) / 1e5;
/** The way as parts of the box that it takes up, and that box. */
export function framedWay(way: Way): { way: Way; box: Box } {
  const box = boundsOfWay(way);
  const { x, y, width, height } = box;
  const put = (point: Point): Point => ({
    x: part(point.x - x, width),
    y: part(point.y - y, height),
  });
  return { way: wayAt(way, put), box };
}
/** The way back: its points in a box of that size. */
export const sizedWay = (way: Way, width: number, height: number): Way =>
  wayAt(way, ({ x, y }) => ({ x: x * width, y: y * height }));

const mirrored = (point: Point, around: Point): Point => minus(add(around, around), point);
export type Handle = 'after' | 'before';
const OTHER = { after: 'before', before: 'after' } as const;
/** Whether both handles lie on one line through the point, so that the way has no corner there. */
export function isSmooth({ at, before, after }: Knot): boolean {
  if (before === undefined || after === undefined) return false;
  const [a, b] = [minus(before, at), minus(after, at)];
  const [long, other] = [Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)];
  if (long === 0 || other === 0) return false;
  return (a.x * b.x + a.y * b.y) / (long * other) < -0.999;
}
/** The point with a handle put somewhere. The other one turns with it where the way is smooth, unless it is to stay. */
export function pulled(knot: Knot, handle: Handle, to: Point, alone = false): Knot {
  const other = knot[OTHER[handle]];
  if (alone || other === undefined || !isSmooth(knot)) return { ...knot, [handle]: to };
  const reached = distance(knot.at, to);
  const turned =
    reached === 0
      ? other
      : between(knot.at, mirrored(to, knot.at), distance(knot.at, other) / reached);
  return { ...knot, [handle]: to, [OTHER[handle]]: turned };
}
/** A new point with handles as far on both sides, as a pull with the pen makes it. */
export const smoothKnot = (at: Point, after: Point): Knot =>
  samePoint(at, after) ? { at } : { at, before: mirrored(after, at), after };
export const movedKnot = (knot: Knot, by: Point): Knot => knotAt(knot, (point) => add(point, by));

const replacedKnot = (way: Way, index: number, knots: readonly Knot[]): Way => ({
  closed: way.closed,
  ...(way.starts === undefined
    ? {}
    : { starts: way.starts.map((start) => (start > index ? start + knots.length - 1 : start)) }),
  knots: way.knots.flatMap((knot, i) => (i === index ? knots : [knot])),
});
/** Without one of its rings. */
function withoutRing(way: Way, [from, to]: readonly [number, number]): Way | undefined {
  const starts = [0, ...(way.starts ?? [])]
    .filter((start) => start !== from)
    .map((start) => (start > from ? start - (to - from) : start))
    .filter((start) => start > 0);
  const knots = way.knots.filter((_, i) => i < from || i >= to);
  return knots.length < 2
    ? undefined
    : { knots, closed: way.closed, ...(starts.length === 0 ? {} : { starts }) };
}
export const withKnot = (way: Way, index: number, knot: Knot): Way =>
  replacedKnot(way, index, [knot]);
/** Fewer than two are no way any more, and in a form of several rings that one goes. */
export function withoutKnot(way: Way, index: number): Way | undefined {
  const span = spansOf(way).find(([from, to]) => index >= from && index < to);
  if (span === undefined) return way;
  return span[1] - span[0] < 3 ? withoutRing(way, span) : replacedKnot(way, index, []);
}

/** The point with a corner instead of its bend, or a bend that suits its neighbors. */
export function turnedKnot(way: Way, index: number): Way {
  const knot = way.knots[index];
  if (knot === undefined) return way;
  const { at } = knot;
  if (knot.before !== undefined || knot.after !== undefined) return withKnot(way, index, { at });
  const beside = (by: 1 | -1): Point => way.knots[besideKnot(way, index, by) ?? index]?.at ?? at;
  const [last, next] = [beside(-1), beside(1)];
  const whole = distance(last, next);
  if (whole === 0) return way;
  const toward = minus(next, last);
  const by = (length: number): Point => ({
    x: at.x + (toward.x / whole) * length,
    y: at.y + (toward.y / whole) * length,
  });
  return withKnot(way, index, {
    at,
    before: by(-distance(at, last) / 3),
    after: by(distance(at, next) / 3),
  });
}

/** The way with one more point in that piece, `t` of its length from its beginning. It goes where it went before. */
export function dividedWay(way: Way, index: number, t = 0.5): Way {
  const piece = piecesOf(way).find((one) => one.index === index);
  if (piece === undefined) return way;
  const { from, to } = piece;
  if (isStraight(piece))
    return replacedKnot(way, index, [from, { at: between(from.at, to.at, t) }]);
  const [a, b, c, d] = curveOf(piece);
  const [ab, bc, cd] = [between(a, b, t), between(b, c, t), between(c, d, t)];
  const [before, after] = [between(ab, bc, t), between(bc, cd, t)];
  const last = way.knots.indexOf(to);
  const next = withKnot(way, last, { ...to, before: cd });
  return replacedKnot(next, index, [
    { ...(next.knots[index] ?? from), after: ab },
    { at: between(before, after, t), before, after },
  ]);
}

const near = (a: Point, b: Point): boolean => distance(a, b) < 1e-3;
/** The outline of a form as points that can be moved. Nothing for one that is drawn in several strokes. */
export function wayOfPath(path: Path): Way | undefined {
  const knots: Knot[] = [];
  let closed = false;
  // oxlint-disable-next-line no-restricted-syntax -- stops at a move that is no part of a single ring
  for (const [i, move] of path.entries()) {
    if (move.by === 'close') {
      if (i !== path.length - 1) return undefined;
      closed = true;
    } else if (move.by === 'jump') {
      if (i !== 0) return undefined;
      knots.push({ at: move.to });
    } else {
      const last = knots.at(-1);
      if (last === undefined) return undefined;
      const isCurve = move.by === 'curve';
      if (isCurve && !near(move.one, last.at))
        knots[knots.length - 1] = { ...last, after: move.one };
      const bends = isCurve && !near(move.two, move.to);
      // A corner that is not rounded any more leaves two points on one spot
      if (near(last.at, move.to) && !bends) continue;
      knots.push(bends ? { at: move.to, before: move.two } : { at: move.to });
    }
  }
  const [first, last] = [knots[0], knots.at(-1)];
  if (first === undefined || last === undefined || knots.length < 2) return undefined;
  if (!closed || knots.length < 3 || !near(first.at, last.at)) return { knots, closed };
  const { before } = last;
  return {
    knots: [{ ...first, ...(before === undefined ? {} : { before }) }, ...knots.slice(1, -1)],
    closed,
  };
}
