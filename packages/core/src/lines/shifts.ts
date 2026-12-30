/** The pieces of a way between its first and its last, moved to the side, so that lines do not lie on each other. */
import { boxFrom, grow, minus, type Point } from '../canvas/geometry';
import type { Walls } from './around';

/** How near to a shape a piece may come by it. */
const NEAR = 4;
/** What is left of a piece beside it at least, as far as it was that long. */
const LEAST = 10;

/** Whether the pieces around the moved one still go the same way, and meet nothing. */
function isSound(before: readonly Point[], after: readonly Point[], at: number, walls: Walls) {
  return [at - 1, at, at + 1].every((i) => {
    const [a, b, c, d] = [before[i], before[i + 1], after[i], after[i + 1]];
    if (a === undefined || b === undefined || c === undefined || d === undefined) return false;
    const [was, is] = [minus(b, a), minus(d, c)];
    const [long, now] = [was.x + was.y, is.x + is.y];
    const isAlike = now * Math.sign(long) >= Math.min(LEAST, Math.abs(long));
    return isAlike && walls(grow(boxFrom(c, d), NEAR)).length === 0;
  });
}

/** One that has no room there stays where it is. */
export function shiftedBy(
  points: Point[],
  shifts: readonly number[] | undefined,
  walls: Walls,
): Point[] {
  if (shifts === undefined || points.length < 4) return points;
  return shifts.slice(0, points.length - 3).reduce<Point[]>((now, by, i) => {
    const [a, b] = [now[i + 1], now[i + 2]];
    if (by === 0 || a === undefined || b === undefined) return now;
    const to = Math.abs(a.x - b.x) < 0.01 ? { x: by, y: 0 } : { x: 0, y: by };
    const next = now.map((point, at) =>
      at === i + 1 || at === i + 2 ? { x: point.x + to.x, y: point.y + to.y } : point,
    );
    return isSound(now, next, i + 1, walls) ? next : now;
  }, points);
}
