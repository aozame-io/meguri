/** What is taken hold of over the drawing: a sign with room around it to hit it by. */
import type { ScreenPoint } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';

/** Everything that a press takes hold of what is chosen by. */
export const HELD =
  '[data-handle],[data-side],[data-turn],[data-lean],[data-end],[data-bend],[data-text],[data-fold],[data-lever],[data-rules],[data-blend]';

export const reachOf = (touch: boolean): number => (touch ? 14 : 8);

/** Whether something over the drawing is there to be taken hold of. */
export const isGrip = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(HELD) !== null;

export function grip(at: ScreenPoint, attrs: Mark['attrs'], touch: boolean, shape: Mark): Mark {
  const reach = reachOf(touch);
  return mark('g', attrs, [
    mark('rect', {
      x: at.x - reach,
      y: at.y - reach,
      width: 2 * reach,
      height: 2 * reach,
      fill: 'transparent',
      'pointer-events': 'all',
    }),
    shape,
  ]);
}
