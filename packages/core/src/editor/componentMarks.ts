/** The names of the components over them on the drawing, so that they are told from their copies. */
import { boxAround } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import { guessed } from '../draw/text';
import { cornersOn, withInner } from '../shapes/place';
import { nameOf } from './componentNames';
import type { OverlayOptions } from './overlay';

const FONT = { size: 11, family: '', bold: true, italic: false };
/** Below this zoom the names would be in the way of each other. */
export const FAR = 0.4;
/** The room for the sign before the name. */
const SIGN = 13;

const LETTERS = new Intl.Segmenter();
/** As much of a name as there is room for. */
export function fitted(name: string, room: number): string {
  if (guessed(name, FONT) <= room) return name;
  const letters = Array.from(LETTERS.segment(name), ({ segment }) => segment);
  // oxlint-disable-next-line no-restricted-syntax -- takes letters away until the rest has room
  while (letters.length > 0 && guessed(`${letters.join('')}…`, FONT) > room) letters.pop();
  return letters.length === 0 ? '' : `${letters.join('').trimEnd()}…`;
}

/** Four small squares that stand on a corner. */
const FOUR =
  'M4 -4 l2 2 l-2 2 l-2 -2z M1 -1 l2 2 l-2 2 l-2 -2z M7 -1 l2 2 l-2 2 l-2 -2z M4 2 l2 2 l-2 2 l-2 -2z';

export function componentMarks({ scene, view, seen, selection }: OverlayOptions): Mark[] {
  if (view.scale < FAR) return [];
  return scene.order.flatMap((thing) => {
    const placed = scene.placed.get(thing.id);
    if (thing.kind !== 'shape' || thing.component === undefined) return [];
    const { set, kind = '', also = [] } = thing.component;
    const around =
      placed === undefined || !seen(thing.id) ? undefined : boxAround(cornersOn(placed));
    if (around === undefined) return [];
    const { x, y } = toScreen(view, around);
    // On a screen the name would lie over what stands above it: there, only the sign tells it, on the corner
    if (
      scene.family.byId.get(thing.parent ?? '')?.kind === 'shape' &&
      !selection.includes(thing.id)
    )
      return [
        mark(
          'g',
          {
            'data-part': 'component',
            transform: `translate(${(x - 4).toFixed(1)} ${y.toFixed(1)})`,
          },
          [mark('path', { d: FOUR })],
        ),
      ];
    const ids = withInner(scene.family, [thing.id]);
    const things = [thing, ...scene.order.filter((one) => one !== thing && ids.has(one.id))];
    const name = nameOf({ shape: thing, things }) ?? '';
    const kinds = set === undefined ? [] : [kind, ...also.map(({ value }) => value)];
    const own = kinds.filter((one) => one !== '').join(', ');
    const whole = [name, own].filter((one) => one !== '').join(': ');
    const room = Math.max(60, around.width * view.scale - SIGN);
    // Beside each other, variants are told apart by what they do not share
    const said =
      own !== '' && guessed(whole, FONT) > room ? fitted(own, room) : fitted(whole, room);
    return [
      mark(
        'g',
        {
          'data-part': 'component',
          'data-name': thing.id,
          transform: `translate(${x.toFixed(1)} ${(y - 12).toFixed(1)})`,
        },
        [mark('path', { d: FOUR }), mark('text', { x: SIGN, y: 5 }, [said])],
      ),
    ];
  });
}
