/** What the pointer is over on a screen that is tried. */
import { holds } from '../canvas/geometry';
import { boundsOf, type Scene } from '../draw/scene';
import type { Layer } from './layer';
import type { View } from './views';

/** The front one of those that change under the pointer. `still` is the page without what the pointer does. */
export function livingUnder(
  { clientX, clientY }: MouseEvent,
  front: Layer | undefined,
  { scene, prototype, living }: View,
  still: Scene,
): string | undefined {
  if (front === undefined || living.length === 0) return undefined;
  const [box, seen] = [boundsOf(scene, front.id), front.frame.getBoundingClientRect()];
  if (box === undefined || seen.width === 0) return undefined;
  const scale = seen.width / box.width;
  const point = {
    x: box.x + (clientX - seen.left) / scale,
    y: box.y + (clientY - seen.top) / scale,
  };
  const here = new Set([front.id, ...prototype.inside(front.id)]);
  // One that gets smaller under the pointer would else come and go
  return scene.order.findLast(
    ({ id }) =>
      living.includes(id) &&
      here.has(id) &&
      [scene, still].some((each) => {
        const own = front.boxIn(each, id);
        return own !== undefined && holds(own, point);
      }),
  )?.id;
}
