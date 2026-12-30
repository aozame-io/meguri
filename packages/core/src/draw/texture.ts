/** A form whose edge is uneven, as of torn paper or chalk. */
import { add, between, minus, type Point } from '../canvas/geometry';
import { CLOSE, flattened, strokesOf, type Move, type Path } from '../shapes/path';
import { chance } from './chance';

/** More corners than that slow the drawing down. */
const MOST = 3000;

/** Points that far from each other along the way. */
function everyStep(points: readonly Point[], step: number): Point[] {
  return points.flatMap((point, i) => {
    const next = points[i + 1];
    if (next === undefined) return [point];
    const count = Math.max(1, Math.round(Math.hypot(next.x - point.x, next.y - point.y) / step));
    return Array.from({ length: count }, (_, j) => between(point, next, j / count));
  });
}
const lengthOf = (points: readonly Point[]): number =>
  points.reduce((sum, { x, y }, i) => {
    const next = points[i + 1];
    return next === undefined ? sum : sum + Math.hypot(next.x - x, next.y - y);
  }, 0);

/** `reach` is how far a corner goes from where the edge was, and `grain` how far it is to the next. */
export const textured = (path: Path, reach: number, grain: number): Path =>
  strokesOf(path).flatMap((stroke, which) => {
    const isClosed = stroke.at(-1)?.by === 'close';
    const straight = flattened(stroke);
    const all = everyStep(straight, Math.max(grain, lengthOf(straight) / MOST));
    const points = isClosed ? all.slice(0, -1) : all;
    const moved = points.map((point, i) => {
      const [before, after] = [points.at(i - 1) ?? point, points[(i + 1) % points.length] ?? point];
      const along = minus(after, before);
      const long = Math.hypot(along.x, along.y);
      const by = long === 0 ? 0 : ((chance(i, which, 5) * 2 - 1) * reach) / long;
      return add(point, { x: -along.y * by, y: along.x * by });
    });
    const moves = moved.map((to, i): Move => ({ by: i === 0 ? 'jump' : 'line', to }));
    if (isClosed) moves.push(CLOSE);
    return moves;
  });
