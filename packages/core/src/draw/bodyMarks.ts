/** Double lines and broad arrows along the way of a line. */
import type { Body } from '../body';
import { add, distance, minus, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import type { Line } from '../model';
import { CLOSE, pathText, type Path } from '../shapes/path';
import { boltMarks } from './boltMarks';
import { BEND, linePath } from './hops';

/** A sharp corner would reach far out: from there on it is cut to so many times the distance. */
const SHARPEST = 3;
/** The head of an arrow is so many times its size long, as the sizes of other lines are small. */
const LONG = 3;
const TAPER_HEAD = 1.5;

const scaled = ({ x, y }: Point, by: number): Point => ({ x: x * by, y: y * by });
/** One long, to the left of the way from one point to the other. */
function besideOf(from: Point, to: Point): Point {
  const long = distance(from, to) || 1;
  return { x: (to.y - from.y) / long, y: (from.x - to.x) / long };
}
/** The way beside a way: to its left, or to its right with less than nothing. */
export function sideOf(points: readonly Point[], by: number | readonly number[]): Point[] {
  return points.map((point, i) => {
    const far = typeof by === 'number' ? by : (by[i] ?? 0);
    const [before, after] = [points[i - 1], points[i + 1]];
    const one = besideOf(before ?? point, before === undefined ? (after ?? point) : point);
    const two = after === undefined ? one : besideOf(point, after);
    const both = add(one, two);
    // As far from both pieces, on the line between them
    const flat = both.x * both.x + both.y * both.y;
    const reach = flat < 1e-6 ? 1 : Math.min(SHARPEST, 2 / flat);
    return add(point, scaled(flat < 1e-6 ? one : both, far * reach));
  });
}

/**
 * The same as a pen draws it. Round corners bend later on the inside of a turn and earlier on the outside, so that both
 * sides stay as far from each other there.
 */
function sidePath(points: readonly Point[], by: number, line: Line): Path {
  const bends = points.map((point, i) => {
    const [before, after] = [points[i - 1], points[i + 1]];
    if (before === undefined || after === undefined) return 0;
    const [one, two] = [besideOf(before, point), besideOf(point, after)];
    const turn = one.x * two.y - one.y * two.x;
    const ahead = one.x * two.x + one.y * two.y;
    return Math.max(0, BEND + (by * turn) / Math.max(1e-6, 1 + ahead));
  });
  return linePath(sideOf(points, by), line, bends);
}

type Head = { readonly corners: readonly Point[]; readonly neck: Point };
/** The head at `tip`, from the left of the way there to the right of it. Nothing where the arrow has none. */
function headAt(
  { head, size }: Line['end'],
  tip: Point,
  from: Point,
  half: number,
  longer = LONG,
): Head | undefined {
  const all = distance(from, tip);
  if (head === 'none' || head === '' || all === 0) return undefined;
  // The shaft needs a piece to go on from
  const long = Math.min(size * longer, all * 0.9);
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
    sidePath(way, body.width / 2, line).map((move) =>
      move.by === 'jump' ? { by: 'line', to: move.to } : move,
    );
  const outline = [
    ...along(shaft),
    ...lined(end?.corners),
    ...along(shaft.toReversed()),
    ...lined(start?.corners),
  ];
  const [begin, ...rest] = outline;
  return begin?.by === 'line' ? [{ by: 'jump', to: begin.to }, ...rest, CLOSE] : [];
}

/** Narrower and narrower from its start to its end. A head is wider than the band by the size of its sign. */
function taperPath(
  line: Line,
  { start: wide, end: narrow }: Extract<Body, { as: 'taper' }>,
  points: readonly Point[],
): Path {
  const [last, before] = [points.at(-1), points.at(-2)];
  if (last === undefined || before === undefined) return [];
  const head = headAt(line.end, last, before, (narrow + line.end.size) / 2, TAPER_HEAD);
  const shaft = [...points.slice(0, -1), head?.neck ?? last];
  const steps = shaft.map((point, i) => distance(shaft[i - 1] ?? point, point));
  const whole = steps.reduce((sum, step) => sum + step, 0) || 1;
  let gone = 0;
  const halves = steps.map((step) => {
    gone += step;
    return (wide + ((narrow - wide) * gone) / whole) / 2;
  });
  const back = sideOf(
    shaft,
    halves.map((half) => -half),
  );
  const one = linePath(sideOf(shaft, halves), line);
  const other = linePath(back.toReversed(), line);
  return [
    ...one,
    ...lined(head?.corners),
    ...other.map((move) => (move.by === 'jump' ? ({ by: 'line', to: move.to } as const) : move)),
    CLOSE,
  ];
}

/** The line itself, in place of its stroke and the signs at its ends. `ink` is how its strokes are drawn. */
export function bodyMarks(
  line: Line,
  body: Body,
  points: readonly Point[],
  ink: Mark['attrs'],
): Mark[] {
  if (body.as === 'arrow' || body.as === 'taper')
    return [
      mark('path', {
        d: pathText(
          body.as === 'arrow' ? arrowPath(line, body, points) : taperPath(line, body, points),
        ),
        fill: line.look.fill ?? 'none',
        ...ink,
      }),
    ];
  const { fill = 'none' } = line.look;
  if (body.as === 'bolt' || body.as === 'zigzag') return boltMarks(line, body, points, ink);
  if (body.as === 'wire' || body.as === 'lined') {
    const d = pathText(linePath(points, line));
    const { strokeWidth } = line.look;
    const over =
      body.as === 'wire'
        ? { 'stroke-width': strokeWidth, 'stroke-dasharray': String(3 * strokeWidth) }
        : { 'stroke-width': Math.max(0, strokeWidth - 2) };
    return [
      mark('path', { d, fill: 'none', ...ink, 'stroke-dasharray': undefined }),
      ...(fill === 'none'
        ? []
        : [mark('path', { d, fill: 'none', ...ink, stroke: fill, ...over })]),
    ];
  }
  if (body.as === 'pipe') {
    const by = body.width / 2;
    const [begin, ...rest] = [
      ...sidePath(points, by, line),
      // Back on the other side, which is the left one on the way there
      ...sidePath(points.toReversed(), by, line).map((move) =>
        move.by === 'jump' ? ({ by: 'line', to: move.to } as const) : move,
      ),
    ];
    const d = begin === undefined ? '' : pathText([begin, ...rest, CLOSE]);
    return [mark('path', { d, fill, ...ink })];
  }
  const sides = [body.width / 2, -body.width / 2].flatMap((by) => sidePath(points, by, line));
  return [mark('path', { d: pathText(sides), fill: 'none', ...ink })];
}
