/** Polygons and stars with any number of corners. */
import type { Shape } from '../model';
import type { Form, Params } from './form';
import { closed, type Path } from './path';

/** The names of the numbers in a file. diagrams.net keeps them, and goes by the points beside them. */
export const CORNER_COUNT = 'meguriCorners';
export const INNER = 'meguriInner';
/** The points as parts of the box, as diagrams.net wants them. */
export const POINTS = 'polyCoords';

export type Rays = {
  readonly corners: number;
  /** How far the points between the corners are from the middle, as a part of how far the corners are. At 1 there are none. */
  readonly inner: number;
};
export const FEWEST_CORNERS = 3;
export const MOST_CORNERS = 60;
const LEAST_INNER = 0.01;
const PLAIN: Rays = { corners: 6, inner: 1 };

/** The forms that differ from each other in these numbers only. */
const SAME_FORM: Readonly<Record<string, Rays>> = {
  star: { corners: 5, inner: 0.382 },
  'mxgraph.basic.pentagon': { corners: 5, inner: 1 },
  'mxgraph.basic.4_point_star_2': { corners: 4, inner: 0.4 },
  'mxgraph.basic.6_point_star': { corners: 6, inner: 0.58 },
  'mxgraph.basic.8_point_star': { corners: 8, inner: 0.6 },
};
const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
const sound = ({ corners, inner }: Rays): Rays => ({
  corners: within(Math.round(corners), FEWEST_CORNERS, MOST_CORNERS),
  inner: within(inner, LEAST_INNER, 1),
});
const raysIn = (params: Params): Rays =>
  sound({
    corners: params[CORNER_COUNT] ?? PLAIN.corners,
    inner: params[INNER] ?? PLAIN.inner,
  });

/** From the top around, in a box that they fill. */
function spotsOf({ corners, inner }: Rays): (readonly [x: number, y: number])[] {
  const count = inner === 1 ? corners : corners * 2;
  const spots = Array.from({ length: count }, (_, i): readonly [number, number] => {
    const turn = (i / count) * 2 * Math.PI;
    const far = inner !== 1 && i % 2 === 1 ? inner : 1;
    return [Math.sin(turn) * far, -Math.cos(turn) * far];
  });
  const [xs, ys] = [spots.map(([x]) => x), spots.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  return spots.map(([x, y]) => [(x - left) / wide, (y - top) / high]);
}
export const rays = (w: number, h: number, by: Rays): Path =>
  closed(...spotsOf(by).map(([x, y]) => [x * w, y * h] as const));

export const raysForm = (name: string): Form => ({
  outline: (w, h) => rays(w, h, SAME_FORM[name] ?? PLAIN),
});
export const POLYGON = {
  outline: (w, h, params) => rays(w, h, raysIn(params)),
} as const satisfies Form;

const rounded = (value: number): number => Math.round(value * 10_000) / 10_000;
export const pointsFor = (params: Params): string =>
  JSON.stringify(spotsOf(raysIn(params)).map((spot) => spot.map(rounded)));

/** Its numbers. Nothing for a form that is no polygon and no star. */
export const raysOf = ({ shape, params }: Pick<Shape, 'shape' | 'params'>): Rays | undefined =>
  shape === 'polygon'
    ? raysIn(params)
    : Object.hasOwn(SAME_FORM, shape)
      ? SAME_FORM[shape]
      : undefined;
/** One of a set form becomes one that goes by its numbers. */
export function withRays(shape: Shape, change: Partial<Rays>): Shape {
  const now = raysOf(shape);
  if (now === undefined) return shape;
  const { corners, inner } = sound({ ...now, ...change });
  const params = { ...shape.params, [CORNER_COUNT]: corners, [INNER]: inner };
  return { ...shape, shape: 'polygon', params };
}
