/** Room in a diamond for its text: the corners are cut away, so a text as wide as the box stands over the edge. */
import { middle } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { broken, measureOn, type Measure } from '../draw/text';
import { heightOf } from '../draw/textLines';
import type { Page, Shape } from '../model';
import { canFitText } from '../shapes/fitting';
import { patched } from './edits';

/** What the edge keeps from the text, on both sides together. */
const AIR = { width: 8, height: 10 } as const;
/** A text that would make it wider than this is broken into lines instead. */
const WIDEST = 240;
const WIDE = 200;
/** Its size goes by this, so that the middle stays on the grid and its corners come onto it. */
const STEP = 20;
const stepped = (length: number): number => Math.ceil(length / STEP) * STEP;

const isMeant = (shape: Shape): boolean =>
  shape.shape === 'rhombus' &&
  shape.text.length > 0 &&
  canFitText(shape) &&
  shape.sizing === undefined &&
  shape.textLook.align === 'center' &&
  shape.textLook.valign === 'middle';

/** The diamond with room for its text, and never smaller than `least`. Its middle stays where it is. */
export function roomed(page: Page, shape: Shape, measure: Measure, least: Size): Shape {
  if (!isMeant(shape)) return shape;
  const { box, text, textLook } = shape;
  const sizeAt = (room: number | undefined): Size => {
    const lines = broken(text, textLook, measureOn(page, measure), room);
    return { width: Math.max(...lines.map(({ width }) => width)), height: heightOf(lines) };
  };
  const { inset, size, wraps } = textLook;
  const now = sizeAt(wraps ? Math.max(size, box.width - inset.left - inset.right) : undefined);
  const across = (now.width + AIR.width) / box.width;
  const isInside = across + (now.height + AIR.height) / box.height <= 1;
  if (isInside && box.width <= least.width && box.height <= least.height) return shape;
  const highFor = (one: Size, width: number): number =>
    Math.max(
      least.height,
      stepped((one.height + AIR.height) / (1 - (one.width + AIR.width) / width)),
    );
  const placed = (width: number, height: number): Shape['box'] => {
    const { x, y } = middle(box);
    return { x: x - width / 2, y: y - height / 2, width, height };
  };
  const whole = sizeAt(undefined);
  const wide = stepped(2 * (whole.width + AIR.width));
  if (!wraps || wide <= Math.max(WIDEST, least.width)) {
    const width = Math.max(least.width, wide);
    return { ...shape, box: placed(width, highFor(whole, width)) };
  }
  const width = Math.max(least.width, WIDE);
  const side = width / 4;
  return {
    ...shape,
    box: placed(width, highFor(sizeAt(width / 2), width)),
    textLook: { ...textLook, inset: { ...inset, left: side, right: side } },
  };
}

/** Diamonds that their text stands out of grow around their middle. All others stay as they are. */
export const withRoom = (page: Page, ids: readonly string[], measure: Measure): Page =>
  patched(page, ids, (thing) =>
    thing.kind === 'shape' ? roomed(page, thing, measure, thing.box) : thing,
  );
