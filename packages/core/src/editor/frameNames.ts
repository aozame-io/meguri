/** The names of the screens over them, only while the drawing is edited. */
import { boxAround } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import { cornersOn } from '../shapes/place';
import { FAR, fitted } from './componentMarks';
import { isFrame } from './frames';
import type { OverlayOptions } from './overlay';

export function frameNames({ scene, view, seen }: OverlayOptions): Mark[] {
  if (view.scale < FAR / 2) return [];
  return scene.order.flatMap((thing) => {
    // A component has its own name there
    if (!isFrame(scene.family, thing) || thing.component !== undefined) return [];
    const placed = scene.placed.get(thing.id);
    const around =
      placed === undefined || !seen(thing.id) ? undefined : boxAround(cornersOn(placed));
    if (thing.name === undefined || around === undefined) return [];
    const { x, y } = toScreen(view, around);
    const name = fitted(thing.name, Math.max(60, around.width * view.scale));
    return [
      mark('text', { 'data-part': 'frame-name', 'data-name': thing.id, x, y: y - 7 }, [name]),
    ];
  });
}
