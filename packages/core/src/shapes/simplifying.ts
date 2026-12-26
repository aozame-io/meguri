/** A way with fewer points, that goes nearly where it went: curves are laid through it as long as they fit. */
import { add, distance, minus, type Point } from '../canvas/geometry';
import type { Way } from './knots';
import { pointOf, type Piece } from './meeting';
import { curvesOf, ringsOfWay, wayAlong, ringed } from './parting';

const times = ({ x, y }: Point, by: number): Point => ({ x: x * by, y: y * by });
const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y;
const toward = (from: Point, to: Point): Point => {
  const way = minus(to, from);
  const long = Math.hypot(way.x, way.y);
  return long === 0 ? way : times(way, 1 / long);
};
const piece = (one: Point, two: Point, ends: readonly [Point, Point]): Piece => ({
  curve: [ends[0], one, two, ends[1]],
  isStraight: false,
});

/** The curve that leaves and comes in as said, and is closest to the points at those places of it. */
function closest(
  points: readonly Point[],
  places: readonly number[],
  [out, back]: readonly [Point, Point],
): Piece | undefined {
  const [first, last] = [points[0], points.at(-1)];
  if (first === undefined || last === undefined) return undefined;
  let [a, b, c, d, e] = [0, 0, 0, 0, 0];
  points.forEach((point, i) => {
    const t = places[i] ?? 0;
    const s = 1 - t;
    const [one, two] = [3 * s * s * t, 3 * s * t * t];
    const [outward, inward] = [times(out, one), times(back, two)];
    const rest = minus(point, add(times(first, s * s * s + one), times(last, t * t * t + two)));
    a += dot(outward, outward);
    b += dot(outward, inward);
    c += dot(inward, inward);
    d += dot(rest, outward);
    e += dot(rest, inward);
  });
  const whole = a * c - b * b;
  const long = distance(first, last);
  const [one, two] = [(d * c - e * b) / whole, (a * e - b * d) / whole];
  const isSound = one > long * 1e-3 && two > long * 1e-3 && one + two < long * 6;
  const [from, to] = isSound ? [one, two] : [long / 3, long / 3];
  return piece(add(first, times(out, from)), add(last, times(back, to)), [first, last]);
}

/** Where along the curve each point is nearest, looked for beside where it was. */
function placedOn(curve: Piece, points: readonly Point[], places: readonly number[]): number[] {
  return points.map((point, i) => {
    const t = places[i] ?? 0;
    const [before, at, after] = [t - 1e-3, t, t + 1e-3].map((one) =>
      minus(pointOf(curve, Math.min(1, Math.max(0, one))), point),
    );
    if (before === undefined || at === undefined || after === undefined) return t;
    const [low, middle, high] = [dot(before, before), dot(at, at), dot(after, after)];
    const bend = low - 2 * middle + high;
    const by = bend <= 0 ? 0 : ((low - high) / (2 * bend)) * 1e-3;
    return Math.min(1, Math.max(0, t + by));
  });
}
function farthest(curve: Piece, points: readonly Point[], places: readonly number[]) {
  return points.reduce(
    (most, point, i) => {
      const away = distance(point, pointOf(curve, places[i] ?? 0));
      return away > most.away ? { away, index: i } : most;
    },
    { away: 0, index: 0 },
  );
}

/** How long it is from the first point to each. */
function lengthsOf(points: readonly Point[]): number[] {
  let long = 0;
  return points.map((point, i) => (long += distance(points[i - 1] ?? point, point)));
}
/** The points a little before and a little after one of them, or where they begin and end. */
function beside(points: readonly Point[], index: number, by: number, isRing = false) {
  const at = points[index] ?? { x: 0, y: 0 };
  const isFar = (one: Point): boolean => distance(one, at) >= by;
  const [before, after] = [points.slice(0, index), points.slice(index + 1)];
  const [behind, ahead] = isRing
    ? [
        [...after, ...before],
        [...after, ...before],
      ]
    : [before, after];
  return {
    before: behind.findLast(isFar) ?? behind[0] ?? at,
    at,
    after: ahead.find(isFar) ?? ahead.at(-1) ?? at,
  };
}

/** Curves through those points, none of them farther than `off` from one. */
function fitted(points: readonly Point[], ends: readonly [Point, Point], off: number): Piece[] {
  const [first, last] = [points[0], points.at(-1)];
  if (first === undefined || last === undefined || points.length < 2) return [];
  const straight: Piece = { curve: [first, first, last, last], isStraight: true };
  if (points.length === 2) return [straight];
  const lengths = lengthsOf(points);
  const whole = lengths.at(-1) ?? 1;
  let places = lengths.map((long) => long / whole);
  if (farthest(straight, points, places).away <= off / 2) return [straight];
  let best: { curve: Piece; away: number; index: number } | undefined;
  // oxlint-disable-next-line no-restricted-syntax -- stops as soon as the curve is near enough
  for (let tries = 0; tries < 8; tries += 1) {
    const curve = closest(points, places, ends);
    if (curve === undefined) break;
    const far = farthest(curve, points, places);
    if (best === undefined || far.away < best.away) best = { curve, ...far };
    if (far.away <= off || far.away > off * 20) break;
    places = placedOn(curve, points, places);
  }
  if (best === undefined || best.away <= off) return best === undefined ? [] : [best.curve];
  const at = Math.min(points.length - 2, Math.max(1, best.index));
  const { before, after } = beside(points, at, off * 3);
  const way = toward(before, after);
  return [
    ...fitted(points.slice(0, at + 1), [ends[0], times(way, -1)], off),
    ...fitted(points.slice(at), [way, ends[1]], off),
  ];
}

const CORNER = Math.cos((35 * Math.PI) / 180);
/** Points along a curve, without its end. */
function alongCurve(curve: Piece, off: number): Point[] {
  const long = distance(curve.curve[0], curve.curve[3]);
  const parts = curve.isStraight ? Math.min(16, Math.max(1, Math.ceil(long / (off * 4)))) : 24;
  return Array.from({ length: parts }, (_, i) => pointOf(curve, i / parts));
}
/** Those of the points that are corners, seen from a little away. Of several beside each other it is the sharpest. */
function cornersOf(
  points: readonly Point[],
  knots: readonly number[],
  { by, isRing }: { by: number; isRing: boolean },
): number[] {
  const kept: { index: number; spot: Point }[] = [];
  knots
    .map((index) => {
      const { before, at, after } = beside(points, index, by, isRing);
      return { index, spot: at, turn: dot(toward(before, at), toward(at, after)) };
    })
    .filter(({ turn }) => turn < CORNER)
    .toSorted((a, b) => a.turn - b.turn)
    .forEach(({ index, spot }) => {
      if (kept.every((one) => distance(one.spot, spot) >= by)) kept.push({ index, spot });
    });
  return kept.map(({ index }) => index).toSorted((a, b) => a - b);
}

function simple(ring: Way, off: number): Way {
  const { closed } = ring;
  const parts = curvesOf(ring).map((curve) => alongCurve(curve, off));
  const end = ring.knots.at(-1);
  if (end === undefined || parts.length < 2) return ring;
  const points = closed ? parts.flat() : [...parts.flat(), end.at];
  let count = 0;
  const knots = parts.map((part) => (count += part.length) - part.length);
  const corners = cornersOf(points, closed ? knots : knots.slice(1), {
    by: off * 8,
    isRing: closed,
  });
  // A ring begins at one of its corners, or goes on smoothly where it comes back
  const first = closed ? (corners[0] ?? 0) : 0;
  const line = closed ? [...points.slice(first), ...points.slice(0, first + 1)] : points;
  const inner = corners.map((index) => index - first).filter((index) => index > 0);
  const stops = [0, ...inner, line.length - 1];
  const { before, after } = beside(points, 0, off * 3, true);
  const round = closed && corners.length === 0 ? toward(before, after) : undefined;
  const curves = stops.slice(1).flatMap((stop, i) => {
    const run = line.slice(stops[i], stop + 1);
    const [start, last] = [beside(run, 0, off * 3), beside(run, run.length - 1, off * 3)];
    const out = round ?? toward(start.at, start.after);
    const back = round === undefined ? toward(last.at, last.before) : times(round, -1);
    return fitted(run, [out, back], off);
  });
  const { knots: found } = wayAlong(curves);
  const [head, tail] = [found[0], found.at(-1)];
  const next =
    closed && head !== undefined && tail !== undefined
      ? [
          { ...head, ...(tail.before === undefined ? {} : { before: tail.before }) },
          ...found.slice(1, -1),
        ]
      : found;
  const isLess = next.length < ring.knots.length && next.length > (closed ? 1 : 0);
  return isLess ? { knots: next, closed } : ring;
}

/** The same form with fewer points, where that is possible with no place farther than `off` from where it was. */
export const simplified = (way: Way, off: number): Way =>
  ringed(ringsOfWay(way).map((ring) => simple(ring, off))) ?? way;
