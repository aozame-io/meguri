/** A table of a talk, over all of the width that it has. */
import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { tableOf } from '../editor/templates';
import { inColor } from '../editor/theming';
import { plain, type RichText, type Shape, type Thing } from '../model';
import { CELL, ROW, TABLE } from '../shapes/tables';
import { heightIn, type Work } from './letters';
import type { Drawn } from './outline';

const CELL_SIZES = [24, 22, 20, 18, 16, 14];
const RULE = '#c9ced6';
const sum = (numbers: readonly number[]): number => numbers.reduce((a, b) => a + b, 0);
/** A table as wide as the box. Its columns are as wide as what is in them asks for, and its rows as high. */
export function tableIn(
  rows: Extract<Drawn, { kind: 'table' }>['rows'],
  box: Box,
  layer: ThingId,
  { theme, measure }: Work,
): Thing[] {
  const columns = Math.max(1, ...rows.map((row) => row.length));
  const things = tableOf('', {
    rows: rows.length,
    columns,
    cell: { width: 60, height: 40 },
    head: 0,
  });
  const first = things.find((thing) => thing.kind === 'shape' && thing.shape === CELL);
  if (first?.kind !== 'shape') return [];
  const inset = { top: 8, right: 14, bottom: 8, left: 14 };
  const cellOf = (text: RichText, isHead: boolean): Shape => ({
    ...first,
    text,
    textLook: { ...first.textLook, align: 'left', wraps: true, inset, bold: isHead },
  });
  const wide = (column: number): number =>
    Math.max(
      ...rows.map((row) => measure(plain(row[column] ?? []), { ...first.textLook, size: 20 }) + 28),
    );
  // A long sentence breaks, so it does not take the room of all the others
  const asked = Array.from({ length: columns }, (_, i) =>
    Math.min(box.width / 2, Math.max(90, wide(i))),
  );
  const all = sum(asked);
  const widths = asked.map((one) => (one * box.width) / all);
  const heightsAt = (size: number): number[] =>
    rows.map((row, i) =>
      Math.max(
        size * 2.8,
        ...widths.map((width, j) => heightIn(cellOf(row[j] ?? [], i === 0), width, size, measure)),
      ),
    );
  const size =
    CELL_SIZES.find((one) => sum(heightsAt(one)) <= box.height) ?? CELL_SIZES.at(-1) ?? 14;
  const heights = heightsAt(size);
  let [row, column] = [-1, 0];
  const sized = (thing: Thing): Thing => {
    if (thing.kind !== 'shape') return thing;
    const lined = { ...thing, look: { ...thing.look, stroke: RULE } } as const;
    if (thing.shape === TABLE)
      return { ...lined, parent: layer, box: { ...box, height: sum(heights) } };
    if (thing.shape === ROW) {
      [row, column] = [row + 1, 0];
      const place = {
        x: 0,
        y: sum(heights.slice(0, row)),
        width: box.width,
        height: heights[row] ?? 0,
      };
      return { ...lined, box: place };
    }
    const at = column;
    column += 1;
    const cell = cellOf(rows[row]?.[at] ?? [], row === 0);
    const made: Shape = {
      ...lined,
      text: cell.text,
      textLook: { ...cell.textLook, size },
      box: { x: sum(widths.slice(0, at)), y: 0, width: widths[at] ?? 0, height: heights[row] ?? 0 },
    };
    return row === 0
      ? inColor(inColor(made, 'fill', 'accent1', theme), 'color', 'paper', theme)
      : inColor(made, 'color', 'ink', theme);
  };
  return things.map(sized);
}
