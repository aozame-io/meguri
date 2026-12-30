/** The boxes around the things of a scene. */
import { reachOf } from '../body';
import type { ThingId } from '../brands';
import { boxAround, grow, type Box } from '../canvas/geometry';
import { cornersOn } from '../shapes/place';
import { cutBox } from './cutting';
import type { Scene } from './scene';

/** The box around a thing as it is seen on the sheet. */
export function boundsOf(scene: Pick<Scene, 'placed' | 'lines'>, id: ThingId): Box | undefined {
  const placed = scene.placed.get(id);
  if (placed !== undefined) return boxAround(cornersOn(placed));
  const laid = scene.lines.get(id);
  const box = boxAround(laid?.points ?? []);
  const reach = reachOf((laid?.ruled ?? laid?.line)?.body);
  return box === undefined || reach === 0 ? box : grow(box, reach);
}
/** The same without what is cut off; nothing when that is all of it. */
export const seenBounds = (scene: Scene, id: ThingId): Box | undefined =>
  cutBox(scene, id, boundsOf(scene, id));
/** Around all of the things as they are, or, with none given, around what is seen of the page. */
export function boundsOfAll(scene: Scene, ids?: readonly ThingId[]): Box | undefined {
  const boxes = (ids ?? scene.order.map((thing) => thing.id)).flatMap(
    (id) => (ids === undefined ? seenBounds(scene, id) : boundsOf(scene, id)) ?? [],
  );
  return boxAround(boxes.flatMap((box) => [box, { x: box.x + box.width, y: box.y + box.height }]));
}
