/** Forms of any size, turned or not, that may share edges and only touch each other, and where they are. */
import { array, constantFrom, integer, record } from 'fast-check';

import { turned, type Point } from '../../packages/core/src/canvas/geometry';
import { pathOfWay, type Way } from '../../packages/core/src/shapes/knots';
import {
  closed,
  ellipse,
  flattened,
  mapped,
  strokesOf,
  type Path,
} from '../../packages/core/src/shapes/path';

export type Form = {
  kind: 'box' | 'ellipse' | 'triangle';
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
};
const MIDDLE = { x: 100, y: 100 };

export function pathOf({ kind, x, y, width, height, angle }: Form): Path {
  const plain =
    kind === 'ellipse'
      ? ellipse(x, y, width, height)
      : kind === 'triangle'
        ? closed([x, y], [x + width, y + height / 2], [x, y + height])
        : closed([x, y], [x + width, y], [x + width, y + height], [x, y + height]);
  return mapped(plain, (point) => turned(point, MIDDLE, angle));
}
/** Worked out from the numbers of the form. */
export function isIn({ kind, x, y, width, height, angle }: Form, point: Point): boolean {
  const flat = turned(point, MIDDLE, -angle);
  // From -1 to 1 across the form
  const [across, down] = [((flat.x - x) / width) * 2 - 1, ((flat.y - y) / height) * 2 - 1];
  if (kind === 'ellipse') return across ** 2 + down ** 2 < 1;
  if (kind === 'triangle') return across > -1 && Math.abs(down) < (1 - across) / 2;
  return Math.abs(across) < 1 && Math.abs(down) < 1;
}
/** How often the rings go around the point, by the angle that each of their pieces is seen at. */
export function goesAround(rings: readonly (readonly Point[])[], { x, y }: Point): boolean {
  const angles = rings.flatMap((ring) =>
    ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length] ?? a;
      const [ax, ay, bx, by] = [a.x - x, a.y - y, b.x - x, b.y - y];
      return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    }),
  );
  return Math.abs(angles.reduce((sum, angle) => sum + angle, 0)) > Math.PI;
}
export const ringsOf = (way: Way | undefined): Point[][] =>
  way === undefined ? [] : strokesOf(pathOfWay(way)).map(flattened);

/** Curves are drawn as straight pieces here, so nothing is asked of a place that is closer to an edge. */
const NEAR = 1.2;
export const BESIDE = [0, 45, 90, 135, 180, 225, 270, 315].map((angle) =>
  turned({ x: NEAR, y: 0 }, { x: 0, y: 0 }, angle),
);

const side = integer({ min: 2, max: 18 }).map((n) => n * 10);
const start = integer({ min: 0, max: 10 }).map((n) => n * 10);
export const box = (x: number, y: number, width: number, height: number): Form => ({
  kind: 'box',
  x,
  y,
  width,
  height,
  angle: 0,
});

/** Two to four of them. */
export const someForms = array(
  record({
    kind: constantFrom<Form['kind']>('box', 'ellipse', 'triangle'),
    x: start,
    y: start,
    width: side,
    height: side,
    angle: constantFrom(0, 0, 0, 45, 90, 17),
  }),
  { minLength: 2, maxLength: 4 },
);

/** Goes to places all over the sheet. */
export function everywhere(look: (point: Point) => void): void {
  // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
  for (let x = -60.37; x < 290; x += 11.13)
    // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
    for (let y = -60.71; y < 290; y += 11.39) look({ x, y });
}
