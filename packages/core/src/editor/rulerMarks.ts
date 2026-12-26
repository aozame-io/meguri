/** The rulers at the upper and the left edge of the drawing, and the guide lines that are pulled out of them. */
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { boundsOfAll } from '../draw/scene';
import { GUIDE_AXES, NO_GUIDES, type GuideAxis } from '../pageGuides';
import { numberMarks } from './gapMarks';
import type { OverlayOptions } from './overlay';
import { RULER } from './ruling';

/** How far numbers are at least apart, in pixels. */
const APART = 60;
const PARTS = 5;
/** From one number to the next: 1, 2 or 5 with zeros behind, so that they can be read. */
export function rulerStep(scale: number): number {
  const least = APART / scale;
  const ten = 10 ** Math.floor(Math.log10(least));
  return Math.max(1, [1, 2, 5, 10].map((by) => by * ten).find((step) => step >= least) ?? least);
}

const text = (value: number): string => String(tidy(value));
/** A straight line across the ruler or the drawing, from one distance to its edge to another. */
const across = (axis: GuideAxis, at: number, [from, to]: readonly [number, number]): string =>
  axis === 'x'
    ? `M${text(at)} ${text(from)}V${text(to)}`
    : `M${text(from)} ${text(at)}H${text(to)}`;

function rulerOf(axis: GuideAxis, view: View, size: Size, chosen: readonly number[]): Mark {
  const long = axis === 'x' ? size.width : size.height;
  const step = rulerStep(view.scale);
  const first = Math.floor(view[axis] / step);
  const count = Math.ceil(long / view.scale / step) + 1;
  const numbers = Array.from({ length: count }, (_, i) => (first + i) * step);
  const on = (value: number): number => (value - view[axis]) * view.scale;
  const lines = numbers.flatMap((number) =>
    Array.from({ length: PARTS }, (_, i) =>
      across(axis, on(number + (i * step) / PARTS), [i === 0 ? 0 : RULER - 5, RULER]),
    ),
  );
  const [start = 0, end = 0] = chosen;
  const box = (from: number, length: number): Mark['attrs'] =>
    axis === 'x'
      ? { x: from, y: 0, width: length, height: RULER }
      : { x: 0, y: from, width: RULER, height: length };
  return mark('g', { 'data-part': 'ruler', 'data-rules': axis === 'x' ? 'y' : 'x' }, [
    mark('rect', box(0, long)),
    ...(chosen.length === 0
      ? []
      : [mark('rect', { ...box(on(start), on(end) - on(start)), 'data-part': 'span' })]),
    mark('path', { d: lines.join('') }),
    ...numbers.map((number) => {
      const at = text(on(number) + 3);
      const place =
        axis === 'x' ? { x: at, y: 11 } : { transform: `translate(11 ${at}) rotate(90)` };
      return mark('text', place, [text(number)], String(number));
    }),
  ]);
}

/** Below the handles, so that these can still be taken hold of. */
export function guideMarks({ scene, view, ruled, touch }: OverlayOptions): Mark[] {
  if (ruled === undefined) return [];
  const { guides = NO_GUIDES } = scene.page;
  return GUIDE_AXES.flatMap((axis) =>
    guides[axis].map((place, which) => {
      const long = axis === 'x' ? ruled.height : ruled.width;
      const d = across(axis, (place - view[axis]) * view.scale, [0, long]);
      return mark('g', { 'data-part': 'rule', 'data-rules': axis, 'data-which': which }, [
        mark('path', { d, 'stroke-width': touch ? 24 : 9, stroke: 'transparent' }),
        mark('path', { d, 'data-part': 'guide' }),
      ]);
    }),
  );
}
/** Over all else. */
export function rulerMarks({ scene, view, ruled, selection, guides }: OverlayOptions): Mark[] {
  if (ruled === undefined) return [];
  const box = selection.length === 0 ? undefined : boundsOfAll(scene, selection);
  const { ruled: held } = guides;
  return [
    rulerOf('x', view, ruled, box === undefined ? [] : [box.x, box.x + box.width]),
    rulerOf('y', view, ruled, box === undefined ? [] : [box.y, box.y + box.height]),
    mark('rect', { width: RULER, height: RULER, 'data-part': 'ruler-corner' }),
    ...(held === undefined ? [] : numberMarks({ x: held.at.x + 26, y: held.at.y + 22 }, held.to)),
  ];
}
