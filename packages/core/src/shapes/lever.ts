/** What a number of a form is that can be pulled, and the usual kinds of them. */
import type { Point } from '../canvas/geometry';
import { lengthOf, type Params } from './form';

export const LEVER_NAMES = [
  'size',
  'dx',
  'dx2',
  'dy',
  'arrowHead',
  'arrowWidth',
  'arrowSize',
  'notch',
  'position',
  'position2',
  'base',
  'startSize',
  'tabWidth',
  'tabHeight',
  'jettyWidth',
  'jettyHeight',
  'width',
  'height',
  'arcSize',
] as const;
export type LeverName = (typeof LEVER_NAMES)[number];
export type Lever = {
  /** The number of the shape that it changes. */
  readonly name: LeverName;
  /** What it is now, with what the form takes when nothing is said. */
  readonly value: number;
  readonly most: number;
  /** A length in pixels, or a part of a side from 0 to 1. */
  readonly unit: 'px' | 'part';
  /** Where it stands on the form at 0, and how far it goes from there for each 1. */
  readonly from: Point;
  readonly way: Point;
};

export type Sized = readonly [w: number, h: number, params: Params];
export type Levers = (...sized: Sized) => readonly Lever[];
export type Track = Pick<Lever, 'from' | 'way'>;
export const track = (x: number, y: number, wayX: number, wayY: number): Track => ({
  from: { x, y },
  way: { x: wayX, y: wayY },
});

/** A length in pixels. */
export const length = (
  params: Params,
  name: LeverName,
  [standard, most]: readonly [standard: number, most: number],
  on: Track,
): Lever => ({ name, value: lengthOf(params, name, standard, most), most, unit: 'px', ...on });
/** A part of `side`, which the way is given for in pixels. */
export const part = (
  params: Params,
  name: LeverName,
  { side, standard, most = 1 }: { side: number; standard: number; most?: number },
  { from, way }: Track,
): Lever => ({
  name,
  value: lengthOf(params, name, standard, most),
  most,
  unit: 'part',
  from,
  way: { x: way.x * side, y: way.y * side },
});
/** `size`, that is a length when the shape says so and else a part of the side, as `cut` in form.ts has it. */
export const cutting = (
  params: Params,
  side: number,
  [standard, fixed, most = 0.5]: readonly [part: number, fixed: number, most?: number | undefined],
  on: Track,
): Lever =>
  params['fixedSize'] === 1
    ? length(params, 'size', [fixed, side * most], on)
    : part(params, 'size', { side, standard, most }, on);
