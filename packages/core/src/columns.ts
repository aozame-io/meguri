/** Columns that a frame is laid out by: only seen while it is edited, and what lies in it lines up with them. */
import type { Box, Point } from './canvas/geometry';
import type { Exported } from './exported';
import type { Slot } from './slide';
import type { Anchors, Sizing, Stack } from './stack';

export type Columns = {
  readonly count: number;
  /** From one to the next. */
  readonly gap: number;
  /** From the left and the right side of the frame. */
  readonly margin: number;
};
export type Scrolls = 'down' | 'across' | 'both';
/** What a shape does with what lies in it, with its place in another, and with lines. */
export type Arranged = {
  readonly stack?: Stack | undefined;
  readonly sizing?: Sizing | undefined;
  readonly anchors?: Anchors | undefined;
  readonly columns?: Columns | undefined;
  /** Whether what lies in it is cut off where it reaches beyond it. */
  readonly clips?: boolean | undefined;
  /** Which way what is cut off comes into sight while the screens are tried. It counts only with `clips`. */
  readonly scrolls?: Scrolls | undefined;
  /** Whether it stays where it is while the frame around it scrolls. */
  readonly stays?: boolean | undefined;
  /** The pictures that it is exported as. */
  readonly exports?: readonly Exported[] | undefined;
  /** Where lines can be fixed to it, as parts of its width and height; left out, the places that every shape has. */
  readonly ports?: readonly Point[] | undefined;
  /** On a slide: what its text is there. */
  readonly slot?: Slot | undefined;
};

/** More would be no wider than the lines between them. */
export const MOST_COLUMNS = 48;
export const MOST_GAP = 1000;
const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
export const soundColumns = ({ count, gap, margin }: Columns): Columns => ({
  count: within(Math.round(count), 1, MOST_COLUMNS),
  gap: within(gap, 0, MOST_GAP),
  margin: within(margin, 0, MOST_GAP),
});
/** What a frame of that width begins with: as many as fit a phone, a tablet or a desk. */
export const columnsFor = (width: number): Columns => ({
  count: width >= 900 ? 12 : width >= 600 ? 8 : 4,
  gap: 16,
  margin: 16,
});

/** The columns of a frame that stands there. None when there is no room for them. */
export function columnBoxes(frame: Box, { count, gap, margin }: Columns): Box[] {
  const width = (frame.width - 2 * margin - (count - 1) * gap) / count;
  if (width <= 0) return [];
  return Array.from({ length: count }, (_, i) => ({
    ...frame,
    x: frame.x + margin + i * (width + gap),
    width,
  }));
}
