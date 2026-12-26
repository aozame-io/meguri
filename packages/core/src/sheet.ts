/** The sheets of paper that a page is meant for, and what lies behind everything on it. */
import type { Box } from './canvas/geometry';
import type { Size } from './canvas/view';

/** A picture behind the drawing, or all that is on another page. */
export type Backdrop =
  | { readonly image: string; readonly box: Box }
  /** The id of that page. */
  | { readonly page: string };

const MOST = 20_000;
const inRange = (side: number): number => Math.min(MOST, Math.max(50, side));
export const soundPaper = ({ width, height }: Size): Size => ({
  width: inRange(width),
  height: inRange(height),
});

/** All the sheets that something of that size lies on. The first one begins where the page does. */
export function sheetsUnder(
  paper: Size,
  { x, y, width, height }: Box,
): Box & { readonly columns: number; readonly rows: number } {
  const [left, top] = [Math.floor(x / paper.width), Math.floor(y / paper.height)];
  // What only touches the next sheet is not on it
  const columns = Math.max(1, Math.ceil((x + width) / paper.width - 1e-6) - left);
  const rows = Math.max(1, Math.ceil((y + height) / paper.height - 1e-6) - top);
  return {
    x: left * paper.width,
    y: top * paper.height,
    width: columns * paper.width,
    height: rows * paper.height,
    columns,
    rows,
  };
}
