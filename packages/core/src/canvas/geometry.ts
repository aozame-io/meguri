/**
 * Points and boxes. Nothing in canvas/ knows what is drawn, but each of them is either on the sheet, in the unit of the drawing, or on
 * the screen, in pixels from the corner of the canvas. The types tell them apart, so that none is taken for the other: `toScreen` and
 * `toSheet` turn one into the other.
 */
declare const unit: unique symbol;
export type Unit = 'sheet' | 'screen';
/** `unit` is only there for the types. No point has it. As a function it stands for one unit, and never for either of them. */
export type PointOn<U extends Unit> = {
  readonly x: number;
  readonly y: number;
  readonly [unit]?: (one: U) => U;
};
export type BoxOn<U extends Unit> = PointOn<U> & {
  readonly width: number;
  readonly height: number;
};
export type Point = PointOn<'sheet'>;
export type Box = BoxOn<'sheet'>;
export type ScreenPoint = PointOn<'screen'>;
export type ScreenBox = BoxOn<'screen'>;

export const add = <U extends Unit = 'sheet'>(a: PointOn<U>, b: PointOn<U>): PointOn<U> => ({
  x: a.x + b.x,
  y: a.y + b.y,
});
export const minus = <U extends Unit = 'sheet'>(a: PointOn<U>, b: PointOn<U>): PointOn<U> => ({
  x: a.x - b.x,
  y: a.y - b.y,
});
export const distance = <U extends Unit = 'sheet'>(a: PointOn<U>, b: PointOn<U>): number =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const between = <U extends Unit = 'sheet'>(
  a: PointOn<U>,
  b: PointOn<U>,
  part = 0.5,
): PointOn<U> => ({
  x: a.x + (b.x - a.x) * part,
  y: a.y + (b.y - a.y) * part,
});
export const samePoint = <U extends Unit = 'sheet'>(a: PointOn<U>, b: PointOn<U>): boolean =>
  Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;

export const middle = <U extends Unit = 'sheet'>(box: BoxOn<U>): PointOn<U> => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
});
export const grow = <U extends Unit = 'sheet'>(box: BoxOn<U>, by: number): BoxOn<U> => ({
  x: box.x - by,
  y: box.y - by,
  width: box.width + 2 * by,
  height: box.height + 2 * by,
});
export const cornersOf = <U extends Unit = 'sheet'>({
  x,
  y,
  width,
  height,
}: BoxOn<U>): [PointOn<U>, PointOn<U>, PointOn<U>, PointOn<U>] => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];

/** The box from one corner to the opposite one, whichever way it was drawn. */
export const boxFrom = <U extends Unit = 'sheet'>(a: PointOn<U>, b: PointOn<U>): BoxOn<U> => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
});

/** The smallest box around the points; nothing around no points. */
export function boxAround<U extends Unit = 'sheet'>(
  points: readonly PointOn<U>[],
): BoxOn<U> | undefined {
  if (points.length === 0) return undefined;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  // oxlint-disable-next-line no-restricted-syntax -- asked for every shape at each step of a drag; one pass for the four sides
  for (const { x, y } of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export const holds = <U extends Unit = 'sheet'>(box: BoxOn<U>, { x, y }: PointOn<U>): boolean =>
  x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

export const holdsBox = <U extends Unit = 'sheet'>(outer: BoxOn<U>, inner: BoxOn<U>): boolean =>
  cornersOf(inner).every((corner) => holds(outer, corner));

/** Whether they have a part in common, and not only an edge. */
export const overlaps = <U extends Unit = 'sheet'>(a: BoxOn<U>, b: BoxOn<U>): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export const sameBox = <U extends Unit = 'sheet'>(a: BoxOn<U>, b: BoxOn<U>): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** The point turned around another, clockwise as on a screen. */
export function turned<U extends Unit = 'sheet'>(
  point: PointOn<U>,
  around: PointOn<U>,
  degrees: number,
): PointOn<U> {
  if (degrees === 0) return point;
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const { x, y } = minus(point, around);
  return { x: around.x + x * cos - y * sin, y: around.y + x * sin + y * cos };
}

/** The corners of a box that is turned around its middle. */
export const turnedCorners = <U extends Unit = 'sheet'>(
  box: BoxOn<U>,
  degrees: number,
): PointOn<U>[] => cornersOf(box).map((corner) => turned(corner, middle(box), degrees));

/** The box in another size, with its upper left corner where it is seen while the box is turned. */
export function boxFromCorner<U extends Unit = 'sheet'>(
  box: BoxOn<U>,
  degrees: number,
  { width, height }: Pick<Box, 'width' | 'height'>,
): BoxOn<U> {
  if (degrees === 0) return { x: box.x, y: box.y, width, height };
  const corner = turned(box, middle(box), degrees);
  const center = add(corner, turned({ x: width / 2, y: height / 2 }, { x: 0, y: 0 }, degrees));
  return { x: center.x - width / 2, y: center.y - height / 2, width, height };
}

/** Which way `to` lies from `from`: 0 is up, 90 is to the right. */
export const bearing = <U extends Unit = 'sheet'>(from: PointOn<U>, to: PointOn<U>): number =>
  (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI + 90;

/** An angle from 0 up to 360. */
export const wholeTurn = (degrees: number): number => ((degrees % 360) + 360) % 360;

/** How far the point is from the straight piece between two others. */
export function awayFrom<U extends Unit = 'sheet'>(
  point: PointOn<U>,
  a: PointOn<U>,
  b: PointOn<U>,
): number {
  const long = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (long === 0) return distance(point, a);
  const part = ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / long;
  return distance(point, between(a, b, Math.min(1, Math.max(0, part))));
}
