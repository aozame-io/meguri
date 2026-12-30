/** The outline of a form as moves of a pen: drawn as SVG, and asked where a line meets it. */
import { between, distance, type Point, type PointOn, type Unit } from '../canvas/geometry';
import { tidy } from '../canvas/marks';

type MoveOn<U extends Unit> =
  | { readonly to: PointOn<U>; readonly by: 'jump' | 'line' }
  | {
      readonly to: PointOn<U>;
      readonly by: 'curve';
      readonly one: PointOn<U>;
      readonly two: PointOn<U>;
    }
  | { readonly by: 'close' };
export type Move = MoveOn<'sheet'>;
export type Path = readonly Move[];

const at = (x: number, y: number): Point => ({ x, y });
export const jump = (x: number, y: number): Move => ({ by: 'jump', to: at(x, y) });
export const line = (x: number, y: number): Move => ({ by: 'line', to: at(x, y) });
export const curve = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number,
  y: number,
): Move => ({ by: 'curve', one: at(x1, y1), two: at(x2, y2), to: at(x, y) });
export const CLOSE: Move = { by: 'close' };

/** Straight pieces from corner to corner. */
export const open = (...points: readonly (readonly [number, number])[]): Path =>
  points.map(([x, y], i) => (i === 0 ? jump(x, y) : line(x, y)));
export const closed = (...points: readonly (readonly [number, number])[]): Path => [
  ...open(...points),
  CLOSE,
];

/** How far the two points between lie from the ends for a curve to be a quarter of a circle. */
export const ROUND = 0.5523;

export function ellipse(x: number, y: number, width: number, height: number): Path {
  const [rx, ry] = [width / 2, height / 2];
  const [cx, cy, kx, ky] = [x + rx, y + ry, rx * ROUND, ry * ROUND];
  return [
    jump(cx, y),
    curve(cx + kx, y, x + width, cy - ky, x + width, cy),
    curve(x + width, cy + ky, cx + kx, y + height, cx, y + height),
    curve(cx - kx, y + height, x, cy + ky, x, cy),
    curve(x, cy - ky, cx - kx, y, cx, y),
    CLOSE,
  ];
}

/** How the corners of a form are: one radius for all or one for each, and how early the curve begins, from 0 to 1. */
type Corners = { readonly isClosed?: boolean; readonly smooth?: number };
/** A closed form with its corners rounded, by less where a side is short. */
export function roundedCorners(
  corners: readonly Point[],
  radius: number | readonly number[],
  { isClosed = true, smooth = 0 }: Corners = {},
): Path {
  const moves: Move[] = [];
  const last = corners.length - 1;
  const early = 1 + Math.min(1, Math.max(0, smooth));
  // The middle of the curve stays about where that of the circle is
  const bend = smooth === 0 ? ROUND : (4 - (4 - 3 * ROUND) / early) / 3;
  const radiusAt = (i: number): number =>
    (typeof radius === 'number' ? radius : (radius[i] ?? 0)) * early;
  corners.forEach((corner, i) => {
    const [earlier, later] = [i === 0 ? last : i - 1, i === last ? 0 : i + 1];
    if (!isClosed && (i === 0 || i === last)) {
      moves.push({ by: i === 0 ? 'jump' : 'line', to: corner });
      return;
    }
    const own = radiusAt(i);
    if (own === 0) {
      moves.push({ by: moves.length === 0 ? 'jump' : 'line', to: corner });
      return;
    }
    const [a, b] = [earlier, later].map((other) =>
      cutFrom(corner, corners[other] ?? corner, own, radiusAt(other)),
    );
    if (a === undefined || b === undefined) return;
    moves.push(
      { by: moves.length === 0 ? 'jump' : 'line', to: a },
      { by: 'curve', one: between(a, corner, bend), two: between(b, corner, bend), to: b },
    );
  });
  return isClosed ? [...moves, CLOSE] : moves;
}
/** A closed form of straight pieces, with its corners rounded. */
export const rounded = (outline: Path, radius: number | readonly number[], smooth?: number): Path =>
  roundedCorners(
    outline.flatMap((move): Point[] => (move.by === 'close' ? [] : [move.to])),
    radius,
    smooth === undefined ? {} : { smooth },
  );
/** Two corners share the side between them by their radii. */
function cutFrom(corner: Point, other: Point, radius: number, radiusThere: number): Point {
  const long = Math.hypot(other.x - corner.x, other.y - corner.y);
  if (long === 0) return corner;
  const part = radius === radiusThere ? 0.5 : radius / (radius + radiusThere);
  return between(corner, other, Math.min(radius, long * part) / long);
}

/** Every point of the path put somewhere else: turned, mirrored, moved. */
export const mapped = <U extends Unit = 'sheet'>(
  path: Path,
  put: (point: Point) => PointOn<U>,
): MoveOn<U>[] =>
  path.map((move): MoveOn<U> => {
    if (move.by === 'close') return move;
    return move.by === 'curve'
      ? { by: 'curve', one: put(move.one), two: put(move.two), to: put(move.to) }
      : { by: move.by, to: put(move.to) };
  });

const pair = <U extends Unit>({ x, y }: PointOn<U>): string =>
  `${String(tidy(x))} ${String(tidy(y))}`;
/** The path as the `d` of an SVG `<path>`. */
export const pathText = <U extends Unit>(path: readonly MoveOn<U>[]): string =>
  path
    .map((move) => {
      if (move.by === 'close') return 'Z';
      if (move.by === 'curve') return `C${pair(move.one)} ${pair(move.two)} ${pair(move.to)}`;
      return `${move.by === 'jump' ? 'M' : 'L'}${pair(move.to)}`;
    })
    .join('');

const PIECES = 16;
const onCurve = (from: Point, one: Point, two: Point, to: Point, t: number): Point => {
  const [a, b, c] = [between(from, one, t), between(one, two, t), between(two, to, t)];
  return between(between(a, b, t), between(b, c, t), t);
};

/** The path as straight pieces, close enough to say where something meets it. */
export function flattened(path: Path): Point[] {
  const points: Point[] = [];
  let first: Point | undefined;
  // oxlint-disable-next-line no-restricted-syntax -- each move begins where the one before ended; runs for every shape
  for (const move of path) {
    const from = points.at(-1);
    if (move.by === 'close') {
      if (first !== undefined) points.push(first);
      continue;
    }
    if (move.by === 'jump') first = move.to;
    if (move.by === 'curve' && from !== undefined)
      // oxlint-disable-next-line no-restricted-syntax -- a fixed number of points on each curve
      for (let i = 1; i < PIECES; i += 1)
        points.push(onCurve(from, move.one, move.two, move.to, i / PIECES));
    points.push(move.to);
  }
  return points;
}

const lengthOf = (points: readonly Point[]): number =>
  points.reduce((sum, point, i) => sum + distance(points[i - 1] ?? point, point), 0);
/** The first part of a path, from 0 to 1, as straight pieces. */
export function partOfPath(path: Path, share: number): Path {
  const strokes = strokesOf(path).map(flattened);
  let left = strokes.reduce((sum, points) => sum + lengthOf(points), 0) * share;
  return strokes.flatMap((points) => {
    const kept: Point[] = [];
    points.forEach((point, i) => {
      const last = points[i - 1];
      if (left <= 0) return;
      if (last === undefined) {
        kept.push(point);
        return;
      }
      const long = distance(last, point);
      if (long === 0) return;
      kept.push(between(last, point, Math.min(1, left / long)));
      left -= long;
    });
    return kept.length < 2 ? [] : open(...kept.map(({ x, y }) => [x, y] as const));
  });
}

/** The pieces of a path that are drawn without lifting the pen. */
export function strokesOf(path: Path): Move[][] {
  const strokes: Move[][] = [];
  // oxlint-disable-next-line no-restricted-syntax -- runs for every shape that is drawn
  for (const move of path)
    if (move.by === 'jump' || strokes.length === 0) strokes.push([move]);
    else strokes.at(-1)?.push(move);
  return strokes.filter((stroke) => stroke.length > 1);
}
