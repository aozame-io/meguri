/** The columns, rows and squares of the frames, over the drawing: only while it is edited. */
import { middle, type Box } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import { columnBoxes, rowBoxes } from '../columns';
import type { Shape } from '../model';
import { componentMarks } from './componentMarks';
import { filmMarks } from './films';
import { frameNames } from './frameNames';
import type { OverlayOptions } from './overlay';
import { slotMarks } from './slotMarks';

/** The lines between the squares, as one way. Nothing where they would be too near to each other to be told apart. */
function squareMarks(box: Box, { squares }: Shape, view: View): Mark[] {
  if (squares === undefined || squares * view.scale < 4) return [];
  const from = toScreen(view, box);
  const [width, height] = [box.width * view.scale, box.height * view.scale];
  const along = (length: number): number[] =>
    Array.from({ length: Math.ceil(length / squares) - 1 }, (_, i) =>
      tidy((i + 1) * squares * view.scale),
    );
  const d = [
    ...along(box.width).map(
      (x) => `M${String(tidy(from.x + x))} ${String(tidy(from.y))}v${String(tidy(height))}`,
    ),
    ...along(box.height).map(
      (y) => `M${String(tidy(from.x))} ${String(tidy(from.y + y))}h${String(tidy(width))}`,
    ),
  ].join('');
  return d === '' ? [] : [mark('path', { d, 'data-part': 'squares' })];
}

function columnMarks({ scene, view, seen }: OverlayOptions): Mark[] {
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape' || thing.collapsed) return [];
    if (thing.columns === undefined && thing.rows === undefined && thing.squares === undefined)
      return [];
    const placed = scene.placed.get(thing.id);
    if (placed === undefined || !seen(thing.id)) return [];
    const { box, rotation } = placed;
    const center = toScreen(view, middle(box));
    return [
      mark(
        'g',
        {
          'data-part': 'columns',
          transform:
            rotation === 0
              ? undefined
              : `rotate(${String(rotation)} ${center.x.toFixed(1)} ${center.y.toFixed(1)})`,
        },
        [
          ...squareMarks(box, thing, view),
          ...[...columnBoxes(box, thing.columns), ...rowBoxes(box, thing.rows)].map((share) =>
            mark('rect', {
              ...toScreen(view, share),
              width: share.width * view.scale,
              height: share.height * view.scale,
            }),
          ),
        ],
      ),
    ];
  });
}

/** What frames and components have over them that is no part of the drawing. */
export const frameMarks = (options: OverlayOptions): Mark[] =>
  options.names
    ? [
        ...columnMarks(options),
        ...componentMarks(options),
        ...frameNames(options),
        ...slotMarks(options),
        ...filmMarks(options),
      ]
    : [];
