/** What a hand that draws over things leaves on the screen while it does. */
import type { Point, ScreenPoint } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import { pathOfWay, type Way } from '../shapes/knots';
import { mapped, pathText } from '../shapes/path';

export type HandGuides = {
  /** Where the hand goes around something, or with a width where it rubs something out. On the sheet. */
  readonly trail?: { readonly points: readonly Point[]; readonly width?: number } | undefined;
  /** The pieces that the builder takes together, or away. */
  readonly cells?: { readonly ways: readonly Way[]; readonly isGone: boolean } | undefined;
};

const text = (points: readonly ScreenPoint[]): string =>
  points.map(({ x, y }) => `${String(x)},${String(y)}`).join(' ');

export function handMarks({ trail, cells }: HandGuides, view: View): Mark[] {
  const marks = (cells?.ways ?? []).map((way) =>
    mark('path', {
      d: pathText(mapped(pathOfWay(way), (point) => toScreen(view, point))),
      'data-part': cells?.isGone === true ? 'cell-gone' : 'cell',
    }),
  );
  if (trail === undefined) return marks;
  const { points, width } = trail;
  return [
    ...marks,
    mark('polyline', {
      points: text(points.map((point) => toScreen(view, point))),
      'data-part': width === undefined ? 'lasso' : 'eraser',
      'stroke-width': width === undefined ? undefined : width * view.scale,
    }),
  ];
}
