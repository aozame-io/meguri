/** Shapes that are as large as their text. */
import { middle, turned, type Box } from '../canvas/geometry';
import { broken, measureOn, type Measure } from '../draw/text';
import { heightOf } from '../draw/textLines';
import { shortened } from '../draw/textRoom';
import type { Page, Shape, TextLook } from '../model';
import { canFitText, sideFor, widthInside, type Side } from '../shapes/fitting';
import { familyOf, type Family } from '../shapes/place';
import { saidOf } from '../shapes/saying';
import { roomed } from './diamonds';
import { patched } from './edits';

type Fit = {
  /** Whether the lines of a text that wraps stay as they are. If not, it is as wide as its longest paragraph. */
  readonly keepsLines?: boolean;
  /** Room around the text, besides the padding. */
  readonly air?: number;
  /** Whether it may stand over the edge where the corners are cut away. */
  readonly isTight?: boolean;
};
/** How long a side is by the text; nothing when the shape does not go by it. */
export function textLength(
  family: Family,
  page: Page,
  shape: Shape,
  side: Side,
  measure: Measure,
  { keepsLines = false, air = 0, isTight = false }: Fit = {},
): number | undefined {
  const { textLook } = shape;
  const text = saidOf(family, page, shape)?.text ?? shape.text;
  if (text.length === 0 || !canFitText(shape)) return undefined;
  const { inset, wraps } = textLook;
  const isWrapped = wraps && (side === 'height' || keepsLines);
  const all = broken(
    text,
    textLook,
    measureOn(page, measure),
    isWrapped ? widthInside(shape) : undefined,
  );
  const lines = shortened(all, textLook);
  const room =
    side === 'width'
      ? Math.ceil(Math.max(...lines.map(({ width }) => width))) + inset.left + inset.right
      : Math.ceil(heightOf(lines)) + inset.top + inset.bottom;
  return sideFor(shape, side, room + air, isTight);
}

/** Which part of what a shape grows by is before it: a text that stands in the middle stays there. */
const BEFORE = { left: 0, center: 0.5, right: 1, top: 0, middle: 0.5, bottom: 1 } as const;
/** The box with another size. Where its text begins, or the middle or the end of that, stays in its place. */
export function boxByText(
  box: Box,
  rotation: number,
  { align, valign }: TextLook,
  { width, height }: Pick<Box, 'width' | 'height'>,
): Box {
  const by = {
    x: (box.width - width) * (BEFORE[align] - 0.5),
    y: (box.height - height) * (BEFORE[valign] - 0.5),
  };
  const [center, shift] = [middle(box), turned(by, { x: 0, y: 0 }, rotation)];
  return {
    x: center.x + shift.x - width / 2,
    y: center.y + shift.y - height / 2,
    width,
    height,
  };
}

/** What an edge that is drawn keeps from the text on both sides together. */
const AIR = { width: 16, height: 10 } as const;
const SMALLEST = { width: 40, height: 40 } as const;
/** Makes shapes as large as their texts once. A side that goes by something already is left to that. */
export function fittedToText(page: Page, ids: readonly string[], measure: Measure): Page {
  const family = familyOf(page.things);
  return patched(page, ids, (thing) => {
    if (thing.kind !== 'shape') return thing;
    const inside = roomed(page, thing, measure, SMALLEST);
    if (inside !== thing) return inside;
    let { box } = thing;
    const lengthOf = (side: Side, now: Box, fit: Fit): number | undefined =>
      textLength(family, page, { ...thing, box: now }, side, measure, { keepsLines: true, ...fit });
    (['width', 'height'] as const).forEach((side) => {
      if (thing.sizing?.[side] !== undefined) return;
      let length = lengthOf(side, box, { air: thing.shape === 'text' ? 0 : AIR[side] });
      // With more room than now, words would go up into the line before
      if (side === 'width' && thing.textLook.wraps && length !== undefined && length > box.width)
        length = Math.max(box.width, lengthOf(side, box, { isTight: true }) ?? 0);
      if (length !== undefined && length !== box[side])
        box = boxByText(box, thing.rotation, thing.textLook, { ...box, [side]: length });
    });
    return box === thing.box ? thing : { ...thing, box };
  });
}
