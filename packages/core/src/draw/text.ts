/**
 * A text broken into lines, with a place for each piece. Done here and not by the browser, so that the picture in a
 * saved SVG file is the same everywhere: a file with HTML in it is shown by few programs besides browsers.
 */
import { hasLists, lineLooks, signsOf, STEP } from '../lists';
import type { Page, RichText, Run, TextLook } from '../model';
import { cased, endsInWord, fontStyle } from '../textFlow';
import { inColumns, rowsApart } from './columns';
import { splitAtFormulas, type Formulas } from './formulas';
import { isInCell, isTab, lineOf, trimmed, WIDE, type Piece, type TextLine } from './textLines';
import { fontsAge } from './webFonts';

export type Font = {
  size: number;
  family: string;
  bold: boolean;
  italic: boolean;
  weight?: number | undefined;
  /** The forms of its letters and the axes of the font, as CSS. */
  style?: string | undefined;
};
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
export const familyOf = (family: string): string => `${quoted(family)}, Arial, sans-serif`;
/** A name with a word that begins with a number, such as “M PLUS 1p”, is one for CSS only in quotes. */
const quoted = (family: string): string =>
  family
    .split(',')
    .map((name) => (/(?:^|\s)\d/u.test(name) && !/["']/u.test(name) ? `"${name.trim()}"` : name))
    .join(',');

/** Asks a canvas of the page, and remembers the answers. */
export function measuring(page: Document): Measure {
  const context = page.createElement('canvas').getContext('2d');
  if (context === null) return guessed;
  const known = new Map<string, number>();
  let age = fontsAge();
  let ruler: HTMLElement | undefined;
  /** A canvas knows nothing of the forms of a font. */
  const inPage = (text: string, css: string, style: string): number => {
    ruler ??= page.createElement('span');
    ruler.style.cssText = `all: initial; position: absolute; visibility: hidden; white-space: pre; font: ${css}; ${style}`;
    ruler.textContent = text;
    page.body.append(ruler);
    const { width } = ruler.getBoundingClientRect();
    ruler.remove();
    return width;
  };
  return (text, font) => {
    const css = `${font.italic ? 'italic ' : ''}${font.bold ? 'bold ' : font.weight === undefined ? '' : `${String(font.weight)} `}${String(font.size)}px ${familyOf(font.family)}`;
    const key = `${css}\n${font.style ?? ''}\n${text}`;
    if (age !== fontsAge()) known.clear();
    age = fontsAge();
    const before = known.get(key);
    if (before !== undefined) return before;
    context.font = css;
    const { width } =
      font.style === undefined
        ? context.measureText(text)
        : { width: inPage(text, css, font.style) };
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
export const fontOf = (run: Run, look: TextLook): Font => ({
  size: sizeOf(run, look),
  family: run.family ?? look.family,
  bold: run.bold ?? look.bold,
  italic: run.italic ?? look.italic,
  ...(run.bold === false ? {} : { weight: look.weight }),
  style: fontStyle(look),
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
export const lettersIn = (text: string): string[] =>
  [...LETTERS.segment(text)].map(({ segment }) => segment);
/** The room between the letters comes after each of them, as in a browser. */
export const wideAs = (part: string, font: Font, look: TextLook, measure: Measure): number =>
  look.letterSpacing === 0
    ? measure(part, font)
    : Math.max(0, measure(part, font) + lettersIn(part).length * look.letterSpacing);

/**
 * A line may be that much longer than there is room. Browsers do not agree on how wide a word is, and a shape that was as
 * large as its text in one would have a second line in another.
 */
export const GIVE = 1.02;
type Broken = {
  readonly lines: readonly TextLine[];
  /** How many of them each paragraph has. */
  readonly counts: readonly number[];
  /** Those that go on in a cell of the row before. */
  readonly later: ReadonlySet<number>;
};
/** `narrowed` is how wide each paragraph may be, where that is less. */
function brokenAt(
  written: RichText,
  look: TextLook,
  measure: Measure,
  width?: number,
  narrowed: readonly number[] = [],
): Broken {
  const { formulas } = measure;
  const { text, goingOn } = rowsApart(written);
  const { justified, letterCase, paragraphGap = 0, firstIndent = 0 } = look;
  const lines: TextLine[] = [];
  const counts: number[] = [];
  let pieces: Piece[] = [];
  let long = 0;
  /** After a formula on a line of its own, what comes next begins another. */
  let isFull = false;
  const signs = hasLists(text) ? signsOf(lineLooks(text)) : [];
  const inList = { line: 0, isBegun: false };
  const indentNow = (): number =>
    (signs[inList.line]?.steps ?? 0) * STEP * look.size + (inList.isBegun ? 0 : firstIndent);
  /** The sign stands at the first line of what was written as one. */
  const listed = (line: TextLine): TextLine => {
    if (signs.length === 0 && firstIndent === 0) return line;
    const [indent, sign] = [indentNow(), signs[inList.line]?.sign];
    const run = pieces[0]?.run ?? { text: '' };
    return {
      ...line,
      indent,
      width: line.width + indent,
      sign: sign === undefined || inList.isBegun ? undefined : { text: sign, run },
    };
  };
  /** Of the lines as they are broken. */
  const later = new Set<number>();
  const finish = (isEnd = true): void => {
    if (goingOn.has(inList.line) && !inList.isBegun) later.add(lines.length);
    const isSpread =
      justified === true && !isEnd && width !== undefined && pieces[0]?.run.align === undefined;
    lines.push(
      listed(
        lineOf(pieces, look, {
          above: lines.length > 0 && !inList.isBegun ? paragraphGap : 0,
          reach: isSpread ? width - indentNow() : undefined,
        }),
      ),
    );
    inList.isBegun = !isEnd;
    counts[inList.line] = (counts[inList.line] ?? 0) + 1;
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
      // The rows of a table with lines are as wide as their cells
      !isInCell(piece.run) &&
      long + piece.width >
        Math.max(look.size, (narrowed[inList.line] ?? width) - indentNow()) * GIVE;
    if (isFull || (isOver && pieces.length > 0)) finish(false);
    // Nor does one where a line was broken
    if (
      isSpace &&
      !isTab(piece) &&
      !isInCell(piece.run) &&
      pieces.length === 0 &&
      lines.length > 0 &&
      width !== undefined
    )
      return;
    pieces.push(piece);
    long += piece.width;
  };
  const addWords = (words: string, run: Run, font: Font): void => {
    // oxlint-disable-next-line no-restricted-syntax -- breaks every text of the page into its words
    for (const [part] of words.matchAll(PARTS))
      if (part === '\n') finish();
      else {
        const shown = cased(part, letterCase, endsInWord(pieces.at(-1)?.text));
        add({ run, text: shown, width: wideAs(shown, font, look, measure), size: font.size });
      }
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
  return { lines, counts, later };
}

/** So often the room is halved, until it is as narrow as it can be. */
const HALVES = 9;
/** Each paragraph in as little room as gives no more lines than it had. */
function evened(first: Broken, width: number, again: (narrowed: readonly number[]) => Broken) {
  if (first.counts.every((count) => count === 1)) return first;
  const least = first.counts.map(() => 0);
  const most = first.counts.map(() => width);
  Array.from({ length: HALVES }).forEach(() => {
    const half = most.map((high, i) => (high + (least[i] ?? 0)) / 2);
    const { counts } = again(half);
    half.forEach((room, i) => {
      const isEnough = (counts[i] ?? 0) <= (first.counts[i] ?? 0);
      (isEnough ? most : least)[i] = room;
    });
  });
  return again(most);
}
/** Breaks the text at its line breaks, and at `width` when that is given. */
export function broken(
  text: RichText,
  look: TextLook,
  measure: Measure,
  width?: number,
): TextLine[] {
  const first = brokenAt(text, look, measure, width);
  const { lines, later } =
    look.evened === true && width !== undefined
      ? evened(first, width, (narrowed) => brokenAt(text, look, measure, width, narrowed))
      : first;
  const all = look.trimmed === true ? trimmed(lines, look) : lines;
  return all.some(({ pieces }) => pieces.some(isTab)) ? inColumns(all, look, later) : [...all];
}
