/** What a round eraser leaves of a form: a bite out of one that is filled, and gaps in one that is only a line. */
import { boxAround, distance, grow, overlaps, type Point } from '../canvas/geometry';
import { outlineOf, thinned, type Dab } from './brushStroke';
import { combined } from './combine';
import { boundsOfWay, pathOfWay, type Way } from './knots';
import { pointOf, sliced, type Piece } from './meeting';
import { curvesOf, ringed, ringsOfWay, wayAlong } from './parting';

export type Rubber = {
  /** Where it went. */
  readonly points: readonly Point[];
  readonly half: number;
};

/** How far a point is from the way that the eraser went. */
function awayFrom(points: readonly Point[], point: Point): number {
  const [first] = points;
  if (first === undefined) return Infinity;
  return points.slice(1).reduce(
    (least, b, i) => {
      const a = points[i] ?? b;
      const [x, y] = [b.x - a.x, b.y - a.y];
      const long = x * x + y * y;
      const t = long === 0 ? 0 : ((point.x - a.x) * x + (point.y - a.y) * y) / long;
      const by = Math.min(1, Math.max(0, t));
      return Math.min(least, distance(point, { x: a.x + x * by, y: a.y + y * by }));
    },
    distance(first, point),
  );
}

/** The parts of a piece that are left, from where to where along it. */
function leftOf(piece: Piece, isGone: (point: Point) => boolean, step: number): [number, number][] {
  const [a, b, c, d] = piece.curve;
  const long = distance(a, b) + distance(b, c) + distance(c, d);
  const count = Math.min(2000, Math.max(8, Math.ceil(long / step)));
  const goneAt = (t: number): boolean => isGone(pointOf(piece, t));
  /** Where it changes between two places, as exact as can be seen. */
  const edge = (from: number, to: number, was: boolean): number =>
    Array.from({ length: 20 }).reduce<[number, number]>(
      ([low, high]) => {
        const half = (low + high) / 2;
        return goneAt(half) === was ? [half, high] : [low, half];
      },
      [from, to],
    )[0];
  const stops = Array.from({ length: count }, (_, i) => (i + 1) / count);
  const parts: [number, number][] = [];
  let was = goneAt(0);
  let begin = 0;
  stops.forEach((t, i) => {
    const is = goneAt(t);
    if (is !== was) {
      const at = edge(i / count, t, was);
      if (is) parts.push([begin, at]);
      else begin = at;
    }
    was = is;
  });
  if (!was) parts.push([begin, 1]);
  return parts.filter(([from, to]) => to - from > 1e-6);
}

function lineLeft(way: Way, { points, half }: Rubber): Way | undefined {
  const isGone = (point: Point): boolean => awayFrom(points, point) < half;
  const ways = ringsOfWay(way).flatMap((ring) => {
    const parts = curvesOf(ring).flatMap((piece) =>
      leftOf(piece, isGone, half / 4).map(([from, to]) => ({
        part: from === 0 && to === 1 ? piece : sliced(piece, from, to),
        isBegun: from > 0,
        isEnded: to < 1,
      })),
    );
    const runs: Piece[][] = [];
    parts.forEach(({ part, isBegun }, i) => {
      const last = runs.at(-1);
      if (last === undefined || isBegun || parts[i - 1]?.isEnded === true) runs.push([part]);
      else last.push(part);
    });
    // Around a closed one, what is left goes on over the point where it began
    const [first, ...others] = runs;
    const last = others.at(-1);
    const isAround = ring.closed && parts.at(-1)?.isEnded === false && parts[0]?.isBegun === false;
    const joined =
      isAround && first !== undefined && last !== undefined
        ? [...others.slice(0, -1), [...last, ...first]]
        : runs;
    return joined.map(wayAlong);
  });
  return ringed(ways);
}

const isNear = (way: Way, { points, half }: Rubber): boolean => {
  const box = boxAround(points);
  return box !== undefined && overlaps(grow(box, half), grow(boundsOfWay(way), 0.01));
};
const isWhole = (way: Way, { points, half }: Rubber): boolean =>
  !curvesOf(way).some((piece) => {
    const step = half / 4;
    const [from, to] = [piece.curve[0], piece.curve[3]];
    const count = Math.min(2000, Math.max(8, Math.ceil(distance(from, to) / step)));
    return Array.from({ length: count + 1 }).some(
      (_, i) => awayFrom(points, pointOf(piece, i / count)) < half,
    );
  });

/** The same way when the eraser did not touch it, and nothing when nothing of it is left. */
export function erased(way: Way, rubber: Rubber, isFilled: boolean): Way | undefined {
  if (!isNear(way, rubber)) return way;
  if (!isFilled || !way.closed) return isWhole(way, rubber) ? way : lineLeft(way, rubber);
  const { points, half } = rubber;
  const [first] = points;
  if (first === undefined) return way;
  const dabs: Dab[] = thinned(
    points.map((at) => ({ at, half })),
    half / 3,
  );
  // One spot is as good as a very short way
  const beside = { at: { x: first.x + half / 100, y: first.y }, half };
  const outline = outlineOf(dabs.length < 2 ? [...dabs, beside] : dabs);
  if (outline === undefined) return way;
  const path = pathOfWay({ knots: outline.slice(0, -1).map((at) => ({ at })), closed: true });
  const own = pathOfWay(way);
  if (combined([own, path], 'intersect') === undefined) return way;
  return combined([own, path], 'subtract');
}
