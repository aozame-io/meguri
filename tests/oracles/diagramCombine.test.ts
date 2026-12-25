/**
 * Making one form of several, for forms of any size, turned or not, that may share edges and only touch each other.
 *
 *   take any place of the sheet → it is in the result exactly when the rule says so of the forms that it lies in
 *
 * Whether a place lies in a form is worked out from the numbers of the form, and for the result by going around it.
 */
import { expect } from 'bun:test';

import { array, constantFrom, integer, record } from 'fast-check';

import { turned, type Point } from '../../packages/core/src/canvas/geometry';
import { COMBINES, combined, type Combine } from '../../packages/core/src/shapes/combine';
import { pathOfWay, type Way } from '../../packages/core/src/shapes/knots';
import {
  closed,
  ellipse,
  flattened,
  mapped,
  strokesOf,
  type Path,
} from '../../packages/core/src/shapes/path';
import { oracle } from './oracle';

type Form = {
  kind: 'box' | 'ellipse' | 'triangle';
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
};
type Input = { forms: Form[]; how: Combine };
const MIDDLE = { x: 100, y: 100 };

function pathOf({ kind, x, y, width, height, angle }: Form): Path {
  const plain =
    kind === 'ellipse'
      ? ellipse(x, y, width, height)
      : kind === 'triangle'
        ? closed([x, y], [x + width, y + height / 2], [x, y + height])
        : closed([x, y], [x + width, y], [x + width, y + height], [x, y + height]);
  return mapped(plain, (point) => turned(point, MIDDLE, angle));
}
function isIn({ kind, x, y, width, height, angle }: Form, point: Point): boolean {
  const flat = turned(point, MIDDLE, -angle);
  // From -1 to 1 across the form
  const [across, down] = [((flat.x - x) / width) * 2 - 1, ((flat.y - y) / height) * 2 - 1];
  if (kind === 'ellipse') return across ** 2 + down ** 2 < 1;
  if (kind === 'triangle') return across > -1 && Math.abs(down) < (1 - across) / 2;
  return Math.abs(across) < 1 && Math.abs(down) < 1;
}
/** How often the rings go around the point, by the angle that each of their pieces is seen at. */
function goesAround(rings: readonly (readonly Point[])[], { x, y }: Point): boolean {
  const angles = rings.flatMap((ring) =>
    ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length] ?? a;
      const [ax, ay, bx, by] = [a.x - x, a.y - y, b.x - x, b.y - y];
      return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    }),
  );
  return Math.abs(angles.reduce((sum, angle) => sum + angle, 0)) > Math.PI;
}
const ringsOf = (way: Way | undefined): Point[][] =>
  way === undefined ? [] : strokesOf(pathOfWay(way)).map(flattened);

const RULES: Readonly<Record<Combine, (all: readonly boolean[]) => boolean>> = {
  unite: (all) => all.some(Boolean),
  subtract: ([first = false, ...others]) => first && !others.some(Boolean),
  intersect: (all) => all.every(Boolean),
  exclude: (all) => all.filter(Boolean).length % 2 === 1,
};
/** Curves are drawn as straight pieces here, so nothing is asked of a place that is closer to an edge. */
const NEAR = 1.2;
const BESIDE = [0, 45, 90, 135, 180, 225, 270, 315].map((angle) =>
  turned({ x: NEAR, y: 0 }, { x: 0, y: 0 }, angle),
);

const side = integer({ min: 2, max: 18 }).map((n) => n * 10);
const start = integer({ min: 0, max: 10 }).map((n) => n * 10);
const box = (x: number, y: number, width: number, height: number): Form => ({
  kind: 'box',
  x,
  y,
  width,
  height,
  angle: 0,
});

oracle<Input>({
  law: 'a place is in the one form that is made of several as the rule says of those',
  authority: 'docs/editor.md "Making one shape of several"',
  inputs: record({
    forms: array(
      record({
        kind: constantFrom<Form['kind']>('box', 'ellipse', 'triangle'),
        x: start,
        y: start,
        width: side,
        height: side,
        angle: constantFrom(0, 0, 0, 45, 90, 17),
      }),
      { minLength: 2, maxLength: 4 },
    ),
    how: constantFrom(...COMBINES),
  }),
  edges: [
    { forms: [box(0, 0, 50, 40), box(50, 0, 50, 40)], how: 'unite' },
    { forms: [box(0, 0, 50, 40), box(0, 0, 50, 40)], how: 'exclude' },
    // The edge of a box touches the ellipse where that turns
    {
      forms: [
        { ...box(20, 0, 150, 20), kind: 'ellipse' },
        box(0, 0, 100, 20),
        { ...box(80, 10, 20, 20), angle: 45 },
        box(20, 0, 180, 20),
      ],
      how: 'intersect',
    },
  ],
  async check({ forms, how }) {
    const rings = ringsOf(combined(forms.map(pathOf), how));
    const says = (point: Point): boolean => RULES[how](forms.map((form) => isIn(form, point)));
    // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
    for (let x = -60.37; x < 290; x += 11.13)
      // oxlint-disable-next-line no-restricted-syntax -- a grid of points over the whole form
      for (let y = -60.71; y < 290; y += 11.39) {
        const expected = says({ x, y });
        if (BESIDE.every((by) => says({ x: x + by.x, y: y + by.y }) === expected))
          expect({ x, y, isIn: goesAround(rings, { x, y }) }).toEqual({ x, y, isIn: expected });
      }
  },
});
