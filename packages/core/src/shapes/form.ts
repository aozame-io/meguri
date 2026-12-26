/** What a form is, and what the forms are drawn with. */
import type { Box } from '../canvas/geometry';
import { closed, type Path } from './path';

export type Params = Readonly<Record<string, number>>;
/** How a line is drawn where that says something: so many times as wide as the others, and with its own dashes. */
export type Pen = {
  readonly wide?: number;
  readonly dash?: readonly number[];
  /** Its width, whatever that of the shape is. */
  readonly exact?: number;
};
/** Colors that a part has whatever those of the shape are. */
export type Own = {
  readonly fill?: string | undefined;
  readonly stroke?: string | undefined;
  readonly opacity?: number;
};
/**
 * A part of a form: `paper` is filled, `plain` too but without a line around it, `shade` a little darker, `ink` is only a
 * line, and `solid` filled with its color.
 */
export type Part = {
  readonly path: Path;
  readonly as: 'paper' | 'plain' | 'shade' | 'ink' | 'solid';
  readonly pen?: Pen | undefined;
  readonly own?: Own;
};
export type Form = {
  /** Whether the outline is only where it lies, and is not drawn. */
  readonly isBare?: true;
  /** What is filled, and its edge, which lines end at. */
  readonly outline: (width: number, height: number, params: Params) => Path;
  /** The edge that lines end at, when that is not the outline: in one stroke. */
  readonly edge?: (width: number, height: number, params: Params) => Path;
  /** What is drawn on it. */
  readonly on?: (width: number, height: number, params: Params) => Part[];
  /** How its edge is drawn. */
  readonly pen?: (params: Params) => Pen | undefined;
  /** Where its text goes, when that is not the whole box. */
  readonly inside?: (width: number, height: number, params: Params) => Box;
};

/** `size` as a length, given as one or as a part of the side; never longer than `most` of that side. */
export function cut(params: Params, side: number, part: number, fixed: number, most = 0.5): number {
  const isFixed = params['fixedSize'] === 1;
  const size = params['size'] ?? (isFixed ? fixed : part);
  return Math.max(0, Math.min(isFixed ? size : size * side, side * most));
}
export const lengthOf = (params: Params, name: string, standard: number, most: number): number =>
  Math.max(0, Math.min(params[name] ?? standard, most));

/** From the upper left corner on, the way a clock goes. */
export type Radii = readonly [number, number, number, number];
export const CORNER_RADII = [
  'meguriRadiusTopLeft',
  'meguriRadiusTopRight',
  'meguriRadiusBottomRight',
  'meguriRadiusBottomLeft',
] as const;
/** From 0 for a quarter of a circle to 1, where the curve begins early and nobody sees where. */
export const CORNER_SMOOTH = 'meguriCornerSmooth';
export const hasOwnRadii = (params: Params): boolean =>
  CORNER_RADII.some((name) => params[name] !== undefined);

export const ink = (path: Path): Part => ({ path, as: 'ink' });
export const box = (width: number, height: number): Path =>
  closed([0, 0], [width, 0], [width, height], [0, height]);

/** Files have twice the radius in pixels, when they do not have it in percent. */
export const fixedRadius = (params: Params): number | undefined =>
  params['absoluteArcSize'] === 1 ? Math.max(0, params['arcSize'] ?? 20) / 2 : undefined;

/** Straight all around, with corners given as parts of the width and the height. */
export const corners =
  (...parts: readonly (readonly [x: number, y: number])[]) =>
  (w: number, h: number): Path =>
    closed(...parts.map(([x, y]) => [x * w, y * h] as const));
export const inks = (...paths: readonly Path[]) => paths.map(ink);
