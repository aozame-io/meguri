/** The small label with the number of a thing. */
import type { PointOn, Unit } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { TEXT_LOOK, type TextLook } from '../model';
import type { Said } from '../shapes/saying';
import type { Measure } from './text';
import { lineText, widthOf } from './textMarks';

const LOOK: TextLook = { ...TEXT_LOOK, size: 10, bold: true, color: '#3d3000', wraps: false };
const [HEIGHT, BESIDE] = [16, 4];

/** With its corner, or with its middle, at a point. */
export function numberMarks<U extends Unit>(
  said: Said | undefined,
  at: PointOn<U>,
  isMiddle: boolean,
  measure: Measure,
): Mark[] {
  const number = said?.number;
  if (number === undefined) return [];
  const text = [{ text: number }];
  const width = Math.max(HEIGHT, widthOf(text, LOOK, measure) + 2 * BESIDE);
  const middle: PointOn<U> = isMiddle ? at : { x: at.x + width / 2, y: at.y + HEIGHT / 2 };
  return [
    mark('rect', {
      x: middle.x - width / 2,
      y: middle.y - HEIGHT / 2,
      width,
      height: HEIGHT,
      rx: 3,
      fill: '#ffe066',
      stroke: '#b38f00',
      'stroke-width': 1,
    }),
    ...lineText(text, LOOK, middle, measure),
  ];
}
