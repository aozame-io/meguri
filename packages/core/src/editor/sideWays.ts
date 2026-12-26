/** Which way each side of a shape looks. */
import type { Point } from '../canvas/geometry';
import type { Side } from './edits';

export const WAYS: Readonly<Record<Side, Point>> = {
  n: { x: 0, y: -1 },
  e: { x: 1, y: 0 },
  s: { x: 0, y: 1 },
  w: { x: -1, y: 0 },
};
