/** A line of a text: how high it is, what its tabs do, and its words from one edge to the other. */
import type { Box, Point } from '../canvas/geometry';
import type { Run, TextLook } from '../model';
import { RULE, type Letters } from '../runs';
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
  /** How far below its line it stands, in the middle of a cell of several rows. */
  readonly drop?: number | undefined;
  /** It stands upright in a line that goes down. */
  readonly isUpright?: boolean | undefined;
};
type Grid = {
  /** Without one, only what is behind the cells is drawn. */
  readonly color: string | undefined;
  readonly at: readonly number[];
  /** The cells: what is behind each, and whether it is one with that before it. */
  readonly cells: readonly Letters[];
  /** Whether its row begins with it, and whether nothing goes on below it. */
  readonly isFirst: boolean;
  readonly isLast: boolean;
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
  /** The lines around its cells: where they stand, from where it begins. */
  readonly grid?: Grid | undefined;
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

/** A space that is no part of a table. */
const isLoose = (piece: Piece | undefined): boolean =>
  piece?.text.trim() === '' && !isInCell(piece.run) && piece.run.merged !== true;
export const isInCell = ({ cell, cellBack }: Run): boolean =>
  cell !== undefined || cellBack !== undefined;

type Around = {
  /** Room above and below the line. */
  readonly above?: number;
  readonly below?: number | undefined;
  /** How wide it is, for one that goes from edge to edge. */
  readonly reach?: number | undefined;
};
export function lineOf(
  all: readonly Piece[],
  look: TextLook,
  { above = 0, below: after = 0, reach }: Around = {},
): TextLine {
  const pieces = [...all];
  // A space at the end of a line takes no room
  // oxlint-disable-next-line no-restricted-syntax -- takes from the end until there is no space
  while (isLoose(pieces.at(-1))) pieces.pop();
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
    height: above + base + below + after,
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

export const isTab = ({ text }: Piece): boolean => text === '\t';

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
/** Where a text stands on a line: around its place, or beside that, with its padding between the two. */
export function boxOnLine(
  lines: readonly TextLine[],
  { align, valign, inset }: TextLook,
  at: Point,
): Box {
  const width = Math.max(0, ...lines.map((line) => line.width));
  const height = heightOf(lines);
  return {
    x: {
      left: at.x + inset.left,
      center: at.x - width / 2 + (inset.left - inset.right) / 2,
      right: at.x - width - inset.right,
    }[align],
    y: {
      top: at.y + inset.top,
      middle: at.y - height / 2 + (inset.top - inset.bottom) / 2,
      bottom: at.y - height - inset.bottom,
    }[valign],
    width,
    height,
  };
}
