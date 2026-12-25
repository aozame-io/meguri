/** What a hand drew, as a way with few points that goes nearly where the pointer went. */
import { distance, minus, type Point } from '../canvas/geometry';
import type { Knot, Way } from './knots';

/** How far a point is from the straight way between two others. */
function awayFrom(point: Point, from: Point, to: Point): number {
  const [way, own] = [minus(to, from), minus(point, from)];
  const long = way.x * way.x + way.y * way.y;
  const t = long === 0 ? 0 : Math.min(1, Math.max(0, (own.x * way.x + own.y * way.y) / long));
  return Math.hypot(own.x - t * way.x, own.y - t * way.y);
}

/** Only the points without which the way would be more than `off` beside where it went. */
function fewer(points: readonly Point[], off: number): Point[] {
  const kept = new Set([0, points.length - 1]);
  const open: [number, number][] = [[0, points.length - 1]];
  // oxlint-disable-next-line no-restricted-syntax -- a stack that grows while it is worked off
  for (let span = open.pop(); span !== undefined; span = open.pop()) {
    const [start, end] = span;
    const [from, to] = [points[start], points[end]];
    if (from === undefined || to === undefined) continue;
    let [farthest, away] = [start, off];
    // oxlint-disable-next-line no-restricted-syntax -- looks at every point of a stroke many times
    for (let i = start + 1; i < end; i += 1) {
      const by = awayFrom(points[i] ?? from, from, to);
      if (by > away) [farthest, away] = [i, by];
    }
    if (farthest === start) continue;
    kept.add(farthest);
    open.push([start, farthest], [farthest, end]);
  }
  return points.filter((_, i) => kept.has(i));
}

/** By how much the way turns at a point, in degrees: 0 goes straight on. */
function turnAt(before: Point, at: Point, after: Point): number {
  const [a, b] = [minus(at, before), minus(after, at)];
  return (Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)) * 180) / Math.PI;
}
/** A turn sharper than this was meant as a corner. */
const CORNER = 75;

/** The point with a bend as the circle through it and the points beside it has one. */
function bent(before: Point, at: Point, after: Point): Knot {
  const [a, b] = [minus(at, before), minus(after, at)];
  const [back, on] = [Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)];
  // The nearer of the two says more about the way at this point
  const way = {
    x: a.x * (on / back) + b.x * (back / on),
    y: a.y * (on / back) + b.y * (back / on),
  };
  const long = Math.hypot(way.x, way.y);
  const by = (length: number): Point => ({
    x: at.x + (way.x / long) * length,
    y: at.y + (way.y / long) * length,
  });
  // Beside a short piece a long one is nearly straight, and a long handle would carry it away
  const [short, most] = [Math.min(back, on), 1.5];
  return {
    at,
    before: by(-Math.min(back, most * short) / 3),
    after: by(Math.min(on, most * short) / 3),
  };
}

/** `off` is how far the way may go beside the points. With its ends within `near`, it is closed. */
export function wayOfStroke(
  points: readonly Point[],
  { off, near }: { off: number; near: number },
): Way | undefined {
  const [first] = points;
  const last = points.at(-1);
  if (first === undefined || last === undefined) return undefined;
  const length = points.reduce((sum, at, i) => sum + distance(points[i - 1] ?? at, at), 0);
  if (length === 0) return undefined;
  const closed = length > 4 * near && distance(first, last) <= near;
  // Points on one spot say nothing about the way
  const left = fewer(points, off).filter(
    (at, i, all) => i === 0 || distance(all[i - 1] ?? at, at) > 0,
  );
  const ats = closed && left.length > 3 ? left.slice(0, -1) : left;
  const isRing = closed && ats.length > 2;
  const knots = ats.map((at, i): Knot => {
    const [before, after] = isRing
      ? [ats.at(i - 1), ats[(i + 1) % ats.length]]
      : [ats[i - 1], ats[i + 1]];
    return before === undefined || after === undefined || turnAt(before, at, after) >= CORNER
      ? { at }
      : bent(before, at, after);
  });
  return { knots, closed: isRing };
}
