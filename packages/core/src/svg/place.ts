/** What the parts of an SVG are drawn with, one after the other. */
import { middle, type Box } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { XmlElement } from '../file/xml';
import type { Shape } from '../model';
import { lengthOf, type Blends } from './looks';
import { putBy, turnIn, type Matrix } from './matrix';
import type { Sheet, Values } from './rules';

export type Drawing = {
  readonly byId: ReadonlyMap<string, XmlElement>;
  readonly blends: Blends;
  readonly sheet: Sheet;
  readonly shapes: Shape[];
  /** How many elements may still be looked at. */
  left: number;
};
/** Where something is drawn, and what it has from what it lies in. */
export type Place = {
  readonly matrix: Matrix;
  readonly values: Values;
  readonly opacity: number;
  readonly depth: number;
};

export const sizeIn = (said: Values, name: string): number => lengthOf(said[name]) ?? 0;

/** A box as a shape of its own, where it stays one. */
export function boxed(box: Box, matrix: Matrix): { box: Box; rotation: number } | undefined {
  const turn = turnIn(matrix);
  if (turn === undefined || box.width <= 0 || box.height <= 0) return undefined;
  const [width, height] = [box.width * turn.x, box.height * turn.y];
  const center = putBy(matrix)(middle(box));
  return {
    box: { x: center.x - width / 2, y: center.y - height / 2, width, height },
    rotation: tidy((turn.angle + 360) % 360),
  };
}
