/**
 * A text broken into lines, with a place for each piece. Done here and not by the browser, so that the picture in a
 * saved SVG file is the same everywhere: a file with HTML in it is shown by few programs besides browsers.
 */
import { hasLists, lineLooks, signsOf, STEP } from '../lists';
import type { Page, RichText, Run, TextLook } from '../model';
import { RULE } from '../runs';
import { splitAtFormulas, type Formula, type Formulas } from './formulas';

export type Font = { size: number; family: string; bold: boolean; italic: boolean };
export type Measure = {
  (text: string, font: Font): number;
  /** Draws the formulas in the texts. Left out, they stay as they are written. */
  readonly formulas?: Formulas | undefined;
};
/** The same measure that also knows formulas, or none. */
export function withFormulas(measure: Measure, formulas: Formulas | undefined): Measure {
  if (measure.formulas === formulas) return measure;
  const bare = (text: string, font: Font): number => measure(text, font);
  return Object.assign(bare, { formulas });
}
/** How the texts of a page are measured: a page says whether there are formulas in it. */
export const measureOn = (page: Page, measure: Measure): Measure =>
  page.math === true ? measure : withFormulas(measure, undefined);

type Piece = {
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
  /** The dot or the number before it. */
  readonly sign?: { readonly text: string; readonly run: Run } | undefined;
};
const WIDE =
  /[\u{1100}-\u{115F}\u{2E80}-\u{A4CF}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FE30}-\u{FE6F}\u{FF00}-\u{FF60}\u{FFE0}-\u{FFE6}\u{1F300}-\u{1FAFF}\u{20000}-\u{3FFFD}]/u;

/** About how wide a text is, where there is no canvas to ask: on a server. */
export const guessed: Measure = (text, { size, bold }) => {
  let ems = 0;
  // oxlint-disable-next-line no-restricted-syntax -- measures every letter of every text
  for (const char of text)
    ems += WIDE.test(char)
      ? 1
      : /[iljtfrI.,:;'|!()[\] ]/u.test(char)
        ? 0.3
        : /[A-ZmwMW@%]/u.test(char)
          ? 0.72
          : 0.54;
  return ems * size * (bold ? 1.06 : 1);
};

/** The fonts asked for, and what every device has after them. */
export const familyOf = (family: string): string => `${family}, Arial, sans-serif`;

/** Asks a canvas of the page, and remembers the answers. */
export function measuring(page: Document): Measure {
  const context = page.createElement('canvas').getContext('2d');
  if (context === null) return guessed;
  const known = new Map<string, number>();
  return (text, font) => {
    const css = `${font.italic ? 'italic ' : ''}${font.bold ? 'bold ' : ''}${String(font.size)}px ${familyOf(font.family)}`;
    const key = `${css}\n${text}`;
    const before = known.get(key);
    if (before !== undefined) return before;
    context.font = css;
    const { width } = context.measureText(text);
    if (known.size > 20_000) known.clear();
    known.set(key, width);
    return width;
  };
}

/** What the browser says, or a guess where there is none. */
export const lettersHere = (): Measure =>
  typeof document === 'undefined' ? guessed : measuring(document);

/** How large the letters of a run are in the end: those below or above the others are smaller. */
export const sizeOf = ({ size, level }: Run, look: TextLook): number =>
  (size ?? look.size) * (level === undefined ? 1 : 0.75);
/** How far they stand below the line of the others. */
export const dropOf = ({ size, level }: Run, look: TextLook): number =>
  level === undefined ? 0 : (size ?? look.size) * (level === 'sub' ? 0.2 : -0.35);
const fontOf = (run: Run, look: TextLook): Font => ({
  size: sizeOf(run, look),
  family: run.family ?? look.family,
  bold: run.bold ?? look.bold,
  italic: run.italic ?? look.italic,
});

/**
 * Where a line may end: after a space, and between Japanese or Chinese characters, but not before a closing sign or a small
 * kana, nor after an opening bracket.
 */
const CLOSING = String.raw`、。，．・：；？！ー」』）】〕〉》ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々…‥,.:;?!)\]}`;
const OPENING = '「『（【〔〈《([{';
const PARTS = new RegExp(
  `\\n|\\t|[^\\S\\n\\t]+|[${OPENING}]*${WIDE.source}[${CLOSING}]*|(?:(?!${WIDE.source})\\S)+`,
  'gu',
);

const LETTERS = new Intl.Segmenter();
const lettersIn = (text: string): number => [...LETTERS.segment(text)].length;

/** The room above and below a formula, in font sizes. */
const AIR = 0.1;
function lineOf(all: readonly Piece[], look: TextLook): TextLine {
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
  const width = isRule ? 0 : pieces.reduce((sum, piece) => sum + piece.width, 0);
  return { pieces: merged(pieces), width, height: base + below, base, isRule, indent: 0 };
}

/**
 * A line may be that much longer than there is room. Browsers do not agree on how wide a word is, and a shape that was as
 * large as its text in one would have a second line in another.
 */
const GIVE = 1.02;
/** Between two columns of a text, in font sizes. */
const COLUMN_GAP = 1;
const isTab = ({ text }: Piece): boolean => text === '\t';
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
function inColumns(lines: readonly TextLine[], look: TextLook): TextLine[] {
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

/** Breaks the text at its line breaks, and at `width` when that is given. */
export function broken(
  text: RichText,
  look: TextLook,
  measure: Measure,
  width?: number,
): TextLine[] {
  const { formulas } = measure;
  /** The room between the letters comes after each of them, as in a browser. */
  const spacedWidth = (part: string, font: Font): number =>
    look.letterSpacing === 0
      ? measure(part, font)
      : Math.max(0, measure(part, font) + lettersIn(part) * look.letterSpacing);
  const lines: TextLine[] = [];
  let pieces: Piece[] = [];
  let long = 0;
  /** After a formula on a line of its own, what comes next begins another. */
  let isFull = false;
  const signs = hasLists(text) ? signsOf(lineLooks(text)) : [];
  const inList = { line: 0, isBegun: false };
  const indentNow = (): number => (signs[inList.line]?.steps ?? 0) * STEP * look.size;
  /** The sign stands at the first line of what was written as one. */
  const listed = (line: TextLine): TextLine => {
    if (signs.length === 0) return line;
    const [indent, sign] = [indentNow(), signs[inList.line]?.sign];
    const run = pieces[0]?.run ?? { text: '' };
    return {
      ...line,
      indent,
      width: line.width + indent,
      sign: sign === undefined || inList.isBegun ? undefined : { text: sign, run },
    };
  };
  const finish = (isEnd = true): void => {
    lines.push(listed(lineOf(pieces, look)));
    inList.isBegun = !isEnd;
    if (isEnd) inList.line += 1;
    pieces = [];
    long = 0;
    isFull = false;
  };
  const add = (piece: Piece): void => {
    const isSpace = piece.text.trim() === '';
    const isOver =
      width !== undefined &&
      !isSpace &&
      long + piece.width > Math.max(look.size, width - indentNow()) * GIVE;
    if (isFull || (isOver && pieces.length > 0)) finish(false);
    // Nor does one where a line was broken
    if (isSpace && pieces.length === 0 && lines.length > 0 && width !== undefined) return;
    pieces.push(piece);
    long += piece.width;
  };
  const addWords = (words: string, run: Run, font: Font): void => {
    // oxlint-disable-next-line no-restricted-syntax -- breaks every text of the page into its words
    for (const [part] of words.matchAll(PARTS))
      if (part === '\n') finish();
      else add({ run, text: part, width: spacedWidth(part, font), size: font.size });
  };
  // oxlint-disable-next-line no-restricted-syntax -- breaks every text of the page into its words
  for (const run of text) {
    const font = fontOf(run, look);
    const { size } = font;
    // oxlint-disable-next-line no-restricted-syntax -- breaks every text of the page into its words
    for (const part of formulas === undefined ? [run.text] : splitAtFormulas(run.text)) {
      const formula =
        typeof part === 'string' ? undefined : formulas?.(part.source.trim(), part.kind);
      if (typeof part === 'string' || formula === undefined) {
        addWords(typeof part === 'string' ? part : part.written, run, font);
        continue;
      }
      const isBlock = part.kind === 'block';
      if (isBlock && pieces.length > 0) finish(false);
      add({ run, text: part.written, width: (formula.width * size) / 1000, size, formula });
      isFull = isBlock;
    }
  }
  if (text.length > 0) finish();
  return lines.some(({ pieces: all }) => all.some(isTab)) ? inColumns(lines, look) : lines;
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
