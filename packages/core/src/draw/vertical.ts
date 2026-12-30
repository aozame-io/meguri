/**
 * Text in lines that go down, as Japanese and Chinese may be written. It is laid out as lines that go across, in a box
 * that lies on its side, and that box is turned to the right. Letters that stand upright are turned back.
 */
import type { Box } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import type { TextLook } from '../model';
import { fontOf, lettersIn, wideAs, type Measure } from './text';
import { isTab, WIDE, type Piece, type TextLine } from './textLines';

/** Brackets, dashes and the like lie on their side in such a line, as Latin letters do. */
const LYING = /[ー〜～…‥—–―「」『』（）〔〕【】〈〉《》［］｛｝：；＝]/u;
/** Commas and full stops go from the lower left to the upper right corner, and small letters a little to there. */
const STOPS = /[、。，．]/u;
const SMALL = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/u;

/** The look for the layout: what was above is at the left there. */
export function asAcross(look: TextLook): TextLook {
  const { inset, align, valign } = look;
  return {
    ...look,
    align: ({ top: 'left', middle: 'center', bottom: 'right' } as const)[valign],
    valign: ({ right: 'top', center: 'middle', left: 'bottom' } as const)[align],
    inset: { left: inset.top, right: inset.bottom, top: inset.right, bottom: inset.left },
  };
}
export const boxAcross = ({ width, height }: Box): Box => ({
  x: 0,
  y: 0,
  width: height,
  height: width,
});
/** Turns what was laid out in there into its box. */
export const turnedDown = ({ x, y, width }: Box, marks: readonly Mark[]): Mark =>
  mark(
    'g',
    { transform: `translate(${String(tidy(x + width))} ${String(tidy(y))}) rotate(90)` },
    marks,
  );

const isUpright = (letter: string): boolean => WIDE.test(letter) && !LYING.test(letter);
/** The line with each upright letter as a piece of its own. */
export function withUpright(line: TextLine, look: TextLook, measure: Measure): TextLine {
  const pieces = line.pieces.flatMap((piece): Piece[] => {
    if (piece.formula !== undefined || isTab(piece) || !WIDE.test(piece.text)) return [piece];
    const parts: string[] = [];
    lettersIn(piece.text).forEach((letter) => {
      const last = parts.at(-1);
      if (last === undefined || isUpright(letter) || isUpright(last)) parts.push(letter);
      else parts[parts.length - 1] = last + letter;
    });
    const font = fontOf(piece.run, look);
    return parts.map((text) => ({
      run: piece.run,
      size: piece.size,
      text,
      width: wideAs(text, font, look, measure),
      isUpright: isUpright(text),
    }));
  });
  return { ...line, pieces };
}

/** Below the middle of a line, in font sizes: what the letters of a turned line and those of an upright one stand on. */
const [TURNED, UPRIGHT] = [0.35, 0.37];
/** Where an upright letter goes: the middle of its place, and how far its own base is from there. */
export function uprightAt(
  { text, size, width }: Piece,
  at: number,
  base: number,
): { transform: string; x: number; y: number } {
  const [x, y] = [at + width / 2, base - TURNED * size];
  const shift = STOPS.test(text) ? 0.55 : SMALL.test(text) ? 0.1 : 0;
  return {
    transform: `translate(${String(tidy(x))} ${String(tidy(y))}) rotate(-90)`,
    x: tidy(shift * size),
    y: tidy((UPRIGHT - shift) * size),
  };
}
