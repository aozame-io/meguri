/** What the empty places of a slide say, over the drawing: only while it is edited. */
import { middle } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import { plain } from '../model';
import type { Slot } from '../slide';
import type { OverlayOptions } from './overlay';

export type Prompts = Readonly<Record<Slot, string>>;

/** Letters smaller than this cannot be read. */
const LEAST = 7;

export function slotMarks({ scene, view, seen, prompts }: OverlayOptions): Mark[] {
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape' || thing.slot === undefined || plain(thing.text) !== '') return [];
    const placed = scene.placed.get(thing.id);
    if (placed === undefined || !seen(thing.id)) return [];
    const { box, rotation } = placed;
    const { textLook, slot } = thing;
    const at = toScreen(view, box);
    const [width, height] = [box.width * view.scale, box.height * view.scale];
    const center = toScreen(view, middle(box));
    const size = textLook.size * view.scale;
    const across = { left: 0, center: 0.5, right: 1 }[textLook.align];
    const down = { top: 0, middle: 0.5, bottom: 1 }[textLook.valign];
    const room = 6 * view.scale;
    return [
      mark(
        'g',
        {
          'data-part': 'slot',
          transform:
            rotation === 0
              ? undefined
              : `rotate(${String(rotation)} ${center.x.toFixed(1)} ${center.y.toFixed(1)})`,
        },
        [
          // In the color of the text to come, which can be read on the paper
          mark('rect', { ...at, width, height, stroke: textLook.color }),
          ...(size < LEAST
            ? []
            : [
                mark(
                  'text',
                  {
                    fill: textLook.color,
                    x: at.x + room + (width - 2 * room) * across,
                    // The letters stand on their line, a good quarter below their middle
                    y: at.y + room + size / 2 + (height - 2 * room - size) * down + size * 0.36,
                    'font-size': size,
                    'font-family': textLook.family,
                    'text-anchor': { left: 'start', center: 'middle', right: 'end' }[
                      textLook.align
                    ],
                  },
                  [prompts[slot]],
                ),
              ]),
        ],
      ),
    ];
  });
}
