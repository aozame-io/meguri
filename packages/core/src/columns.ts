/** Columns, rows and squares that a frame is laid out by: only seen while it is edited, and what lies in it lines up with them. */
import type { ModeId } from './brands';
import type { Box, Point } from './canvas/geometry';
import type { Exported } from './exported';
import type { Handed } from './handover';
import type { Motion } from './motion';
import type { Ordering } from './ordering';
import type { Repeat } from './repeat';
import type { Slot } from './slide';
import type { Anchors, Sizing, Stack } from './stack';
import type { Tilt } from './tilt';
import type { Deed } from './trigger';

export type Columns = {
  readonly count: number;
  /** From one to the next. */
  readonly gap: number;
  /** From the left and the right side of the frame; of rows, from the upper and the lower one. */
  readonly margin: number;
};
export type Scrolls = 'down' | 'across' | 'both';
/** What a shape does with what lies in it, with its place in another, and with lines. */
export type Arranged = Handed & {
  readonly stack?: Stack | undefined;
  /** How it finds places by itself for what lies in it. A stack has a way of its own. */
  readonly ordering?: Ordering | undefined;
  /** Whether it is the middle of a mind map: all that comes from it by lines stays in order on both sides of it. */
  readonly mind?: boolean | undefined;
  readonly sizing?: Sizing | undefined;
  /** In a stack with columns: over how many of them it goes. */
  readonly span?: number | undefined;
  /** Whether it stays where it was put in a stack, which goes on as if it were not there. */
  readonly floats?: boolean | undefined;
  /** Drawn again and again with all that lies in it, though only the first one is there. */
  readonly repeats?: Repeat | undefined;
  /** How it is turned in space. */
  readonly tilt?: Tilt | undefined;
  readonly anchors?: Anchors | undefined;
  /** The mode that the styles have for it and for what lies in it. */
  readonly mode?: ModeId | undefined;
  readonly columns?: Columns | undefined;
  readonly rows?: Columns | undefined;
  /** The side of the squares in it, which what is moved in it keeps to. */
  readonly squares?: number | undefined;
  /** Whether what lies in it is cut off where it reaches beyond it. */
  readonly clips?: boolean | undefined;
  /** Whether its form cuts what stands in front of it in the same thing, and is not seen itself. */
  readonly masks?: boolean | undefined;
  /** Which way what is cut off comes into sight while the screens are tried. It counts only with `clips`. */
  readonly scrolls?: Scrolls | undefined;
  /** Whether it stays where it is while the frame around it scrolls. */
  readonly stays?: boolean | undefined;
  /** Whether it only holds screens together, and is none itself: they are as free in it as on the sheet. */
  readonly section?: boolean | undefined;
  /** Whether it is a screen that a reader can begin with when the screens are tried. */
  readonly starts?: boolean | undefined;
  /** What it does by itself while the screens are tried. */
  readonly deeds?: readonly Deed[] | undefined;
  /** The pictures that it is exported as. */
  readonly exports?: readonly Exported[] | undefined;
  /** Where lines can be fixed to it, as parts of its width and height; left out, the places that every shape has. */
  readonly ports?: readonly Point[] | undefined;
  /** On a slide: what its text is there. */
  readonly slot?: Slot | undefined;
  /** How it moves by itself while the screens are tried and slides are shown. */
  readonly motion?: Motion | undefined;
};

export const soundSpan = (count: number): number => within(Math.round(count), 1, MOST_COLUMNS);
/** More would be no wider than the lines between them. */
export const MOST_COLUMNS = 48;
export const MOST_GAP = 1000;
const NONE: Columns = { count: 0, gap: 0, margin: 0 };
const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
export const soundColumns = ({ count, gap, margin }: Columns): Columns => ({
  count: within(Math.round(count), 1, MOST_COLUMNS),
  gap: within(gap, 0, MOST_GAP),
  margin: within(margin, 0, MOST_GAP),
});
export const soundSquares = (size: number): number => within(size, 1, MOST_GAP);
/** What a frame of that length begins with: as many as fit a phone, a tablet or a desk. */
export const columnsFor = (length: number): Columns => ({
  count: length >= 900 ? 12 : length >= 600 ? 8 : 4,
  gap: 16,
  margin: 16,
});

/** The columns of a frame that stands there. None when there is no room for them. */
export function columnBoxes(
  { x, y, width, height }: Box,
  { count, gap, margin }: Columns = NONE,
): Box[] {
  const size = (width - 2 * margin - (count - 1) * gap) / count;
  if (size <= 0) return [];
  return Array.from({ length: count }, (_, i) => ({
    x: x + margin + i * (size + gap),
    y,
    width: size,
    height,
  }));
}
const flipped = ({ x, y, width, height }: Box): Box => ({
  x: y,
  y: x,
  width: height,
  height: width,
});
/** Rows are columns with both axes changed for each other. */
export const rowBoxes = (frame: Box, rows: Columns | undefined): Box[] =>
  columnBoxes(flipped(frame), rows).map(flipped);
