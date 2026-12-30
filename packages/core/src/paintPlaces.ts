/** Where the colors of a gradient lie in the box of its shape, from its upper left corner. */
import {
  add,
  distance,
  minus,
  wholeTurn,
  type Point,
  type PointOn,
  type Unit,
} from './canvas/geometry';
import type { Size } from './canvas/view';
import { angleOf, inOrder, type Paint } from './paint';

/** The way that the colors go along: `start` has the first one, and `end` the last. */
export type Way = { readonly start: Point; readonly end: Point };

export const ofLength = <U extends Unit>(point: PointOn<U>, length: number): PointOn<U> => ({
  x: point.x * length,
  y: point.y * length,
});
/** One long, at an angle as in CSS. */
export const towards = <U extends Unit = 'sheet'>(angle: number): PointOn<U> => ({
  x: Math.sin((angle * Math.PI) / 180),
  y: -Math.cos((angle * Math.PI) / 180),
});
export const middleOf = ({ across = 0.5, down = 0.5 }: Paint, { width, height }: Size): Point => ({
  x: across * width,
  y: down * height,
});
/** How far a gradient from the middle goes to the right and down. */
const reachOf = ({ reach = 1 }: Paint, { width, height }: Size): Point => ({
  x: (reach * width) / 2,
  y: (reach * height) / 2,
});

/** As long as in CSS: the first and the last color are just in two opposite corners. */
export const longOf = (angle: number, { width, height }: Size): number => {
  const { x, y } = towards(angle);
  return Math.abs(x) * width + Math.abs(y) * height;
};
export function wayOf(paint: Paint, size: Size): Way {
  const angle = angleOf(paint);
  if (paint.as === 'linear') {
    const half = ofLength(towards(angle), longOf(angle, size) / 2);
    const middle = { x: size.width / 2, y: size.height / 2 };
    return { start: minus(middle, half), end: add(middle, half) };
  }
  const start = middleOf(paint, size);
  if (paint.as !== 'conic') return { start, end: add(start, { x: reachOf(paint, size).x, y: 0 }) };
  return {
    start,
    end: add(start, ofLength(towards(angle), Math.min(size.width, size.height) / 3)),
  };
}
/** The place of a color: on the way, or around the middle. */
export function stopPlace(paint: Paint, { start, end }: Way, at: number): Point {
  if (paint.as !== 'conic') return add(start, ofLength(minus(end, start), at));
  return add(start, ofLength(towards(angleOf(paint) + at * 360), distance(start, end)));
}
/** The other way round: how far on the way a place is, from 0 to 1. */
export function partAt(paint: Paint, { start, end }: Way, place: Point): number {
  const [way, to] = [minus(end, start), minus(place, start)];
  if (paint.as === 'conic') return wholeTurn(angleTo(start, place) - angleOf(paint)) / 360;
  const long = way.x ** 2 + way.y ** 2;
  return long === 0 ? 0 : Math.min(1, Math.max(0, (to.x * way.x + to.y * way.y) / long));
}
/** The angle from one place to another, as in CSS. */
export const angleTo = <U extends Unit>(from: PointOn<U>, to: PointOn<U>): number =>
  wholeTurn((Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI);

/** The gradient in a box around its middle that is large enough for all of the shape, where it looks the same. */
export function covering(
  paint: Paint,
  size: Size,
): { middle: Point; half: Point; stops: ReturnType<typeof inOrder> } {
  const [middle, reach] = [middleOf(paint, size), reachOf(paint, size)];
  const times = Math.max(
    1,
    Math.max(middle.x, size.width - middle.x) / reach.x,
    Math.max(middle.y, size.height - middle.y) / reach.y,
  );
  const stops = inOrder(paint).map(({ at, color, opacity }) => ({
    at: at / times,
    color,
    opacity,
  }));
  return { middle, half: ofLength(reach, times), stops };
}
