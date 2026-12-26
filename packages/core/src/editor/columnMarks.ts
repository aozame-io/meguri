/** The columns of the frames, over the drawing: only while it is edited. */
import { middle } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import { columnBoxes } from '../columns';
import { componentMarks } from './componentMarks';
import { frameNames } from './frameNames';
import type { OverlayOptions } from './overlay';
import { slotMarks } from './slotMarks';

function columnMarks({ scene, view, seen }: OverlayOptions): Mark[] {
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape' || thing.columns === undefined || thing.collapsed) return [];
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
        columnBoxes(box, thing.columns).map((column) =>
          mark('rect', {
            ...toScreen(view, column),
            width: column.width * view.scale,
            height: column.height * view.scale,
          }),
        ),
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
      ]
    : [];
