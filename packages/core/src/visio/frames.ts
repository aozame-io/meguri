/** Where a shape stands. Visio counts upwards from the lower left corner, and turns and mirrors a shape around a pin. */
import { add, minus, turned, type Point } from '../canvas/geometry';
import type { Sheet } from './sheet';

/** The box of a shape or a page, in units of a drawing. */
export type Frame = {
  readonly width: number;
  readonly height: number;
  /** On the page, where it is turned around it. */
  readonly center: Point;
  readonly rotation: number;
  readonly flipX: boolean;
  readonly flipY: boolean;
};
export type Stand = {
  /** The middle in what it lies in, from the upper left corner of that and before that is turned. */
  readonly center: Point;
  readonly rotation: number;
  readonly frame: Frame;
};

const HERE: Point = { x: 0, y: 0 };
const degrees = (radians: number): number => (radians * 180) / Math.PI;

const halfOf = ({ width, height }: Frame): Point => ({ x: width / 2, y: height / 2 });
/** The upper left corner on the page, were it not turned: what lies in it is counted from there. */
export const cornerOf = (frame: Frame): Point => minus(frame.center, halfOf(frame));
/** A place in the frame, from its upper left corner, as one on the page. */
export const onPage = (frame: Frame, point: Point): Point =>
  turned(add(cornerOf(frame), point), frame.center, frame.rotation);
/** The other way: a place on the page as parts of the width and height. */
export function partOf(frame: Frame, point: Point): Point {
  const flat = minus(turned(point, frame.center, -frame.rotation), cornerOf(frame));
  return {
    x: frame.width === 0 ? 0.5 : flat.x / frame.width,
    y: frame.height === 0 ? 0.5 : flat.y / frame.height,
  };
}

/** Puts a place of a shape, in inches and as Visio counts, into the frame that the shape lies in. */
export function putter(sheet: Sheet, outer: Frame, scale: number): (point: Point) => Point {
  const pin = { x: sheet.number('PinX'), y: sheet.number('PinY') };
  const own = {
    x: sheet.number('LocPinX', sheet.number('Width') / 2),
    y: sheet.number('LocPinY', sheet.number('Height') / 2),
  };
  const angle = degrees(sheet.number('Angle'));
  const [turnsX, turnsY] = [sheet.number('FlipX') === 1, sheet.number('FlipY') === 1];
  return (point) => {
    const away = minus(point, own);
    const flat = { x: turnsX ? -away.x : away.x, y: turnsY ? -away.y : away.y };
    const { x, y } = add(pin, turned(flat, HERE, angle));
    const [left, up] = [x * scale, y * scale];
    return { x: outer.flipX ? outer.width - left : left, y: outer.flipY ? up : outer.height - up };
  };
}

export function standOf(sheet: Sheet, outer: Frame, scale: number): Stand {
  const [wide, high] = [sheet.number('Width'), sheet.number('Height')];
  const center = putter(sheet, outer, scale)({ x: wide / 2, y: high / 2 });
  // Mirrored with what it lies in, it is turned the other way
  const way = outer.flipX === outer.flipY ? -1 : 1;
  const rotation = way * degrees(sheet.number('Angle')) + 0;
  return {
    center,
    rotation,
    frame: {
      width: Math.abs(wide) * scale,
      height: Math.abs(high) * scale,
      center: onPage(outer, center),
      rotation: outer.rotation + rotation,
      flipX: (sheet.number('FlipX') === 1) !== outer.flipX,
      flipY: (sheet.number('FlipY') === 1) !== outer.flipY,
    },
  };
}
