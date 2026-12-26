/** Whether a place lies in an outline of closed rings. A ring in another one that goes the other way around is a hole. */
import { boxAround, distance, grow, type Box, type Point } from '../canvas/geometry';
import { pointOf, type Piece } from './meeting';

/** A part of a piece that goes only up or only down, or nothing of it does. */
type Slope = { readonly piece: Piece; readonly from: number; readonly to: number };
export type Outline = { readonly slopes: readonly Slope[]; readonly box: Box };

/** Where a curve is as high as nowhere beside it. */
function turnsOf({ curve: [a, b, c, d], isStraight }: Piece): number[] {
  if (isStraight) return [];
  const [square, linear, fixed] = [
    d.y - 3 * c.y + 3 * b.y - a.y,
    2 * (c.y - 2 * b.y + a.y),
    b.y - a.y,
  ];
  const root = Math.sqrt(linear * linear - 4 * square * fixed);
  // Not with the difference of two numbers that are all but the same
  const sum = -(linear + (linear < 0 ? -root : root)) / 2;
  return [sum / square, fixed / sum].filter((t) => t > 0 && t < 1).toSorted((x, y) => x - y);
}
const NOWHERE: Box = { x: 0, y: 0, width: 0, height: 0 };
/** A box that a piece with these points lies in, and what is so near to it. */
export const boxNear = (points: readonly Point[], near: number): Box =>
  grow(boxAround(points) ?? NOWHERE, near);

export const outlineOf = (pieces: readonly Piece[]): Outline => ({
  slopes: pieces.flatMap((piece) => {
    const stops = [0, ...turnsOf(piece), 1];
    return stops.slice(1).map((to, i) => ({ piece, from: stops[i] ?? 0, to }));
  }),
  box: boxNear(
    pieces.flatMap(({ curve }) => curve),
    0,
  ),
});

/** Counts how often the outline goes around the point, along a line from there to the right. */
export function isInside({ slopes, box }: Outline, { x, y }: Point): boolean {
  if (x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height) return false;
  let around = 0;
  slopes.forEach(({ piece, from, to }) => {
    const [start, end] = [pointOf(piece, from), pointOf(piece, to)];
    if (start.y <= y === end.y <= y) return;
    const isDown = start.y <= y;
    let [low, high] = [from, to];
    // oxlint-disable-next-line no-restricted-syntax -- halves the room a fixed number of times, for every line of a text
    for (let i = 0; i < 40; i += 1) {
      const middle = (low + high) / 2;
      if (pointOf(piece, middle).y <= y === isDown) low = middle;
      else high = middle;
    }
    if (pointOf(piece, low).x > x) around += isDown ? 1 : -1;
  });
  return around !== 0;
}

/** What counts as the same place among outlines that are so large. */
export function nearFor(pieces: readonly Piece[]): number {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  pieces.forEach(({ curve }) => {
    curve.forEach(({ x, y }) => {
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
    });
  });
  return pieces.length === 0 ? 0 : Math.max(right - left, bottom - top) / 100_000;
}

/** Gives points that are all but the same one place. */
export function gathering(near: number): (point: Point) => Point {
  const places: Point[] = [];
  return (point) => {
    const known = places.find(
      (place) => Math.abs(place.x - point.x) <= near && distance(place, point) <= near,
    );
    if (known === undefined) places.push(point);
    return known ?? point;
  };
}
