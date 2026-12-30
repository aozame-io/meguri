/** The outline of what covers the dots of a picture, as curves: how letters of any font become a form. */
import type { Point } from '../canvas/geometry';
import type { Way } from './knots';
import { ringed } from './parting';
import { simplified } from './simplifying';

/** How much each dot is covered, from 0 to 255, row by row. */
export type Cover = {
  readonly dots: ArrayLike<number>;
  readonly width: number;
  readonly height: number;
};
const HALF = 127.5;

/**
 * Rings around what is covered at least by half, each point between the middles of two dots. What is covered lies on
 * the same side all the way, so a hole goes the other way around than what it is in.
 */
export function ringsAround({ dots, width, height }: Cover): Point[][] {
  const across = width + 2;
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : (dots[y * width + x] ?? 0);
  // Each edge between two neighbors has a number: even ones go to the right, odd ones down
  const edge = (x: number, y: number, isDown: boolean): number =>
    2 * ((y + 1) * across + x + 1) + (isDown ? 1 : 0);
  const next = new Map<number, number>();
  const look = (x: number, y: number): void => {
    const corners = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)];
    const isIn = corners.map((one) => one > HALF);
    if (isIn.every((one) => one === isIn[0])) return;
    const edges = [
      edge(x, y, false),
      edge(x + 1, y, true),
      edge(x, y + 1, false),
      edge(x, y, true),
    ];
    const crossed = edges.flatMap((id, i) =>
      isIn[i] === isIn[(i + 1) % 4] ? [] : [{ id, enters: isIn[i] === false }],
    );
    // With two covered corners across from each other, the middle says whether they are joined
    const isJoined = crossed.length === 4 && corners.reduce((sum, one) => sum + one, 0) / 4 > HALF;
    crossed.forEach(({ id, enters }, i) => {
      const to = crossed[(i + (isJoined ? crossed.length - 1 : 1)) % crossed.length];
      if (enters && to !== undefined) next.set(id, to.id);
    });
  };
  // oxlint-disable-next-line no-restricted-syntax -- millions of dots, for which a list of them all would be made
  for (let y = -1; y < height; y += 1) {
    // oxlint-disable-next-line no-restricted-syntax -- the same
    for (let x = -1; x < width; x += 1) look(x, y);
  }
  const pointOn = (id: number): Point => {
    const cell = Math.floor(id / 2);
    const [x, y] = [(cell % across) - 1, Math.floor(cell / across) - 1];
    const isDown = id % 2 === 1;
    const [from, to] = [at(x, y), isDown ? at(x, y + 1) : at(x + 1, y)];
    const by = (HALF - from) / (to - from);
    return isDown ? { x: x + 0.5, y: y + 0.5 + by } : { x: x + 0.5 + by, y: y + 0.5 };
  };
  return [...next.keys()].flatMap((start) => {
    const ring: Point[] = [];
    let now = next.get(start);
    // oxlint-disable-next-line no-restricted-syntax -- goes from one to the next until it is back
    while (now !== undefined) {
      const to = next.get(now);
      next.delete(now);
      if (to !== undefined) ring.push(pointOn(now));
      now = to;
    }
    return ring.length === 0 ? [] : [ring];
  });
}

const areaOf = (ring: readonly Point[]): number =>
  Math.abs(
    ring.reduce((sum, { x, y }, i) => {
      const last = ring.at(i - 1) ?? { x, y };
      return sum + (last.x * y - x * last.y) / 2;
    }, 0),
  );
/** Smaller than this many dots it is a speck. */
const SPECK = 3;
/** The whole outline, laid through curves that stay within half a dot of it. `undefined` when nothing is covered. */
export function tracedWay(cover: Cover): Way | undefined {
  const rings = ringsAround(cover).filter((ring) => areaOf(ring) >= SPECK);
  return ringed(
    rings.map((ring) => simplified({ knots: ring.map((at) => ({ at })), closed: true }, 0.5)),
  );
}
