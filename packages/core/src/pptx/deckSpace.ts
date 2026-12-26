/** Where things of a PowerPoint file stand: in a group with a grid of its own, turned and mirrored with it. */
import { add, middle, minus, turned, type Box, type Point } from '../canvas/geometry';
import type { XmlElement } from '../file/xml';
import { degreesFrom, into, isOn, pixels, tidy } from './deckXml';

/** What a thing lies in: the slide, or a group. */
export type Space = {
  /** Where its grid begins, and how much larger its things are than they say. */
  readonly from: Point;
  readonly by: Point;
  readonly width: number;
  readonly flipX: boolean;
  readonly flipY: boolean;
  readonly height: number;
  /** A place in it, from its corner, as one on the slide. */
  readonly onSlide: (point: Point) => Point;
};
export type Stand = {
  /** From the corner of what it lies in. */
  readonly box: Box;
  readonly rotation: number;
  readonly flipX: boolean;
  readonly flipY: boolean;
};

export const slideSpace = ({ width, height }: { width: number; height: number }): Space => ({
  from: { x: 0, y: 0 },
  by: { x: 1, y: 1 },
  width,
  height,
  flipX: false,
  flipY: false,
  onSlide: (point) => point,
});

const pointIn = (element: XmlElement | undefined, x: string, y: string): Point => ({
  x: pixels(element?.attrs[x]) ?? 0,
  y: pixels(element?.attrs[y]) ?? 0,
});
/** Where an `xfrm` puts a thing. */
export function standIn(space: Space, xfrm: XmlElement): Stand {
  const [at, size] = [pointIn(into(xfrm, 'off'), 'x', 'y'), pointIn(into(xfrm, 'ext'), 'cx', 'cy')];
  const turn = degreesFrom(xfrm.attrs['rot']) ?? 0;
  // One that lies on its side is pulled across by what the group is pulled down
  const isOnSide = Math.abs((((turn % 180) + 180) % 180) - 90) <= 45;
  const { by, from } = space;
  const [wide, high] = [size.x * (isOnSide ? by.y : by.x), size.y * (isOnSide ? by.x : by.y)];
  const center = {
    x: (at.x + size.x / 2 - from.x) * by.x,
    y: (at.y + size.y / 2 - from.y) * by.y,
  };
  const put = {
    x: space.flipX ? space.width - center.x : center.x,
    y: space.flipY ? space.height - center.y : center.y,
  };
  return {
    box: {
      x: tidy(put.x - wide / 2),
      y: tidy(put.y - high / 2),
      width: tidy(wide),
      height: tidy(high),
    },
    // Mirrored with what it lies in, it is turned the other way
    rotation: ((((space.flipX === space.flipY ? turn : -turn) % 360) + 360) % 360) + 0,
    flipX: isOn(xfrm.attrs['flipH']) !== space.flipX,
    flipY: isOn(xfrm.attrs['flipV']) !== space.flipY,
  };
}
/** The space in a group that stands there. */
export function spaceIn(outer: Space, stand: Stand, xfrm: XmlElement): Space {
  const { box, rotation, flipX, flipY } = stand;
  const grid = pointIn(into(xfrm, 'chExt'), 'cx', 'cy');
  const by = {
    x: grid.x > 0 ? box.width / grid.x : 1,
    y: grid.y > 0 ? box.height / grid.y : 1,
  };
  return {
    from: pointIn(into(xfrm, 'chOff'), 'x', 'y'),
    by,
    width: box.width,
    height: box.height,
    flipX,
    flipY,
    onSlide: (point) => outer.onSlide(turned(add(box, point), middle(box), rotation)),
  };
}
/** A place in a box as parts of it, as the thing stands: turned back, and from its corner. */
export function partIn({ box, rotation }: Pick<Stand, 'box' | 'rotation'>, point: Point): Point {
  const flat = minus(turned(point, middle(box), -rotation), box);
  return {
    x: box.width === 0 ? 0.5 : flat.x / box.width,
    y: box.height === 0 ? 0.5 : flat.y / box.height,
  };
}
