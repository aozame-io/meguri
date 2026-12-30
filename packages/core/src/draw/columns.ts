/** Lines of a text with tabs below each other: a table, whose cells begin below each other. */
import { mark, tidy, type Mark } from '../canvas/marks';
import type { RichText, TextLook } from '../model';
import { CELL_BREAK, cellsBegun, joined, sliced, type Letters } from '../runs';
import { isInCell, isTab, type Piece, type TextLine } from './textLines';

/** Between two columns of a text, and above and below cells with lines around them, in font sizes. */
const COLUMN_GAP = 1;
const CELL_AIR = 0.15;

/** The parts of a text between a sign. */
function parted(text: RichText, sign: string): RichText[] {
  let at = 0;
  return text
    .map((run) => run.text)
    .join('')
    .split(sign)
    .map((part) => {
      const from = at;
      at += part.length + sign.length;
      return sliced(text, from, from + part.length);
    });
}
type Begun = { cell: string | undefined; begun: Letters | undefined };
const tabbed = (text: RichText, { cell, begun }: Begun): RichText => [
  { text: '\t', cell, cellBack: begun?.cellBack, merged: begun?.merged },
  ...text,
];
/** Each line of a cell in a line of the text, and which of those go on with the row before them. */
export function rowsApart(text: RichText): { text: RichText; goingOn: ReadonlySet<number> } {
  if (!text.some((run) => run.text.includes(CELL_BREAK))) return { text, goingOn: new Set() };
  const lines = parted(text, '\n').flatMap((line) => {
    const cells = parted(line, '\t').map((cell) => parted(cell, CELL_BREAK));
    const begun = cellsBegun(line);
    const { cell: color } = line.find(({ cell }) => cell !== undefined) ?? {};
    return Array.from({ length: Math.max(...cells.map((cell) => cell.length)) }, (_, i) => ({
      isGoingOn: i > 0,
      runs: cells.flatMap((cell, column): RichText => {
        // A cell stands on one side with all of its lines
        const align = cell[0]?.[0]?.align;
        const own = (cell[i] ?? []).flatMap((run) => [
          align === undefined ? run : { ...run, align },
        ]);
        return column === 0 ? own : tabbed(own, { cell: color, begun: begun[column] });
      }),
    }));
  });
  return {
    text: joined(lines.flatMap(({ runs }, i) => (i === 0 ? runs : [{ text: '\n' }, ...runs]))),
    goingOn: new Set(lines.flatMap(({ isGoingOn }, i) => (isGoingOn ? [i] : []))),
  };
}

const gridColor = (line: TextLine | undefined): string | undefined =>
  line?.pieces.find(({ run }) => run.cell !== undefined)?.run.cell;
const PART = { left: 0, center: 0.5, right: 1 } as const;

/** The cells of a line: the pieces between its tabs. */
function cellsOf({ pieces }: TextLine): Piece[][] {
  const cells: Piece[][] = [[]];
  // oxlint-disable-next-line no-restricted-syntax -- runs for every line of every text
  for (const piece of pieces)
    if (isTab(piece)) cells.push([]);
    else cells.at(-1)?.push(piece);
  return cells;
}
const widthOf = (cell: readonly Piece[]): number =>
  cell.reduce((sum, piece) => sum + piece.width, 0);
const space = (width: number, size: number, tab?: Piece): Piece => ({
  text: tab?.text ?? '',
  run: tab?.run ?? { text: '', underline: false, strike: false },
  width,
  size,
});

/** How wide each column is. A cell over several of them makes the last one wider where it needs more. */
function widthsOf(
  rows: readonly (readonly Piece[][])[],
  spanAt: (row: number, column: number) => readonly number[],
  gap: number,
): number[] {
  const wide: number[] = [];
  const over: [columns: readonly number[], width: number][] = [];
  rows.forEach((cells, row) => {
    cells.forEach((cell, column) => {
      const columns = spanAt(row, column);
      if (columns.length > 1) over.push([columns, widthOf(cell)]);
      wide[column] = Math.max(wide[column] ?? 0, columns.length > 1 ? 0 : widthOf(cell));
    });
  });
  over.forEach(([columns, width]) => {
    const room = columns.reduce((sum, one) => sum + (wide[one] ?? 0), gap * (columns.length - 1));
    const last = columns.at(-1) ?? 0;
    wide[last] = (wide[last] ?? 0) + Math.max(0, width - room);
  });
  return wide;
}

function tableOf(
  table: readonly TextLine[],
  look: TextLook,
  isGoingOn: (at: number) => boolean,
): TextLine[] {
  const all = table.map(cellsOf);
  const count = Math.max(0, ...all.map((cells) => cells.length));
  const gap = COLUMN_GAP * look.size;
  const begun = table.map(({ pieces }) =>
    cellsBegun(pieces.map(({ run, text }) => ({ ...run, text }))),
  );
  const isJoined = (row: number, column: number): boolean => begun[row]?.[column]?.merged === true;
  /** The columns of the cell that begins there. */
  const spanAt = (row: number, column: number): number[] => {
    const after = Array.from({ length: count - column - 1 }, (_, k) => column + 1 + k);
    const end = after.find((one) => !isJoined(row, one));
    return [column, ...after.filter((one) => end === undefined || one < end)];
  };
  const wide = widthsOf(all, spanAt, gap);
  const roomOf = (columns: readonly number[]): number =>
    columns.reduce((sum, one) => sum + (wide[one] ?? 0), gap * (columns.length - 1));
  const isRuled = table.some(({ pieces }) => pieces.some(({ run }) => isInCell(run)));
  const side = isRuled ? gap / 2 : 0;
  const width = wide.reduce((sum, one) => sum + one, 0) + gap * (count - 1) + 2 * side;
  const starts = wide.map((_, i) => wide.slice(0, i).reduce((sum, one) => sum + one + gap, 0));
  /** The line that a row begins with. */
  const first = (at: number): number => (at > 0 && isGoingOn(at) ? first(at - 1) : at);
  return table.map((line, i) => {
    const tabs = line.pieces.filter(isTab);
    // What is left over of the cell before goes into the tab, together with the way to these letters
    let left = side;
    const pieces = (all[i] ?? []).flatMap((cell, column) => {
      const tab = tabs[column - 1];
      if (isJoined(i, column)) return [[space(0, look.size, tab)], cell].flat();
      const own = widthOf(cell);
      const spare = roomOf(spanAt(i, column)) - own;
      const align = cell[0]?.run.align ?? (isRuled ? look.align : 'left');
      const before = left + spare * PART[align];
      left = spare * (1 - PART[align]) + gap;
      const lead = column === 0 && before === 0 ? [] : [space(before, look.size, tab)];
      return [lead, cell].flat();
    });
    const now = { ...line, pieces, width: width + line.indent };
    if (!isRuled) return now;
    const color = gridColor(line);
    const [isFirst, isEnd] = [!isGoingOn(i), !isGoingOn(i + 1)];
    const air = CELL_AIR * look.size;
    const above = isFirst ? air : 0;
    const below = gridColor(table[i + 1]) === undefined;
    return {
      ...now,
      height: line.height + above + (isEnd ? air : 0),
      base: line.base + above,
      grid: {
        color,
        cells: begun[first(i)] ?? [],
        at: [0, ...starts.slice(1), width],
        isFirst,
        isLast: isEnd && below,
      },
    };
  });
}

/** Lines with tabs below each other are a table: their tabs reach to where the next column begins. */
export function inColumns(
  lines: readonly TextLine[],
  look: TextLook,
  goingOn: ReadonlySet<number>,
): TextLine[] {
  const out: TextLine[] = [];
  let table: TextLine[] = [];
  let from = 0;
  const settle = (): void => {
    const first = from;
    out.push(...tableOf(table, look, (i) => goingOn.has(first + i)));
    table = [];
  };
  lines.forEach((line, i) => {
    if (line.pieces.some(isTab)) {
      if (table.length === 0) from = i;
      table.push(line);
    } else {
      settle();
      out.push(line);
    }
  });
  settle();
  return out;
}

/** The lines around the cells of a line. */
export function gridMarks({ grid, height }: TextLine, left: number, top: number): Mark[] {
  if (grid === undefined) return [];
  const at = grid.at.map((x) => String(tidy(left + x)));
  const backs = grid.cells.flatMap(({ cellBack }, i) => {
    const [from = 0, to] = [grid.at[i], grid.at[i + 1]];
    if (cellBack === undefined || to === undefined) return [];
    const box = {
      x: tidy(left + from),
      y: tidy(top),
      width: tidy(to - from),
      height: tidy(height),
    };
    return [mark('rect', { ...box, fill: cellBack })];
  });
  if (grid.color === undefined) return backs;
  const [first = '', last = ''] = [at[0], at.at(-1)];
  const [y, end] = [String(tidy(top)), String(tidy(top + height))];
  const d = [
    ...at.flatMap((x, i) => (grid.cells[i]?.merged === true ? [] : [`M${x} ${y}V${end}`])),
    ...(grid.isFirst ? [`M${first} ${y}H${last}`] : []),
    ...(grid.isLast ? [`M${first} ${end}H${last}`] : []),
  ].join('');
  return [...backs, mark('path', { d, fill: 'none', stroke: grid.color, 'stroke-width': 1 })];
}
