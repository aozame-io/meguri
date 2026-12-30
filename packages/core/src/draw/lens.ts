/** Where the points of a shape are seen that is turned in space. */
import { boxAround, middle, type Box, type Point } from '../canvas/geometry';
import type { Placed } from '../shapes/place';
import type { Tilt } from '../tilt';

/** The rows of a matrix that also says how far away a point is: what it is divided by. */
export type Lens = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];
/** What is behind the eye would come out in front, upside down. */
const NEAREST = 0.05;
export const seenAt = ([x, y, far]: Lens, at: Point): Point => {
  const by = (row: readonly [number, number, number]): number =>
    row[0] * at.x + row[1] * at.y + row[2];
  const away = Math.max(NEAREST, by(far));
  return { x: by(x) / away, y: by(y) / away };
};

const radians = (turn: number): number => (turn * Math.PI) / 180;
const known = new WeakMap<Placed, { readonly tilt: Tilt; readonly lens: Lens }>();
/** For a shape and all that lies in it, around its middle. */
export function lensOf(placed: Placed, tilt: Tilt): Lens {
  const before = known.get(placed);
  if (before?.tilt === tilt) return before.lens;
  const { x: cx, y: cy } = middle(placed.box);
  const [a, b, r] = [radians(tilt.x), radians(tilt.y), radians(placed.rotation)];
  const [cosA, sinA, cosB, sinB, cos, sin] = [
    Math.cos(a),
    Math.sin(a),
    Math.cos(b),
    Math.sin(b),
    Math.cos(r),
    Math.sin(r),
  ];
  // First around the line down, then around the one across, as CSS does
  const [across, down, near] = [
    [cosB, 0],
    [sinA * sinB, cosA],
    [-cosA * sinB, sinA],
  ] as const;
  /** From the sheet to how the shape itself counts, whatever way it is turned. */
  const own = ([u, v]: readonly [number, number]): readonly [number, number] => [
    u * cos - v * sin,
    u * sin + v * cos,
  ];
  const [p, q, n] = [own(across), own(down), own(near)];
  const by = tilt.camera === 0 ? 0 : -1 / tilt.camera;
  const far = [n[0] * by, n[1] * by, 1 + tilt.depth * by] as const;
  const [xx, xy] = [cos * p[0] - sin * q[0], cos * p[1] - sin * q[1]];
  const [yx, yy] = [sin * p[0] + cos * q[0], sin * p[1] + cos * q[1]];
  const last = far[2] - far[0] * cx - far[1] * cy;
  const lens: Lens = [
    [xx + cx * far[0], xy + cx * far[1], cx * last - xx * cx - xy * cy],
    [yx + cy * far[0], yy + cy * far[1], cy * last - yx * cx - yy * cy],
    [far[0], far[1], last],
  ];
  known.set(placed, { tilt, lens });
  return lens;
}
/** Where a point of the sheet is seen. */
const tiltedAt = (placed: Placed, tilt: Tilt, at: Point): Point => seenAt(lensOf(placed, tilt), at);
export function tiltedBox({ x, y, width, height }: Box, placed: Placed, tilt: Tilt): Box {
  const corners = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
  return (
    boxAround(corners.map((corner) => tiltedAt(placed, tilt, corner))) ?? { x, y, width, height }
  );
}

/** First the one, and then the other. */
export function after([p, q, r]: Lens, [across, down, far]: Lens): Lens {
  const row = ([a, b, c]: Lens[number]): Lens[number] => [
    a * p[0] + b * q[0] + c * r[0],
    a * p[1] + b * q[1] + c * r[1],
    a * p[2] + b * q[2] + c * r[2],
  ];
  return [row(across), row(down), row(far)];
}
export const shiftedBy = ({ x, y }: Point): Lens => [
  [1, 0, x],
  [0, 1, y],
  [0, 0, 1],
];
/** Less than that, a shape is seen from its side, and every point of it at about the same place. */
const THIN = 0.02;
/** The way back: from where a point is seen to where it is. Nothing for a shape that is seen from its side. */
export function backThrough([[a, b, c], [d, e, f], [g, h, i]]: Lens): Lens | undefined {
  const all = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(all) < THIN) return undefined;
  return [
    [(e * i - f * h) / all, (c * h - b * i) / all, (b * f - c * e) / all],
    [(f * g - d * i) / all, (a * i - c * g) / all, (c * d - a * f) / all],
    [(d * h - e * g) / all, (b * g - a * h) / all, (a * e - b * d) / all],
  ];
}
