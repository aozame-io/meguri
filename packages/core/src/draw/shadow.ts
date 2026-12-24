/** What a shape casts on the paper. */
import type { Box } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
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

/** A shadow of all that `marks` draw, also of what can be seen through: for pictures, whose form is not known. */
export function withShadow(
  marks: Mark[],
  { shade = SHADE }: Look,
  { width, height }: Size,
): Mark[] {
  const { color, opacity, x, y, blur } = shade;
  const parts = [width, height, x, y, blur, opacity].map((part) => String(tidy(part)));
  const id = `meguri-cast-${[...parts, color].join('_').replaceAll(/[^\w-]/gu, '_')}`;
  const room = Math.max(Math.abs(x), Math.abs(y)) + blur * 2 + 2;
  const place = { x: -room, y: -room, width: width + 2 * room, height: height + 2 * room };
  return [
    mark('filter', { id, filterUnits: 'userSpaceOnUse', ...place }, [
      mark('feDropShadow', {
        dx: tidy(x),
        dy: tidy(y),
        stdDeviation: tidy(blur / 2),
        'flood-color': color,
        'flood-opacity': tidy(opacity),
      }),
    ]),
    mark('g', { filter: `url(#${id})` }, marks),
  ];
}
