/** The marks of a text that goes along a line. */
import { boxAround, grow, type Box } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import type { RichText, TextLook } from '../model';
import { AWAY } from '../textFlow';
import { lettersAlong, type Guide } from './along';
import { dropOf, type Measure } from './text';
import { lettersOf, pieceMark } from './textMarks';

export const alongText = (
  text: RichText,
  look: TextLook,
  guide: Guide | undefined,
  measure: Measure,
): Mark[] =>
  guide === undefined || text.length === 0 || look.unseen === true
    ? []
    : lettersAlong(text, look, guide, measure).map(({ run, text: letter, transform }) =>
        mark('g', { transform }, [
          mark(
            'text',
            { x: 0, y: 0, 'text-anchor': 'middle', ...lettersOf({ ...look, letterSpacing: 0 }) },
            [pieceMark(run, letter, look, dropOf(run, look))],
          ),
        ]),
      );

/** What such a text can take up around the box of its line. */
export function alongRoom(text: RichText, look: TextLook, box: Box): Box {
  const size = Math.max(look.size, ...text.map((run) => run.size ?? 0));
  return grow(
    boxAround([box, { x: box.x + box.width, y: box.y + box.height }]) ?? box,
    size * 1.3 + Math.abs(look.alongAway ?? AWAY),
  );
}
