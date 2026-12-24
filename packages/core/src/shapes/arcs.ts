/** Pieces of an ellipse as the curves that a path is made of. */
import { add, minus, turned, type Point } from '../canvas/geometry';
import { curve, line, type Move } from './path';

const HERE: Point = { x: 0, y: 0 };

/** Around the ellipse from one angle to another, in radians and clockwise as on a screen. Its axes are turned by `turn` degrees. */
export function sweep(
  center: Point,
  size: Point,
  turn: number,
  angles: { readonly from: number; readonly by: number },
): Move[] {
  const pieces = Math.max(1, Math.ceil(Math.abs(angles.by) / (Math.PI / 2) - 1e-9));
  const step = angles.by / pieces;
  const pull = (4 / 3) * Math.tan(step / 4);
  const put = (x: number, y: number): Point =>
    add(center, turned({ x: x * size.x, y: y * size.y }, HERE, turn));
  return Array.from({ length: pieces }, (_, i) => {
    const [a, b] = [angles.from + step * i, angles.from + step * (i + 1)];
    const one = put(Math.cos(a) - pull * Math.sin(a), Math.sin(a) + pull * Math.cos(a));
    const two = put(Math.cos(b) + pull * Math.sin(b), Math.sin(b) - pull * Math.cos(b));
    const to = put(Math.cos(b), Math.sin(b));
    return curve(one.x, one.y, two.x, two.y, to.x, to.y);
  });
}

export type Arc = {
  readonly rx: number;
  readonly ry: number;
  /** How far the axes are turned, in degrees. */
  readonly turn: number;
  readonly large: boolean;
  readonly clockwise: boolean;
};
/** The arc between two points, given as the path of an SVG has it. */
export function arcTo(from: Point, arc: Arc, to: Point): Move[] {
  let [rx, ry] = [Math.abs(arc.rx), Math.abs(arc.ry)];
  if (rx < 1e-9 || ry < 1e-9) return [line(to.x, to.y)];
  const half = turned({ x: (from.x - to.x) / 2, y: (from.y - to.y) / 2 }, HERE, -arc.turn);
  if (half.x === 0 && half.y === 0) return [];
  // An ellipse that is too small to reach both grows until it does
  const reach = Math.hypot(half.x / rx, half.y / ry);
  if (reach > 1) [rx, ry] = [rx * reach, ry * reach];
  const [u, v] = [half.x / rx, half.y / ry];
  const far = u * u + v * v;
  const side = arc.large === arc.clockwise ? -1 : 1;
  const out = side * Math.sqrt(Math.max(0, (1 - far) / far));
  // The middle, where the ellipse is a circle of radius 1 around it
  const [cx, cy] = [out * v, -out * u];
  const middle = turned({ x: cx * rx, y: cy * ry }, HERE, arc.turn);
  const center = add({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, middle);
  const start = Math.atan2(v - cy, u - cx);
  const end = Math.atan2(-v - cy, -u - cx);
  const turn = 2 * Math.PI;
  const by = (((end - start) % turn) + turn) % turn;
  return sweep(center, { x: rx, y: ry }, arc.turn, {
    from: start,
    by: arc.clockwise ? by : by - turn,
  });
}

/** The middle of the circle through three points; nothing when they lie in a row. */
export function circleThrough(a: Point, b: Point, c: Point): Point | undefined {
  const [p, q] = [minus(b, a), minus(c, a)];
  const twice = 2 * (p.x * q.y - p.y * q.x);
  if (Math.abs(twice) < 1e-9 * (Math.hypot(p.x, p.y) * Math.hypot(q.x, q.y) + 1e-9))
    return undefined;
  const [pp, qq] = [p.x * p.x + p.y * p.y, q.x * q.x + q.y * q.y];
  return add(a, { x: (q.y * pp - p.y * qq) / twice, y: (p.x * qq - q.x * pp) / twice });
}
