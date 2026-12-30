/** Where a line hops over those drawn before it, and its way with the hops. */
import type { ThingId } from '../brands';
import { between, boxAround, distance, overlaps, type Box, type Point } from '../canvas/geometry';
import type { Jump } from '../jump';
import type { Line, Thing } from '../model';
import type { Overlaid } from '../shapes/overlaid';
import {
  flattened,
  jump as jumpTo,
  line as lineTo,
  open,
  ROUND,
  roundedCorners,
  type Move,
  type Path,
} from '../shapes/path';
import type { Laid } from './scene';

const isCurve = (points: readonly Point[], line: Line): boolean => line.curved && points.length > 2;

/** How far from its corners a way with round ones begins to bend. */
export const BEND = 10;
/** The way as a pen draws it: with sharp or round corners, or as one curve through its points. */
export function linePath(
  points: readonly Point[],
  line: Line,
  bend: number | readonly number[] = BEND,
): Path {
  if (isCurve(points, line)) return roundedCorners(points, Infinity, { isClosed: false });
  return line.look.rounded
    ? roundedCorners(points, bend, { isClosed: false })
    : open(...points.map(({ x, y }) => [x, y] as const));
}

/** A way to be crossed, with the box around it, which most ways lie outside of. */
type Way = { readonly points: readonly Point[]; readonly box: Box | undefined };
const ways = new WeakMap<Laid, Way>();
function wayOf(laid: Laid): Way {
  const known = ways.get(laid);
  if (known !== undefined) return known;
  const line = laid.ruled ?? laid.line;
  const points = isCurve(laid.points, line) ? flattened(linePath(laid.points, line)) : laid.points;
  const way = { points, box: boxAround(points) };
  ways.set(laid, way);
  return way;
}

/** Where two straight pieces cross. The end of the second belongs to the piece after it. */
function crossing(a: Point, b: Point, c: Point, d: Point): Point | undefined {
  const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const across = ux * vy - uy * vx;
  if (Math.abs(across) < 1e-9) return undefined;
  const t = ((c.x - a.x) * vy - (c.y - a.y) * vx) / across;
  const s = ((c.x - a.x) * uy - (c.y - a.y) * ux) / across;
  return t > 0 && t < 1 && s >= 0 && s < 1 ? between(a, b, t) : undefined;
}

/** Lines that come to the same shape, or end on one another, meet there and do not cross. */
const NEAR = 1;
function crossings(mine: Way, other: Way): Point[] {
  if (mine.box === undefined || other.box === undefined) return [];
  if (!overlaps(mine.box, other.box)) return [];
  const ends = [other.points[0], other.points.at(-1)];
  return mine.points.slice(1).flatMap((b, i) =>
    other.points.slice(1).flatMap((d, j) => {
      const [a, c] = [mine.points[i], other.points[j]];
      const at = a === undefined || c === undefined ? undefined : crossing(a, b, c, d);
      const isMeeting = ends.some(
        (end) => at !== undefined && end !== undefined && distance(at, end) < NEAR,
      );
      return at === undefined || isMeeting ? [] : [at];
    }),
  );
}

const sameHops = (a: readonly Point[] = [], b: readonly Point[] = []): boolean =>
  a.length === b.length && a.every(({ x, y }, i) => x === b[i]?.x && y === b[i].y);

/**
 * Tells the lines that hop where they do. One for which nothing changed stays the same, and so does its mark. `last` has
 * the lines as they were, and those that were laid again since: only what these cross is looked at.
 */
export function addHops(
  order: readonly Thing[],
  lines: Overlaid<ThingId, Laid>,
  last?: { readonly lines: ReadonlyMap<string, Laid>; readonly again: readonly Line[] },
): void {
  const before: Way[] = [];
  /** The ways that are others now, as they were and as they are. */
  const changed = last?.again.flatMap(({ id }) => {
    const [was, now] = [last.lines.get(id), lines.get(id)];
    return was === now ? [] : [was ?? [], now ?? []].flat();
  });
  const news = changed && { all: new Set(changed), ways: changed.map(wayOf) };
  // oxlint-disable-next-line no-restricted-syntax -- each line is held against those before it; runs at each step of a drag
  for (const { id } of order) {
    const laid = lines.get(id);
    if (laid === undefined) continue;
    const line = laid.ruled ?? laid.line;
    const mine = wayOf(laid);
    const isNew =
      news === undefined ||
      news.all.has(laid) ||
      news.ways.some((other) => crossings(mine, other).length > 0);
    if (isNew && line.jump !== undefined && !isCurve(laid.points, line)) {
      const hops = before.flatMap((other) => crossings(mine, other));
      if (!sameHops(laid.hops, hops)) lines.set(id, { ...laid, hops });
    }
    before.push(mine);
  }
}

/** To the side that is up; for a line that goes up or down, to the right. */
function sideOf(from: Point, to: Point): Point {
  const long = distance(from, to);
  const [x, y] = [(to.y - from.y) / long, (from.x - to.x) / long];
  return y < 0 || (y === 0 && x > 0) ? { x, y } : { x: -x, y: -y };
}

const go = (put: typeof lineTo, { x, y }: Point): Move => put(x, y);
function hop(a: Point, b: Point, as: Jump['as'], high: number, side: Point): Path {
  const beside = (point: Point, by: number): Point => ({
    x: point.x + side.x * by,
    y: point.y + side.y * by,
  });
  const center = between(a, b);
  const top = beside(center, high);
  if (as === 'gap') return [go(jumpTo, b)];
  if (as === 'sharp') return [go(lineTo, top), go(lineTo, b)];
  if (as === 'line')
    return [
      ...[a, b].flatMap((end) => [go(jumpTo, beside(end, high)), go(lineTo, beside(end, -high))]),
      go(jumpTo, b),
    ];
  const [left, right] = [between(center, a, ROUND), between(center, b, ROUND)];
  return [
    { by: 'curve', one: beside(a, high * ROUND), two: beside(left, high), to: top },
    { by: 'curve', one: beside(right, high), two: beside(b, high * ROUND), to: b },
  ];
}

/** The path with its hops. There is none where a corner or an end is too near, and one over crossings side by side. */
export function hopping(path: Path, hops: readonly Point[], jump: Jump, width: number): Path {
  const half = (jump.size + width) / 2;
  let from: Point | undefined;
  return path.flatMap((move): Path => {
    if (move.by === 'close') return [move];
    const [start, end] = [from, move.to];
    from = end;
    if (start === undefined || move.by !== 'line') return [move];
    const long = distance(start, end);
    const spans: [number, number][] = [];
    const places = hops
      .map((at) => ({ far: distance(start, at), off: distance(start, at) + distance(at, end) }))
      .filter(({ far, off }) => off - long < 1e-6 && far >= half && far <= long - half)
      .map(({ far }) => far)
      .toSorted((a, b) => a - b);
    // oxlint-disable-next-line no-restricted-syntax -- each place may make the span before it longer
    for (const far of places) {
      const last = spans.at(-1);
      if (last !== undefined && last[1] >= far - half) last[1] = far + half;
      else spans.push([far - half, far + half]);
    }
    if (spans.length === 0) return [move];
    const side = sideOf(start, end);
    const over: Move[] = [];
    // oxlint-disable-next-line no-restricted-syntax -- runs for every piece of a line that hops, at each step of a drag
    for (const [out, back] of spans) {
      const [a, b] = [between(start, end, out / long), between(start, end, back / long)];
      over.push(go(lineTo, a), ...hop(a, b, jump.as, half, side));
    }
    return [...over, move];
  });
}
