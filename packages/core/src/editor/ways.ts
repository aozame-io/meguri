/** Shapes that were drawn with the pen, or made of the outline of another: their points on the sheet, and back. */
import type { ThingId } from '../brands';
import { add, middle, minus, turned, type Point } from '../canvas/geometry';
import { shapePath } from '../draw/thingMarks';
import { newShape } from '../file/fresh';
import type { Page, Shape } from '../model';
import { formOf } from '../shapes/forms';
import { framedWay, sizedWay, wayAt, wayOfPath, type Way } from '../shapes/knots';
import { paramsOf } from '../shapes/lanes';
import { mapped } from '../shapes/path';
import { drawnSize, putting, type Placed } from '../shapes/place';
import { nameOfWay } from '../shapes/wayForm';
import { patched } from './edits';
import { placedAt } from './sizes';

/** A new shape along points of the sheet. An open one is only a line at first. */
export function drawnShape(way: Way, layer: ThingId): Shape {
  const { way: parts, box } = framedWay(way);
  const shape = newShape(nameOfWay(parts), layer, box);
  const look = way.closed ? shape.look : { ...shape.look, fill: undefined };
  return { ...shape, way: parts, look };
}

const onSheet = ({ shape, box, rotation }: Placed, point: Point): Point =>
  turned(add(putting(shape, box)(point), box), middle(box), rotation);
/** The points of a shape where they are on the sheet. */
export function wayOnSheet(placed: Placed): Way | undefined {
  const { shape, box } = placed;
  if (shape.way === undefined) return undefined;
  return wayAt(sizedWay(shape.way, ...drawnSize(shape, box)), (point) => onSheet(placed, point));
}
/** The outline of a shape as such points. Nothing for a form that is more than its outline. */
export function outlineOnSheet(placed: Placed): Way | undefined {
  const { shape, box, rotation } = placed;
  const { on } = formOf(shape.shape);
  if (on !== undefined && on(...drawnSize(shape, box), paramsOf(shape)).length > 0)
    return undefined;
  const put = (point: Point): Point => turned(add(point, box), middle(box), rotation);
  return wayOfPath(mapped(shapePath(placed), put));
}

/** The page with the shape going along other points of the sheet. It stays turned as it is. */
export function reshaped(page: Page, { shape, box, rotation }: Placed, way: Way): Page {
  const center = middle(box);
  const flat = framedWay(wayAt(way, (point) => turned(point, center, -rotation)));
  const { width, height } = flat.box;
  const spot = minus(turned(middle(flat.box), center, rotation), { x: width / 2, y: height / 2 });
  const { turns: _, ...params } = shape.params;
  const next = patched(page, [shape.id], (thing) =>
    thing.kind === 'shape'
      ? {
          ...thing,
          shape: nameOfWay(flat.way),
          way: flat.way,
          params,
          flipX: false,
          flipY: false,
        }
      : thing,
  );
  return placedAt(next, new Map([[shape.id, { ...spot, width, height }]]));
}

/** Only its line: a way that is open, or a ring around something, covers nothing. */
export const unfilled = (shape: Shape): Shape => ({
  ...shape,
  look: { ...shape.look, fill: undefined },
});
