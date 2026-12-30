/** A text that its shape has no room for: in smaller letters, or with “…” at its end. */
import type { Size } from '../canvas/view';
import type { RichText, TextLook } from '../model';
import { FLOW_LENGTHS } from '../textFlow';
import { broken, fontOf, GIVE, lettersIn, wideAs, type Measure } from './text';
import { heightOf, isTab, type Piece, type TextLine } from './textLines';

/** The largest whole number up to `most` that is fine, when all below a fine one are. At least 0. */
function largest(most: number, isFine: (count: number) => boolean): number {
  let [low, high] = [0, most];
  // oxlint-disable-next-line no-restricted-syntax -- halves what is left until one is
  while (low < high) {
    const half = Math.ceil((low + high) / 2);
    if (isFine(half)) low = half;
    else high = half - 1;
  }
  return low;
}

/** The room for the text in a box of that size: without its padding, and on its side where the text is. */
export function roomIn({ inset, sideways }: TextLook, { width, height }: Size): Size {
  const [wide, high] = sideways ? [height, width] : [width, height];
  return {
    width: Math.max(0, wide - inset.left - inset.right),
    height: Math.max(0, high - inset.top - inset.bottom),
  };
}
const linesIn = (text: RichText, look: TextLook, room: Size, measure: Measure): TextLine[] =>
  broken(text, look, measure, look.wraps ? Math.max(room.width, look.size) : undefined);

type Written = { readonly text: RichText; readonly look: TextLook };
const scaled = ({ text, look }: Written, by: number): Written => ({
  text: text.map((run) => (run.size === undefined ? run : { ...run, size: run.size * by })),
  look: {
    ...look,
    size: look.size * by,
    letterSpacing: look.letterSpacing * by,
    ...Object.fromEntries(
      FLOW_LENGTHS.flatMap((name) => {
        const length = look[name];
        return length === undefined ? [] : [[name, length * by]];
      }),
    ),
  },
});
/** The sizes that are tried are that far apart, in pixels. */
const STEP = 0.5;
/** The text with letters small enough for all of it to have room. One that has room stays as it is. */
export function shrunk(written: Written, room: Size, measure: Measure): Written {
  if (written.look.long !== 'shrink' || room.width === 0 || room.height === 0) return written;
  const { size } = written.look;
  const hasRoom = ({ text, look }: Written): boolean => {
    const lines = linesIn(text, look, room, measure);
    return (
      heightOf(lines) <= room.height + 0.5 && lines.every(({ width }) => width <= room.width * GIVE)
    );
  };
  if (hasRoom(written)) return written;
  const steps = largest(Math.ceil(size / STEP) - 1, (count) =>
    hasRoom(scaled(written, (count * STEP) / size)),
  );
  return scaled(written, (Math.max(1, steps) * STEP) / size);
}

const widthOf = (pieces: readonly Piece[]): number =>
  pieces.reduce((sum, { width }) => sum + width, 0);
/** The line with “…” after as many of its letters as there is room for. */
function dotted(line: TextLine, look: TextLook, width: number, measure: Measure): TextLine {
  const wide = (piece: Piece, text: string): number =>
    wideAs(text, fontOf(piece.run, look), look, measure);
  const pieces = line.pieces.map((piece) =>
    piece.formula === undefined && !isTab(piece)
      ? { ...piece, width: wide(piece, piece.text) }
      : piece,
  );
  const room = width - line.indent;
  const done = (kept: readonly Piece[]): TextLine => ({
    ...line,
    pieces: kept,
    width: line.indent + widthOf(kept),
    isSpread: false,
    isRule: false,
  });
  const cutAt = (at: number): TextLine | undefined => {
    const [before, piece] = [pieces.slice(0, at), pieces[at]];
    if (piece === undefined) return undefined;
    const letters = piece.formula === undefined && !isTab(piece) ? lettersIn(piece.text) : [];
    const said = (count: number): string => `${letters.slice(0, count).join('').trimEnd()}…`;
    const from = widthOf(before);
    const count = largest(letters.length, (one) => from + wide(piece, said(one)) <= room);
    if (count === 0 && at > 0) return undefined;
    const text = said(count);
    return done([...before, { ...piece, formula: undefined, text, width: wide(piece, text) }]);
  };
  // From the end, until there is room
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first piece that can be cut
  for (const at of pieces.map((_, i) => pieces.length - 1 - i)) {
    const found = cutAt(at);
    if (found !== undefined) return found;
  }
  return done([{ run: { text: '' }, text: '…', size: look.size, width: 0 }]);
}

/** No more lines than the text may have, whatever the size of its shape. */
export const shortened = (lines: readonly TextLine[], { long, maxLines }: TextLook) =>
  long === 'cut' && maxLines !== undefined ? lines.slice(0, maxLines) : lines;
function cut(all: readonly TextLine[], look: TextLook, room: Size, measure: Measure): TextLine[] {
  let high = 0;
  const kept = shortened(all, look).filter(({ height }, i) => {
    high += height;
    return i === 0 || high <= room.height + 0.5;
  });
  return kept.map((line, i) => {
    const isEnd = i === kept.length - 1 && kept.length < all.length;
    return isEnd || line.width > room.width * GIVE ? dotted(line, look, room.width, measure) : line;
  });
}

/** The lines of a text in a box, and the look they are drawn with. */
export function linesInRoom(written: Written, room: Size, measure: Measure) {
  const { text, look } = shrunk(written, room, measure);
  const lines = linesIn(text, look, room, measure);
  return { look, lines: look.long === 'cut' ? cut(lines, look, room, measure) : lines };
}
