/** Columns side by side with cards in them, as boards and lines of time have. */
import type { Color } from '../brands';
import type { Box } from '../canvas/geometry';
import type { Shape, TextLook } from '../model';
import type { SketchLook } from '../written/sketch';
import { highFor, type Sheet } from './sheet';
import type { Side } from './side';

/** Around the cards of a column, and between them. */
export const PAD = 10;
export const GAP = 8;
const HEAD = 32;
export const COLUMN = 170;

export const cardHigh = ({ measure }: Sheet, label: string, width: number): number =>
  Math.max(34, highFor(measure, label, width - 16) + 14);
/** How high the title of a column gets. */
export const headHigh = ({ measure }: Sheet, label: string, width: number): number =>
  Math.max(HEAD, highFor(measure, label, width - 16, { bold: true }) + 14);

type Column = {
  readonly head: number;
  readonly look: SketchLook;
  /** Below the title. */
  readonly body?: Color | undefined;
  readonly parent?: Shape | undefined;
  readonly text?: Partial<TextLook>;
};
/** What cards can be put into, with its title above them. */
export const columnOn = (
  { draw }: Sheet,
  key: string,
  box: Box,
  label: string,
  { head, look, body, parent, text }: Column,
): Shape =>
  draw(key, 'swimlane', box, label, {
    look,
    body,
    parent,
    text: { bold: true, wraps: true, ...text },
    change: { params: { startSize: head }, foldable: false },
  });

/** Cards by how far down they stand in what they lie in, and columns by how far to the right. */
export const orderBy =
  (axis: 'x' | 'y') =>
  (shape: Shape, side: Side): number =>
    side.boxOf(shape)[axis];
