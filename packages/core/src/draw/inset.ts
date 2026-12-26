import type { Box } from '../canvas/geometry';
/** What frames leave of an element of the page that stands in the drawing, such as a video, in the words of CSS. */
import { tidy } from '../canvas/marks';
import { radiiOf } from '../shapes/corners';
import { canRound } from '../shapes/forms';
import type { Placed } from '../shapes/place';

const px = (value: number): string => `${String(tidy(value))}px`;
/** The corners of a box, from the upper left one on. */
const cornersOf = ({ x, y, width, height }: Box) =>
  [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ] as const;

/** `left`: what is seen of the box. Where it reaches into a round corner of a frame, it is as round there. Empty when nothing is cut off. */
export function insetOf(box: Box, left: Box, frames: readonly Placed[]): string {
  const sides = [
    left.y - box.y,
    box.x + box.width - left.x - left.width,
    box.y + box.height - left.y - left.height,
    left.x - box.x,
  ].map(px);
  const own = cornersOf(left);
  const radii = own.map(([x, y], i) =>
    Math.max(
      0,
      ...frames.flatMap(({ box: frame, shape, rotation }) => {
        const [cornerX = 0, cornerY = 0] = cornersOf(frame)[i] ?? [];
        const isThere = Math.abs(cornerX - x) < 0.5 && Math.abs(cornerY - y) < 0.5;
        return isThere && rotation === 0 && canRound(shape.shape) ? (radiiOf(shape)[i] ?? 0) : [];
      }),
    ),
  );
  const isRound = radii.some((radius) => radius > 0);
  if (!isRound && sides.every((side) => side === '0px')) return '';
  return `inset(${sides.join(' ')}${isRound ? ` round ${radii.map(px).join(' ')}` : ''})`;
}
