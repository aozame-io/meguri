import type { Shape } from '../model';
/** How large a shape has to be for its text to have the room it needs. */
import { isVertical } from '../textFlow';
import { formOf } from './forms';
import { textBox } from './place';

export type Side = 'width' | 'height';

/** How much of the shape the text would have, were a side of it this long. */
const roomIn = (shape: Shape, side: Side, length: number): number =>
  textBox({ shape, box: { ...shape.box, [side]: length }, rotation: 0 })[side];

const WITHOUT = new Set(['group', 'image', 'line']);
/** Longer than any text, to see whether the room grows with the shape: that of a title does not. */
const [LONG, LONGER] = [10_000, 20_000];

/** Whether a shape can be as large as its text. */
export const canFitText = (shape: Shape): boolean =>
  !shape.container &&
  !WITHOUT.has(shape.shape) &&
  !shape.textLook.sideways &&
  !isVertical(shape.textLook) &&
  shape.textLook.beside.x === 0 &&
  shape.textLook.beside.y === 0 &&
  (formOf(shape.shape).inside === undefined ||
    (['width', 'height'] as const).every(
      (side) => roomIn(shape, side, LONGER) - roomIn(shape, side, LONG) > 100,
    ));

/** Forms whose corners are cut away: a text as large as their box would stand over the edge. */
const CUT: Readonly<Record<string, Readonly<Record<Side, number>>>> = {
  ellipse: { width: Math.SQRT2, height: Math.SQRT2 },
  doubleEllipse: { width: 1.6, height: 1.6 },
  rhombus: { width: 2, height: 2 },
  hexagon: { width: 1.5, height: 1 },
  parallelogram: { width: 1.5, height: 1 },
  trapezoid: { width: 1.5, height: 1 },
  step: { width: 1.5, height: 1 },
};
/** How long the side has to be for the text to have `room` there. `isTight` lets it stand over corners that are cut away. */
export function sideFor(shape: Shape, side: Side, room: number, isTight = false): number {
  if (formOf(shape.shape).inside === undefined)
    return Math.ceil(room * (isTight ? 1 : (CUT[shape.shape]?.[side] ?? 1)));
  let [low, high] = [0, LONG];
  // oxlint-disable-next-line no-restricted-syntax -- halves the room until it is small enough
  while (high - low > 0.01) {
    const half = (low + high) / 2;
    if (roomIn(shape, side, half) < room) low = half;
    else high = half;
  }
  return Math.ceil(high - 0.02);
}

/** The room that the text has now, between the edges of the shape and without the padding. */
export const widthInside = (shape: Shape): number => {
  const { inset, size } = shape.textLook;
  return Math.max(size, roomIn(shape, 'width', shape.box.width) - inset.left - inset.right);
};
