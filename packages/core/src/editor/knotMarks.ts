/** The points of a form over the drawing, while it is drawn or changed. */
import type { Point, ScreenPoint } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import { besideKnot, dividedWay, piecesOf, type Way } from '../shapes/knots';
import { grip } from './grips';

type KnotOptions = {
  view: View;
  touch: boolean;
  /** The chosen point, which shows its handles. */
  knot: number | undefined;
  /** All that are chosen. */
  chosen?: readonly number[];
  /** Whether there is a place in each piece to pull one more point out of it. */
  divides: boolean;
};

export function knotMarks(
  way: Way,
  { view, touch, knot, chosen = [], divides }: KnotOptions,
): Mark[] {
  const on = (point: Point): ScreenPoint => toScreen(view, point);
  // Those of the points beside it bend the same pieces
  const near = new Set(
    knot === undefined ? [] : [knot, besideKnot(way, knot, 1), besideKnot(way, knot, -1)],
  );
  const handles = way.knots.flatMap((one, i) => {
    if (!near.has(i)) return [];
    const from = on(one.at);
    return (['before', 'after'] as const).flatMap((name) => {
      const point = one[name];
      if (point === undefined) return [];
      const at = on(point);
      return [
        mark('path', {
          d: `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${at.x.toFixed(1)} ${at.y.toFixed(1)}`,
          'data-part': 'arm',
        }),
        grip(
          at,
          { 'data-pull': name, 'data-of': i, style: 'cursor: move' },
          touch,
          mark('circle', { cx: at.x, cy: at.y, r: 4, 'data-part': 'handle' }),
        ),
      ];
    });
  });
  const middles = divides
    ? piecesOf(way).flatMap(({ index }) => {
        const point = dividedWay(way, index).knots[index + 1];
        if (point === undefined) return [];
        const at = on(point.at);
        const dot = mark('circle', { cx: at.x, cy: at.y, r: 4, 'data-part': 'bend' });
        return [grip(at, { 'data-divide': index, style: 'cursor: copy' }, touch, dot)];
      })
    : [];
  const points = way.knots.map(({ at: point }, i) => {
    const at = on(point);
    const square = mark('rect', {
      x: at.x - 4,
      y: at.y - 4,
      width: 8,
      height: 8,
      'data-part': i === knot || chosen.includes(i) ? 'chosen' : 'handle',
    });
    return grip(at, { 'data-knot': i, style: 'cursor: move' }, touch, square);
  });
  return [...middles, ...handles, ...points];
}
