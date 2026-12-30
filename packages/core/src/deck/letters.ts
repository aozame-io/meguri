/** The texts of a talk, with letters as large as there is room for them. */
import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import type { Measure } from '../draw/text';
import { heightOf } from '../draw/textLines';
import { linesInRoom, roomIn } from '../draw/textRoom';
import { newShape } from '../file/fresh';
import type { Page, RichText, Shape } from '../model';
import type { Slide } from '../slide';
import type { SlideTheme } from '../theme';

/** What an address in the text leads to: a page of a drawing, or a picture as a `data:` address. */
export type Found = { readonly page: Page } | { readonly image: string };
/** What the parts of all slides are made with. */
export type Work = {
  readonly slide: Slide;
  readonly theme: SlideTheme;
  readonly measure: Measure;
  readonly found: ReadonlyMap<string, Found>;
};
/** Large letters where there is room for them, and smaller ones step by step. */
export const SIZES = [28, 26, 24, 22, 20, 18, 16, 14];
/** For a few points over all of the width, which would be lost on the slide in the usual ones. */
const LARGER = [36, 32];
const ROOM = 6;

export type Block = Shape & { readonly slot?: Shape['slot'] };

export const heightIn = (shape: Shape, width: number, size: number, measure: Measure): number => {
  const look = { ...shape.textLook, size };
  const room = { ...roomIn(look, { width, height: 0 }), height: Infinity };
  const { lines } = linesInRoom({ text: shape.text, look }, room, measure);
  return heightOf(lines) + look.inset.top + look.inset.bottom;
};
/** The largest letters with which the text has room. */
export const sizeFor = (
  shape: Shape,
  { width, height }: Box,
  measure: Measure,
  sizes = SIZES,
): number =>
  sizes.find((size) => heightIn(shape, width, size, measure) <= height) ?? sizes.at(-1) ?? 14;

export const textShape = (layer: ThingId, text: RichText, slot: Shape['slot']): Block => {
  const shape = newShape('text', layer, { x: 0, y: 0, width: 0, height: 0 });
  const inset = { top: ROOM, right: ROOM, bottom: ROOM, left: ROOM };
  const textLook = { ...shape.textLook, align: 'left', valign: 'top', wraps: true, inset } as const;
  return { ...shape, text, textLook, ...(slot && { slot }) };
};
export function written(shape: Block, box: Box, { measure }: Work): Shape {
  const isWide = box.width > box.height * 1.5;
  const large = LARGER.find((size) => heightIn(shape, box.width, size, measure) <= box.height / 2);
  const size = (isWide ? large : undefined) ?? sizeFor(shape, box, measure);
  return { ...shape, box, textLook: { ...shape.textLook, size } };
}
