/** Pieces of outlines, straight or curved, and the places where two of them meet. */
import { between, distance, minus, type Point } from '../canvas/geometry';

type Curve = readonly [Point, Point, Point, Point];
export type Piece = { readonly curve: Curve; readonly isStraight: boolean };

export function pointOf({ curve: [a, b, c, d], isStraight }: Piece, t: number): Point {
  // The very ends, so that no gap is left to the next piece
  if (t === 0) return a;
  if (t === 1) return d;
  if (isStraight) return between(a, d, t);
  const s = 1 - t;
  const [i, j, k, l] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return { x: i * a.x + j * b.x + k * c.x + l * d.x, y: i * a.y + j * b.y + k * c.y + l * d.y };
}
/** How fast and where to the piece goes there. */
function speedOf({ curve: [a, b, c, d], isStraight }: Piece, t: number): Point {
  if (isStraight) return minus(d, a);
  const s = 1 - t;
  const [i, j, k] = [3 * s * s, 6 * s * t, 3 * t * t];
  return {
    x: i * (b.x - a.x) + j * (c.x - b.x) + k * (d.x - c.x),
    y: i * (b.y - a.y) + j * (c.y - b.y) + k * (d.y - c.y),
  };
}

const halved = ([a, b, c, d]: Curve, t: number): [Curve, Curve] => {
  const [ab, bc, cd] = [between(a, b, t), between(b, c, t), between(c, d, t)];
  const [before, after] = [between(ab, bc, t), between(bc, cd, t)];
  const middle = between(before, after, t);
  return [
    [a, ab, before, middle],
    [middle, after, cd, d],
  ];
};
/** The part of a piece between two places on it. */
export function sliced(piece: Piece, from: number, to: number): Piece {
  if (from === 0 && to === 1) return piece;
  const [start, end] = [pointOf(piece, from), pointOf(piece, to)];
  if (piece.isStraight) return { curve: [start, start, end, end], isStraight: true };
  const [first] = to === 1 ? [piece.curve] : halved(piece.curve, to);
  const [, rest] = from === 0 ? [undefined, first] : halved(first, from / to);
  return { curve: rest, isStraight: false };
}

const STEPS = 16;
/** The place on the piece that is closest to a point. */
export function nearest(piece: Piece, point: Point): { t: number; away: number } {
  if (piece.isStraight) {
    const [a, _one, _two, d] = piece.curve;
    const way = minus(d, a);
    const long = way.x ** 2 + way.y ** 2;
    const by = long === 0 ? 0 : ((point.x - a.x) * way.x + (point.y - a.y) * way.y) / long;
    const t = Math.min(1, Math.max(0, by));
    return { t, away: distance(point, pointOf(piece, t)) };
  }
  const awayAt = (t: number): number => distance(point, pointOf(piece, t));
  let best = { t: 0, away: awayAt(0) };
  const tried = (t: number): void => {
    const away = awayAt(t);
    if (away < best.away) best = { t, away };
  };
  // oxlint-disable-next-line no-restricted-syntax -- tries fixed steps along the curve, for every piece
  for (let i = 1; i <= STEPS; i += 1) tried(i / STEPS);
  // oxlint-disable-next-line no-restricted-syntax -- halves the step until it is small enough
  for (let step = 0.5 / STEPS; step > 1e-9; step /= 2) {
    const { t } = best;
    tried(Math.max(0, t - step));
    tried(Math.min(1, t + step));
  }
  return best;
}

/** How far along each of the two they meet. */
type Meeting = readonly [number, number];

const straightMeeting = (a: Curve, b: Curve): Meeting | undefined => {
  const [r, s, apart] = [minus(a[3], a[0]), minus(b[3], b[0]), minus(b[0], a[0])];
  const across = r.x * s.y - r.y * s.x;
  if (Math.abs(across) < 1e-9 * Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y)) return undefined;
  return [(apart.x * s.y - apart.y * s.x) / across, (apart.x * r.y - apart.y * r.x) / across];
};
const isOn = (t: number, room: number): boolean => t >= -room && t <= 1 + room;

type Part = { readonly curve: Curve; readonly from: number; readonly to: number };
/** Whether the boxes around both have a place in common. */
const mayMeet = (a: Curve, b: Curve): boolean =>
  (['x', 'y'] as const).every((side) => {
    const [mine, other] = [a.map((point) => point[side]), b.map((point) => point[side])];
    return (
      Math.min(...mine) <= Math.max(...other) + 1e-9 &&
      Math.min(...other) <= Math.max(...mine) + 1e-9
    );
  });
/** How much the curve is not a straight line that is gone along evenly. */
const bend = ([a, b, c, d]: Curve): number =>
  Math.max(distance(b, between(a, d, 1 / 3)), distance(c, between(a, d, 2 / 3)));
const partsOf = ({ curve, from, to }: Part): Part[] => {
  const [one, two] = halved(curve, 0.5);
  const middle = (from + to) / 2;
  return [
    { curve: one, from, to: middle },
    { curve: two, from: middle, to },
  ];
};
/** A straight piece as a curve that is gone along evenly. */
const evenly = ({ curve, isStraight }: Piece): Curve => {
  const [a, _one, _two, d] = curve;
  return isStraight ? [a, between(a, d, 1 / 3), between(a, d, 2 / 3), d] : curve;
};

/** From close by to the very place, with both curves taken as straight there. */
function settledAt(one: Piece, other: Piece, first: Meeting): Meeting {
  let [t, u] = first;
  // oxlint-disable-next-line no-restricted-syntax -- comes closer in each round, and stops where the two run side by side
  for (let i = 0; i < 20; i += 1) {
    const [r, s] = [speedOf(one, t), speedOf(other, u)];
    const apart = minus(pointOf(other, u), pointOf(one, t));
    const across = r.x * s.y - r.y * s.x;
    if (Math.abs(across) < 1e-9) break;
    t = Math.min(1, Math.max(0, t + (apart.x * s.y - apart.y * s.x) / across));
    u = Math.min(1, Math.max(0, u + (apart.x * r.y - apart.y * r.x) / across));
  }
  return [t, u];
}

/** Not where they only pass by or touch each other: nothing is to be cut there. */
function isCrossing(one: Piece, other: Piece, [t, u]: Meeting, near: number): boolean {
  if (distance(pointOf(one, t), pointOf(other, u)) > near * 1e-4) return false;
  const [r, s] = [speedOf(one, t), speedOf(other, u)];
  const across = Math.abs(r.x * s.y - r.y * s.x);
  return across > 3e-4 * Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
}

/** More pairs than two curves that only cross can have. */
const MOST = 4000;
function crossings(one: Piece, other: Piece, near: number): Meeting[] {
  if (one.isStraight && other.isStraight) {
    const met = straightMeeting(one.curve, other.curve);
    return met !== undefined && isOn(met[0], 0) && isOn(met[1], 0) ? [met] : [];
  }
  const found: Meeting[] = [];
  const left: [Part, Part][] = [
    [
      { curve: evenly(one), from: 0, to: 1 },
      { curve: evenly(other), from: 0, to: 1 },
    ],
  ];
  // oxlint-disable-next-line no-restricted-syntax -- a stack that grows while it is worked off
  for (let tries = 0; tries < MOST; tries += 1) {
    const pair = left.pop();
    if (pair === undefined) break;
    const [a, b] = pair;
    if (!mayMeet(a.curve, b.curve)) continue;
    const [bendA, bendB] = [bend(a.curve), bend(b.curve)];
    if (Math.max(bendA, bendB) > near) {
      if (bendA >= bendB) left.push(...partsOf(a).map((part): [Part, Part] => [part, b]));
      else left.push(...partsOf(b).map((part): [Part, Part] => [a, part]));
      continue;
    }
    const met = straightMeeting(a.curve, b.curve);
    if (met === undefined || !isOn(met[0], 0.1) || !isOn(met[1], 0.1)) continue;
    const spot = settledAt(one, other, [
      a.from + (a.to - a.from) * Math.min(1, Math.max(0, met[0])),
      b.from + (b.to - b.from) * Math.min(1, Math.max(0, met[1])),
    ]);
    if (isCrossing(one, other, spot, near)) found.push(spot);
  }
  return found;
}

/** Where they meet. Of what they have in common along a way, that is where it begins and ends. */
export function meetings(one: Piece, other: Piece, near: number): Meeting[] {
  if (!mayMeet(grown(one.curve, near), other.curve)) return [];
  const ends: Meeting[] = [
    ...[0, 1].flatMap((t): Meeting[] => {
      const found = nearest(other, pointOf(one, t));
      return found.away <= near * 2 ? [[t, found.t]] : [];
    }),
    ...[0, 1].flatMap((t): Meeting[] => {
      const found = nearest(one, pointOf(other, t));
      return found.away <= near * 2 ? [[found.t, t]] : [];
    }),
  ];
  const times = ends.map(([t]) => t);
  const [first, last] = [Math.min(...times), Math.max(...times)];
  const isShared =
    ends.length > 1 &&
    distance(pointOf(one, first), pointOf(one, last)) > near * 8 &&
    [0.3, 0.5, 0.7].every(
      (part) => nearest(other, pointOf(one, first + (last - first) * part)).away <= near * 4,
    );
  return isShared ? ends : [...ends, ...crossings(one, other, near)];
}
const grown = (curve: Curve, by: number): Curve => {
  const [xs, ys] = [curve.map(({ x }) => x), curve.map(({ y }) => y)];
  const [left, right] = [Math.min(...xs) - by * 2, Math.max(...xs) + by * 2];
  const [top, bottom] = [Math.min(...ys) - by * 2, Math.max(...ys) + by * 2];
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
};

/** Where a curve crosses itself, at most once: both times that it is there. */
export function crossesItself({ curve: [a, b, c, d], isStraight }: Piece): readonly number[] {
  if (isStraight) return [];
  const part = (side: 'x' | 'y'): [number, number, number] => [
    d[side] - 3 * c[side] + 3 * b[side] - a[side],
    3 * (c[side] - 2 * b[side] + a[side]),
    3 * (b[side] - a[side]),
  ];
  const [[x3, x2, x1], [y3, y2, y1]] = [part('x'), part('y')];
  // Of both times, the sum and the product
  const sum = -(x1 * y3 - y1 * x3) / (x2 * y3 - y2 * x3);
  const long = x3 * x3 + y3 * y3;
  const product = sum * sum + ((x2 * x3 + y2 * y3) * sum + (x1 * x3 + y1 * y3)) / long;
  const root = Math.sqrt(sum * sum - 4 * product);
  const times = [(sum - root) / 2, (sum + root) / 2];
  return root > 1e-6 && times.every((t) => t >= 0 && t <= 1) ? times : [];
}
