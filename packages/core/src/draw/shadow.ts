/** What a shape casts on the paper. */
import type { Box } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Look } from '../model';
import { SHADE } from '../shade';

/** `d`: the form that casts it, from the corner of its box. */
export function shadowMarks({ shade = SHADE }: Look, d: string, { width, height }: Box): Mark[] {
  const { color, opacity, x, y, blur } = shade;
  const [wide, high] = [tidy(width), tidy(height)];
  // The same in every drawing with such a shape. The room is said in numbers, as a flat shape has no part of its height
  const id = `meguri-blur-${[tidy(blur), wide, high].join('-').replaceAll('.', '_')}`;
  const room = blur * 2;
  const form = {
    d,
    transform: `translate(${String(tidy(x))} ${String(tidy(y))})`,
    fill: color,
    'fill-opacity': tidy(opacity),
  };
  if (blur === 0) return [mark('path', form)];
  return [
    mark(
      'filter',
      {
        id,
        filterUnits: 'userSpaceOnUse',
        x: -room,
        y: -room,
        width: wide + 2 * room,
        height: high + 2 * room,
      },
      [mark('feGaussianBlur', { stdDeviation: tidy(blur / 2) })],
    ),
    mark('path', { ...form, filter: `url(#${id})` }),
  ];
}
