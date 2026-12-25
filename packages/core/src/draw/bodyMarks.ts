/** Double lines and broad arrows along the way of a line. */
import type { Body } from '../body';
import { add, distance, minus, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import type { Line } from '../model';
import { CLOSE, pathText, type Path } from '../shapes/path';
import { linePath } from './hops';

/** A sharp corner would reach far out: from there on it is cut to so many times the distance. */
const SHARPEST = 3;
/** The head of an arrow is so many times its size long, as the sizes of other lines are small. */
const LONG = 3;

const scaled = ({ x, y }: Point, by: number): Point => ({ x: x * by, y: y * by });
/** One long, to the left of the way from one point to the other. */
function besideOf(from: Point, to: Point): Point {
  const long = distance(from, to) || 1;
  return { x: (to.y - from.y) / long, y: (from.x - to.x) / long };
}
/** The way beside a way: to its left, or to its right with less than nothing. */
export function sideOf(points: readonly Point[], by: number): Point[] {
  return points.map((point, i) => {
    const [before, after] = [points[i - 1], points[i + 1]];
    const one = besideOf(before ?? point, before === undefined ? (after ?? point) : point);
    const two = after === undefined ? one : besideOf(point, after);
    const both = add(one, two);
    // As far from both pieces, on the line between them
    const flat = both.x * both.x + both.y * both.y;
    const reach = flat < 1e-6 ? 1 : Math.min(SHARPEST, 2 / flat);
    return add(point, scaled(flat < 1e-6 ? one : both, by * reach));
  });
}

type Head = { readonly corners: readonly Point[]; readonly neck: Point };
/** The head at `tip`, from the left of the way there to the right of it. Nothing where the arrow has none. */
function headAt(
  { head, size }: Line['end'],
  tip: Point,
  from: Point,
  half: number,
): Head | undefined {
  const all = distance(from, tip);
  if (head === 'none' || head === '' || all === 0) return undefined;
  // The shaft needs a piece to go on from
  const long = Math.min(size * LONG, all * 0.9);
  const neck = add(tip, scaled(minus(from, tip), long / all));
  const out = scaled(besideOf(from, tip), half);
  return { corners: [add(neck, out), tip, minus(neck, out)], neck };
}

const lined = (corners: readonly Point[] = []): Path => corners.map((to) => ({ by: 'line', to }));
function arrowPath(
  line: Line,
  body: Extract<Body, { as: 'arrow' }>,
  points: readonly Point[],
): Path {
  const [first, second] = [points[0], points[1]];
  const [last, beforeLast] = [points.at(-1), points.at(-2)];
  if (first === undefined || second === undefined || last === undefined || beforeLast === undefined)
    return [];
  const start = headAt(line.start, first, second, (body.width + body.start) / 2);
  const end = headAt(
    line.end,
    last,
    start !== undefined && points.length === 2 ? start.neck : beforeLast,
    (body.width + body.end) / 2,
  );
  const shaft = [start?.neck ?? first, ...points.slice(1, -1), end?.neck ?? last];
  const along = (way: readonly Point[]): Path =>
    linePath(way, line).map((move) => (move.by === 'jump' ? { by: 'line', to: move.to } : move));
  const outline = [
    ...along(sideOf(shaft, body.width / 2)),
    ...lined(end?.corners),
    ...along(sideOf(shaft, -body.width / 2).toReversed()),
    ...lined(start?.corners),
  ];
  const [begin, ...rest] = outline;
  return begin?.by === 'line' ? [{ by: 'jump', to: begin.to }, ...rest, CLOSE] : [];
}

/** The line itself, in place of its stroke and the signs at its ends. `ink` is how its strokes are drawn. */
export function bodyMarks(
  line: Line,
  body: Body,
  points: readonly Point[],
  ink: Mark['attrs'],
): Mark[] {
  if (body.as === 'arrow')
    return [
      mark('path', {
        d: pathText(arrowPath(line, body, points)),
        fill: line.look.fill ?? 'none',
        ...ink,
      }),
    ];
  const sides = [body.width / 2, -body.width / 2].flatMap((by) =>
    linePath(sideOf(points, by), line),
  );
  return [mark('path', { d: pathText(sides), fill: 'none', ...ink })];
}
