/** Forms made one that remember what they were made of, and forms cut into the pieces that their edges make. */
import type { Point } from '../canvas/geometry';
import { combined, piecesIn } from './combine';
import { isInside, outlineOf } from './inside';
import { pathOfWay, wayOfPath, type Combine, type Way } from './knots';
import { pointOf } from './meeting';
import { curvesOf, ringed, ringsOfWay } from './parting';
import { strokesOf, type Path } from './path';

/** The points of an outline, also of one with several rings. */
export const waysOfPath = (path: Path): Way | undefined =>
  ringed(strokesOf(path).flatMap((stroke) => wayOfPath(stroke) ?? []));

/** One form of several, from the back to the front, with those in it. Nothing when no place would be left. */
export function madeOf(ways: readonly Way[], how: Combine): Way | undefined {
  const whole = combined(ways.map(pathOfWay), how);
  return whole && { ...whole, made: { how, of: ways } };
}

/** What a ring takes up: less than 0 for a hole, which goes the other way around. */
function sizeOf(ring: Way): number {
  const points = curvesOf(ring).flatMap((curve) =>
    [0, 0.25, 0.5, 0.75].map((t) => pointOf(curve, t)),
  );
  return points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    return sum + (a.x * b.y - b.x * a.y) / 2;
  }, 0);
}
/** How much room a closed form takes, without its holes. */
export const roomOf = (way: Way): number =>
  Math.abs(ringsOfWay(way).reduce((sum, ring) => sum + sizeOf(ring), 0));
/** Each part of a form that lies apart from the others, with the holes in it. */
export function apartOf(way: Way): Way[] {
  const rings = ringsOfWay(way).map((ring) => ({ ring, size: sizeOf(ring) }));
  const outer = rings
    .filter(({ size }) => size > 0)
    .map(({ ring, size }) => ({ ring, size, outline: outlineOf(piecesIn(pathOfWay(ring))) }));
  const homeOf = (point: Point) =>
    outer.filter(({ outline }) => isInside(outline, point)).toSorted((a, b) => a.size - b.size)[0]
      ?.ring;
  const holes = rings
    .filter(({ size }) => size <= 0)
    .map(({ ring }) => {
      const [curve] = curvesOf(ring);
      return { ring, home: curve && homeOf(pointOf(curve, 0.5)) };
    });
  return outer.flatMap(({ ring }) => {
    const own = holes.filter(({ home }) => home === ring).map((hole) => hole.ring);
    return ringed([ring, ...own]) ?? [];
  });
}

export type Cell = {
  readonly way: Way;
  /** Which of the forms lies furthest in front there. */
  readonly top: number;
};
/** All pieces that several forms cut each other into. None of them lies on another one. */
export function dividedForms(paths: readonly Path[]): Cell[] {
  const cells = paths.reduce<{ path: Path; top: number }[]>((before, path, top) => {
    const cut = before.flatMap((cell) => {
      const [on, beside] = [
        combined([cell.path, path], 'intersect'),
        combined([cell.path, path], 'subtract'),
      ];
      return [
        ...(beside === undefined ? [] : [{ path: pathOfWay(beside), top: cell.top }]),
        ...(on === undefined ? [] : [{ path: pathOfWay(on), top }]),
      ];
    });
    const alone = combined([path, ...before.map((cell) => cell.path)], 'subtract');
    return alone === undefined ? cut : [...cut, { path: pathOfWay(alone), top }];
  }, []);
  return cells.flatMap(({ path, top }) => {
    const way = waysOfPath(path);
    return way === undefined ? [] : apartOf(way).map((one) => ({ way: one, top }));
  });
}
