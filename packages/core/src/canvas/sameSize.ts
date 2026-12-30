/** What is as wide or as high as what is pulled. */
import type { Gap } from './gaps';
import { middle, type Box } from './geometry';

type Axis = 'x' | 'y';
const SIZE = { x: 'width', y: 'height' } as const;

/** The measure of one side, along the top or along the left. */
function sideOf(box: Box, axis: Axis): Gap {
  const { x, y, width, height } = box;
  return axis === 'x'
    ? { side: 'right', from: { x, y }, to: { x: x + width, y }, length: width }
    : { side: 'bottom', from: { x, y }, to: { x, y: y + height }, length: height };
}

/** The side of a box, and that of the nearest one that is as large. Nothing when no other is. */
export function sameSizes(box: Box, others: readonly Box[], axis: Axis): Gap[] {
  const at = middle(box);
  const far = (one: Box): number => {
    const to = middle(one);
    return Math.hypot(to.x - at.x, to.y - at.y);
  };
  const nearest = others
    .filter((one) => Math.abs(one[SIZE[axis]] - box[SIZE[axis]]) < 0.01)
    .reduce<Box | undefined>(
      (best, one) => (best === undefined || far(one) < far(best) ? one : best),
      undefined,
    );
  return nearest === undefined ? [] : [sideOf(box, axis), sideOf(nearest, axis)];
}
