/** A line of a text: how high it is, what its tabs do, and its words from one edge to the other. */
import type { Run, TextLook } from '../model';
import { RULE } from '../runs';
import type { Formula } from './formulas';

/** Letters that a line may end before and after. */
export const WIDE =
  /[\u{1100}-\u{115F}\u{2E80}-\u{A4CF}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FE30}-\u{FE6F}\u{FF00}-\u{FF60}\u{FFE0}-\u{FFE6}\u{1F300}-\u{1FAFF}\u{20000}-\u{3FFFD}]/u;

export type Piece = {
  readonly run: Run;
  readonly text: string;
  readonly width: number;
  readonly formula?: Formula | undefined;
  readonly size: number;
};
export type TextLine = {
  readonly pieces: readonly Piece[];
  readonly width: number;
  /** From the top of this line to that of the next, and to what the letters stand on. */
  readonly height: number;
  readonly base: number;
  /** It is a rule, as wide as the text may be. */
  readonly isRule: boolean;
  /** How far in it begins, which is a part of its width. */
  readonly indent: number;
  /** Room above it, which is a part of its height: a paragraph begins here. */
  readonly above: number;
  /** Its words are drawn apart, so that it reaches both edges. */
  readonly isSpread: boolean;
  /** The dot or the number before it. */
  readonly sign?: { readonly text: string; readonly run: Run } | undefined;
};
/** The room above and below a formula, in font sizes. */
const AIR = 0.1;
/** Between Japanese or Chinese characters, and after a space, there may be more room. */
const canPart = (one: Piece, next: Piece): boolean =>
  one.text.trim() === '' ||
  (next.text.trim() !== '' && (WIDE.test(one.text) || WIDE.test(next.text)));
/** The words of a line farther apart, until they are as wide as that together. Nothing where they cannot be. */
function spread(pieces: readonly Piece[], reach: number): Piece[] | undefined {
  const spare = reach - pieces.reduce((sum, piece) => sum + piece.width, 0);
  const groups: Piece[][] = [];
  // oxlint-disable-next-line no-restricted-syntax -- runs for every line of every justified text
  for (const piece of pieces) {
    const [group, before] = [groups.at(-1), groups.at(-1)?.at(-1)];
    if (group === undefined || before === undefined || canPart(before, piece)) groups.push([piece]);
    else group.push(piece);
  }
  if (spare <= 0 || groups.length < 2 || pieces.some(isTab)) return undefined;
  const more = spare / (groups.length - 1);
  return groups.flatMap((group, i) => {
    const own = merged(group);
    const last = own.at(-1);
    if (last !== undefined && i < groups.length - 1)
      own[own.length - 1] = { ...last, width: last.width + more };
    return own;
  });
}

type Around = {
  /** Room above the line. */
  readonly above?: number;
  /** How wide it is, for one that goes from edge to edge. */
  readonly reach?: number | undefined;
};
export function lineOf(
  all: readonly Piece[],
  look: TextLook,
  { above = 0, reach }: Around = {},
): TextLine {
  const pieces = [...all];
  // A space at the end of a line takes no room
  // oxlint-disable-next-line no-restricted-syntax -- takes from the end until there is no space
  while (pieces.at(-1)?.text.trim() === '') pieces.pop();
  const size = all.length === 0 ? look.size : Math.max(...all.map((piece) => piece.size));
  const height = size * look.lineHeight;
  // The letters stand on a line that is about a third of their size below the middle
  let base = height / 2 + size * 0.35;
  let below = height - base;
  // oxlint-disable-next-line no-restricted-syntax -- runs for every line of every text
  for (const { formula, size: own } of pieces) {
    if (formula === undefined) continue;
    base = Math.max(base, (formula.up / 1000 + AIR) * own);
    below = Math.max(below, (formula.down / 1000 + AIR) * own);
  }
  const isRule = pieces.length === 1 && pieces[0]?.text === RULE;
  const apart = isRule || reach === undefined ? undefined : spread(pieces, reach);
  const shown = apart ?? merged(pieces);
  return {
    pieces: shown,
    width: isRule ? 0 : shown.reduce((sum, piece) => sum + piece.width, 0),
    height: above + base + below,
    base: above + base,
    isRule,
    indent: 0,
    above,
    isSpread: apart !== undefined,
  };
}

/** How high a capital is, in font sizes. Few fonts are far from it. */
const CAPITAL = 0.72;
/** Without the room above the capitals of the first line, and below what the last one stands on. */
export function trimmed(lines: readonly TextLine[], look: TextLook): TextLine[] {
  const sizeOf = ({ pieces }: TextLine): number =>
    pieces.length === 0 ? look.size : Math.max(...pieces.map(({ size }) => size));
  return lines.map((line, i) => {
    if (line.isRule || line.pieces.some(({ formula }) => formula !== undefined)) return line;
    const above = i === 0 ? Math.max(0, line.base - CAPITAL * sizeOf(line)) : 0;
    const below = i === lines.length - 1 ? line.height - line.base : 0;
    return { ...line, base: line.base - above, height: line.height - above - below };
  });
}

/** Between two columns of a text, in font sizes. */
const COLUMN_GAP = 1;
export const isTab = ({ text }: Piece): boolean => text === '\t';
/** From where each cell of a line goes, and how wide it is: the cells are apart by tabs. */
function cellsOf({ pieces }: TextLine): number[] {
  const wide = [0];
  // oxlint-disable-next-line no-restricted-syntax -- runs for every line of every text
  for (const piece of pieces)
    if (isTab(piece)) wide.push(0);
    else wide.push((wide.pop() ?? 0) + piece.width);
  return wide;
}
/** Lines with tabs below each other are a table: their tabs reach to where the next column begins. */
export function inColumns(lines: readonly TextLine[], look: TextLook): TextLine[] {
  const out: TextLine[] = [];
  let table: TextLine[] = [];
  const settle = (): void => {
    const cells = table.map(cellsOf);
    const count = Math.max(0, ...cells.map((one) => one.length));
    const wide = Array.from({ length: count }, (_, i) =>
      Math.max(0, ...cells.map((one) => one[i] ?? 0)),
    );
    const gap = COLUMN_GAP * look.size;
    const width = wide.reduce((sum, one) => sum + one, 0) + gap * (count - 1);
    // oxlint-disable-next-line no-restricted-syntax -- runs for every line of every text
    for (const [i, line] of table.entries()) {
      let column = -1;
      const pieces = line.pieces.map((piece) => {
        if (!isTab(piece)) return piece;
        column += 1;
        return { ...piece, width: (wide[column] ?? 0) - (cells[i]?.[column] ?? 0) + gap };
      });
      out.push({ ...line, pieces, width: width + line.indent });
    }
    table = [];
  };
  // oxlint-disable-next-line no-restricted-syntax -- runs for every line of every text
  for (const line of lines)
    if (line.pieces.some(isTab)) table.push(line);
    else {
      settle();
      out.push(line);
    }
  settle();
  return out;
}

/** Pieces of one run beside each other as one, so that the letters stand as the font has them. */
function merged(pieces: readonly Piece[]): Piece[] {
  const out: Piece[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- runs for every line of every text
  for (const piece of pieces) {
    const last = out.at(-1);
    const isLetters = piece.formula === undefined && last?.formula === undefined;
    if (last !== undefined && (isTab(piece) || isTab(last))) out.push(piece);
    else if (isLetters && last?.run === piece.run)
      out[out.length - 1] = {
        ...last,
        text: last.text + piece.text,
        width: last.width + piece.width,
      };
    else out.push(piece);
  }
  return out;
}
export const heightOf = (lines: readonly TextLine[]): number =>
  lines.reduce((sum, { height }) => sum + height, 0);
