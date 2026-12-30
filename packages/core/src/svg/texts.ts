/** The texts of an SVG as shapes: one for each line. */
import { NO_THING } from '../brands';
import { add } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import { guessed } from '../draw/text';
import { newShape } from '../file/fresh';
import type { XmlElement } from '../file/xml';
import type { RichText, Run, Shape } from '../model';
import { joined } from '../runs';
import { lengthOf, lettersOf } from './looks';
import { growthIn, putBy, turnIn } from './matrix';
import { sizeIn, type Drawing, type Place } from './place';
import { nameOf, passedOn, saidOf, type Values } from './rules';

/** The lines of a text: each part with a place of its own is one. */
type Piece = { readonly text: string; readonly said: Values };
type Written = { readonly x: number; readonly y: number; readonly pieces: Piece[] };
const pick = ({ dy }: Values): Values => (dy === undefined ? {} : { dy });
const letterSize = (values: Values): number => lengthOf(values['font-size']) ?? 16;
/** Lengths here may be in letters: `1.2em`. */
const shift = (values: Values, name: string): number => {
  const value = values[name];
  return value?.trim().endsWith('em') === true
    ? Number.parseFloat(value) * letterSize(values)
    : (lengthOf(value) ?? 0);
};
function linesOf(element: XmlElement, said: Values, drawing: Drawing): Written[] {
  const lines: Written[] = [{ x: sizeIn(said, 'x'), y: sizeIn(said, 'y'), pieces: [] }];
  const visit = (one: XmlElement, values: Values): void => {
    one.children.forEach((node) => {
      const last = lines.at(-1);
      if (last === undefined) return;
      if (typeof node === 'string') {
        last.pieces.push({ text: node.replaceAll(/\s+/gu, ' '), said: values });
        return;
      }
      if (nameOf(node) !== 'tspan') return;
      const own = saidOf(node, drawing.sheet);
      const next = { ...passedOn(values, own), ...pick(own) };
      const isNew = own['x'] !== undefined || own['y'] !== undefined || shift(next, 'dy') !== 0;
      if (isNew)
        lines.push({
          x: own['x'] === undefined ? last.x : sizeIn(own, 'x'),
          y: (own['y'] === undefined ? last.y : sizeIn(own, 'y')) + shift(next, 'dy'),
          pieces: [],
        });
      visit(node, next);
    });
  };
  visit(element, said);
  return lines;
}

const runWith = (text: string, look: Partial<Run>): Run => ({ ...look, text });
/** The pieces in the look of the first, with what the others have beside it. */
function runsOf(
  pieces: readonly Piece[],
  by: number,
): { runs: RichText; letters: Letters } | undefined {
  const first = pieces.findIndex(({ text }) => text.trim() !== '');
  const last = pieces.findLastIndex(({ text }) => text.trim() !== '');
  const [start] = pieces.slice(first, first + 1);
  if (start === undefined) return undefined;
  const letters = lettersOf(start.said, by);
  const runs = pieces.slice(first, last + 1).map(({ text, said }) => {
    const own = lettersOf(said, by);
    const changed = OWN.filter((name) => own[name] !== letters[name]);
    return runWith(text, Object.fromEntries(changed.map((name) => [name, own[name]])));
  });
  // No spaces are left at the ends
  runs.splice(0, 1, ...runs.slice(0, 1).map((run) => runWith(run.text.trimStart(), run)));
  runs.splice(-1, 1, ...runs.slice(-1).map((run) => runWith(run.text.trimEnd(), run)));
  return { runs: joined(runs), letters };
}
type Letters = ReturnType<typeof lettersOf>;
const OWN = ['size', 'family', 'color', 'bold', 'italic'] as const;

function drawLine({ pieces, x, y }: Written, { matrix, opacity }: Place): Shape | undefined {
  const by = growthIn(matrix);
  const written = runsOf(pieces, by);
  if (written === undefined) return undefined;
  const { runs, letters } = written;
  const turn = turnIn(matrix);
  const { size = 16, bold = false, align = 'left' } = letters;
  const shape = newShape('text', NO_THING, { x: 0, y: 0, width: 1, height: 1 });
  const textLook = {
    ...shape.textLook,
    ...letters,
    wraps: false,
    valign: 'middle' as const,
    inset: { top: 0, right: 0, bottom: 0, left: 0 },
  };
  const width = Math.ceil(
    runs.reduce(
      (sum, run) =>
        sum + guessed(run.text, { ...textLook, size: run.size ?? size, bold: run.bold ?? bold }),
      0,
    ),
  );
  const height = Math.ceil(size * 1.2);
  // From the line that the letters stand on to the middle of the text, and to its middle along it
  const along = align === 'left' ? width / 2 : align === 'right' ? -width / 2 : 0;
  const angle = ((turn?.angle ?? 0) * Math.PI) / 180;
  const up = -size * 0.35;
  const center = add(putBy(matrix)({ x, y }), {
    x: along * Math.cos(angle) - up * Math.sin(angle),
    y: along * Math.sin(angle) + up * Math.cos(angle),
  });
  return {
    ...shape,
    box: { x: center.x - width / 2, y: center.y - height / 2, width, height },
    rotation: tidy(((turn?.angle ?? 0) + 360) % 360),
    text: runs,
    look: { ...shape.look, opacity },
    textLook,
  };
}
export const drawText = (
  element: XmlElement,
  said: Values,
  place: Place,
  drawing: Drawing,
): Shape[] => linesOf(element, said, drawing).flatMap((line) => drawLine(line, place) ?? []);
