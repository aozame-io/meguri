/** How round the corners of a shape are, in the pixels of the drawing. */
import type { Page, Shape } from '../model';
import { canRound, radiusOf } from './forms';
import { isLane, laneRadius, paramsOf } from './lanes';
import { drawnSize } from './place';

export function cornerRadius(shape: Shape): number {
  const [width, height] = drawnSize(shape, shape.box);
  return (isLane(shape) ? laneRadius : radiusOf)(width, height, paramsOf(shape));
}

/** The corners stay as round as that when the shape gets another size. */
export function withRadius(page: Page, ids: readonly string[], radius: number): Page {
  const chosen = new Set(ids);
  const things = page.things.map((thing) =>
    chosen.has(thing.id) && thing.kind === 'shape' && canRound(thing.shape)
      ? { ...thing, params: { ...thing.params, absoluteArcSize: 1, arcSize: radius * 2 } }
      : thing,
  );
  return { ...page, things };
}

const CORNERS: ReadonlySet<string> = new Set(['absoluteArcSize', 'arcSize']);
const isCorner = ([name]: readonly [string, number]): boolean => CORNERS.has(name);

/** The shape with corners as the other one has them, where both can be round. */
export function sameCorners(shape: Shape, from: Shape): Shape {
  if (!from.look.rounded || !canRound(from.shape) || !canRound(shape.shape)) return shape;
  return {
    ...shape,
    params: Object.fromEntries([
      ...Object.entries(shape.params).filter((entry) => !isCorner(entry)),
      ...Object.entries(from.params).filter(isCorner),
    ]),
  };
}
