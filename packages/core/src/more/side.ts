/** Things as the text tells them, or as they are on the page now: both are asked the same. */
import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { plain, type Shape, type Thing } from '../model';
import { placeOf, type Family } from '../shapes/place';

export type Side = {
  readonly family: Family;
  readonly things: readonly Thing[];
  readonly named: (key: string) => Shape | undefined;
  /** On the sheet. */
  readonly boxOf: (shape: Shape) => Box;
};
export function sideOf(family: Family, things: readonly Thing[]): Side {
  // The first one keeps the name when somebody made a second one of it
  const shapes = new Map(
    things
      .toReversed()
      .flatMap((thing) => (thing.kind === 'shape' ? [[thing.told?.key, thing] as const] : [])),
  );
  /** Asked for again and again: every shape asks which of the others it stands on. */
  const boxes = new Map<Shape, Box>();
  return {
    family,
    things,
    named: (key) => shapes.get(key),
    boxOf(shape) {
      const box = boxes.get(shape) ?? placeOf(family, shape).box;
      boxes.set(shape, box);
      return box;
    },
  };
}

/** As a text is read: one space at a time, and none at the ends of its lines. */
export const labelIn = (thing: Pick<Thing, 'text'>): string =>
  plain(thing.text)
    .split('\n')
    .map((line) => line.replaceAll(/[^\S\n]+/gu, ' ').trim())
    .join('\n')
    .trim();

export const middleOf = ({ x, y, width, height }: Box) => ({
  x: x + width / 2,
  y: y + height / 2,
});
const isIn = (box: Box, inner: Box): boolean => {
  const { x, y } = middleOf(inner);
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
};
/** The smallest of the boxes that a shape stands on, and else the nearest that it is said to lie in. */
export function homeOf(
  side: Side,
  shape: Shape,
  homes: readonly Shape[],
  outer: readonly ThingId[],
): Shape | undefined {
  const own = side.boxOf(shape);
  const others = homes.filter(({ id }) => id !== shape.id);
  const [found] = others
    .map((home) => ({ home, box: side.boxOf(home) }))
    .filter(({ box }) => isIn(box, own) && box.width * box.height > own.width * own.height)
    .toSorted((a, b) => a.box.width * a.box.height - b.box.width * b.box.height);
  return found?.home ?? others.find(({ id }) => outer.includes(id));
}
