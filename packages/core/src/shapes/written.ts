/** Forms that are written down in a line: many small signs, of which each is only a few strokes. */
import { box, type Form, type Part } from './form';
import { closed, CLOSE, curve, ellipse, jump, line, type Move, type Path } from './path';

const MOVES = /(?<sign>[A-Z])(?<numbers>[^A-Z]*)/gu;
type Step = { readonly sign: string; readonly numbers: readonly number[] };
const PER: Readonly<Record<string, number>> = { M: 2, L: 2, C: 6, O: 4, R: 4 };

function stepsOf(text: string): Step[] {
  return [...text.matchAll(MOVES)].flatMap(({ groups }): Step[] => {
    const sign = groups?.['sign'] ?? '';
    const numbers = (groups?.['numbers'] ?? '').trim().split(/\s+/u).map(Number);
    const per = PER[sign];
    if (per === undefined) return [{ sign, numbers: [] }];
    return Array.from({ length: Math.floor(numbers.length / per) }, (_, i) => ({
      // More places after the first one are lines to there
      sign: sign === 'M' && i > 0 ? 'L' : sign,
      numbers: numbers.slice(i * per, (i + 1) * per),
    }));
  });
}
const drawnAt = (steps: readonly Step[], w: number, h: number): Path =>
  steps.flatMap(({ sign, numbers }): readonly Move[] => {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = numbers.map(
      (number, i) => (number * (i % 2 === 0 ? w : h)) / 100,
    );
    if (sign === 'M') return [jump(a, b)];
    if (sign === 'L') return [line(a, b)];
    if (sign === 'C') return [curve(a, b, c, d, e, f)];
    if (sign === 'O') return ellipse(a - c, b - d, 2 * c, 2 * d);
    if (sign === 'R') return closed([a, b], [a + c, b], [a + c, b + d], [a, b + d]);
    return [CLOSE];
  });

const KINDS: Readonly<Record<string, Part['as']>> = { '+': 'paper', '*': 'solid', '%': 'shade' };
/**
 * The outline and what is drawn on it, parted by `|`, on a sheet of 100 by 100 that is as large as the shape. There are the
 * moves of an SVG path, `O` for an ellipse (its middle and radii) and `R` for a box. A part is ink, or begins with `+` for
 * paper, `*` for a filled one, and `%` for a shade. Without an outline, only the parts are drawn; `.` is the whole box.
 */
export function written(text: string): Form {
  let known: { outline: Step[]; parts: { as: Part['as']; steps: Step[] }[] } | undefined;
  const read = () => {
    const [outline = '', ...parts] = text.split('|');
    known ??= {
      outline: stepsOf(outline),
      parts: parts.map((part) => ({ as: KINDS[part.charAt(0)] ?? 'ink', steps: stepsOf(part) })),
    };
    return known;
  };
  const isBox = text.startsWith('|') || text.startsWith('.');
  return {
    ...(text.startsWith('|') ? { isBare: true as const } : {}),
    outline: (w, h) => (isBox ? box(w, h) : drawnAt(read().outline, w, h)),
    on: (w, h) => read().parts.map(({ as, steps }) => ({ as, path: drawnAt(steps, w, h) })),
  };
}
/** Many of them, each in a line: its name, a colon, and how it is drawn. */
export const writtenForms = (before: string, text: string): [string, Form][] =>
  text
    .trim()
    .split('\n')
    .map((one) => {
      const [name = '', drawing = ''] = one.split(':');
      return [`mxgraph.${before}.${name.trim()}`, written(drawing.trim())];
    });
