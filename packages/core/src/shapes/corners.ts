/** How round the corners of a shape are, in the pixels of the drawing. */
import { tidy } from '../canvas/marks';
import type { Page, Shape } from '../model';
import { CORNER_RADII, CORNER_SMOOTH, hasOwnRadii, type Radii } from './form';
import { canRound, formOf, radiusOf } from './forms';
import { isLane, laneRadius, paramsOf } from './lanes';
import { drawnSize } from './place';

export function cornerRadius(shape: Shape): number {
  const [width, height] = drawnSize(shape, shape.box);
  return (isLane(shape) ? laneRadius : radiusOf)(width, height, paramsOf(shape));
}

/** Whether each of its corners can be told by itself. */
export const isRectangle = ({ shape }: Shape): boolean =>
  canRound(shape) && formOf(shape) === formOf('rectangle');
/** How round each corner of a rectangle is where it is seen, from the upper left one on. */
export function radiiOf(shape: Shape): Radii {
  if (!shape.look.rounded) return [0, 0, 0, 0];
  const usual = cornerRadius(shape);
  const own = (i: 0 | 1 | 2 | 3): number => Math.max(0, shape.params[CORNER_RADII[i]] ?? usual);
  const { flipX, flipY } = shape;
  const [a, b, c, d]: Radii = flipX
    ? [own(1), own(0), own(3), own(2)]
    : [own(0), own(1), own(2), own(3)];
  return flipY ? [d, c, b, a] : [a, b, c, d];
}
/** As the `border-radius` of CSS. */
export const radiusRule = (shape: Shape): string =>
  (hasOwnRadii(shape.params) && isRectangle(shape) ? radiiOf(shape) : [cornerRadius(shape)])
    .map((radius) => (radius === 0 ? '0' : `${String(tidy(radius))}px`))
    .join(' ');
/** What the corners of the outline are rounded with. */
export const roundingOf = (shape: Shape): number | Radii =>
  hasOwnRadii(shape.params) && isRectangle(shape)
    ? radiiOf({ ...shape, flipX: false, flipY: false })
    : cornerRadius(shape);

/** The corners stay as round as that when the shape gets another size. */
export function withRadius(page: Page, ids: readonly string[], radius: number): Page {
  const chosen = new Set(ids);
  const things = page.things.map((thing) =>
    chosen.has(thing.id) && thing.kind === 'shape' && canRound(thing.shape)
      ? {
          ...thing,
          params: { ...withoutRadii(thing.params), absoluteArcSize: 1, arcSize: radius * 2 },
        }
      : thing,
  );
  return { ...page, things };
}

const RADII: ReadonlySet<string> = new Set(CORNER_RADII);
const withoutRadii = (params: Shape['params']): Shape['params'] =>
  Object.fromEntries(Object.entries(params).filter(([name]) => !RADII.has(name)));
/** One radius for each corner, from the upper left one on; nothing goes back to one for all. */
export function withRadii(page: Page, ids: readonly string[], radii: Radii | undefined): Page {
  const chosen = new Set(ids);
  const own =
    radii === undefined
      ? {}
      : Object.fromEntries(CORNER_RADII.map((name, i) => [name, radii[i] ?? 0]));
  const things = page.things.map((thing) =>
    chosen.has(thing.id) && thing.kind === 'shape' && isRectangle(thing)
      ? { ...thing, params: { ...withoutRadii(thing.params), ...own } }
      : thing,
  );
  return { ...page, things };
}

const CORNERS: ReadonlySet<string> = new Set([
  'absoluteArcSize',
  'arcSize',
  ...CORNER_RADII,
  CORNER_SMOOTH,
]);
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
