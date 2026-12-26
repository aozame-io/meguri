/**
 * Making one form of several, for forms of any size, turned or not, that may share edges and only touch each other.
 *
 *   take any place of the sheet → it is in the result exactly when the rule says so of the forms that it lies in
 *   cut them into pieces → a place in one of them is in exactly one piece, which says what is in front there
 *   make one larger or smaller → a place is in it as it is nearer to the edge than that or not
 *
 * Whether a place lies in a form is worked out from the numbers of the form, and for the result by going around it.
 */
import { expect } from 'bun:test';

import { constantFrom, integer, record } from 'fast-check';

import type { Point } from '../../packages/core/src/canvas/geometry';
import { combined } from '../../packages/core/src/shapes/combine';
import { dividedForms } from '../../packages/core/src/shapes/dividing';
import { type Combine, COMBINES, wayOfPath } from '../../packages/core/src/shapes/knots';
import { nearest } from '../../packages/core/src/shapes/meeting';
import { curvesOf } from '../../packages/core/src/shapes/parting';
import { grownForm } from '../../packages/core/src/shapes/stroking';
import { oracle } from './oracle';
import {
  BESIDE,
  box,
  everywhere,
  goesAround,
  isIn,
  pathOf,
  ringsOf,
  someForms,
  type Form,
} from './sheetForms';

type Input = { forms: Form[]; how: Combine };

const RULES: Readonly<Record<Combine, (all: readonly boolean[]) => boolean>> = {
  unite: (all) => all.some(Boolean),
  subtract: ([first = false, ...others]) => first && !others.some(Boolean),
  intersect: (all) => all.every(Boolean),
  exclude: (all) => all.filter(Boolean).length % 2 === 1,
};
oracle<Input>({
  law: 'a place is in the one form that is made of several as the rule says of those',
  authority: 'docs/editor.md "Making one shape of several"',
  inputs: record({
    forms: someForms,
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
    everywhere(({ x, y }) => {
      const expected = says({ x, y });
      if (BESIDE.every((by) => says({ x: x + by.x, y: y + by.y }) === expected))
        expect({ x, y, isIn: goesAround(rings, { x, y }) }).toEqual({ x, y, isIn: expected });
    });
  },
});

oracle<Form[]>({
  law: 'a place in one of several forms is in exactly one of their pieces, that of the form in front there',
  authority: 'docs/editor.md "Making one shape of several": Cut into pieces',
  inputs: someForms,
  edges: [
    [box(0, 0, 100, 100), box(50, 50, 100, 100)],
    [box(0, 0, 100, 100), box(0, 0, 100, 100)],
    [box(20, 20, 20, 20), box(0, 0, 100, 100), box(0, 40, 200, 20)],
  ],
  async check(forms) {
    const cells = dividedForms(forms.map(pathOf)).map(({ way, top }) => ({
      rings: ringsOf(way),
      top,
    }));
    const front = (point: Point): number => forms.findLastIndex((form) => isIn(form, point));
    everywhere(({ x, y }) => {
      const expected = front({ x, y });
      // Beside an edge of any of them, also of one that lies behind
      const lies = (point: Point): string => forms.map((form) => isIn(form, point)).join(' ');
      if (!BESIDE.every((by) => lies({ x: x + by.x, y: y + by.y }) === lies({ x, y }))) return;
      const found = cells.filter(({ rings }) => goesAround(rings, { x, y }));
      expect({ x, y, tops: found.map(({ top }) => top) }).toEqual({
        x,
        y,
        tops: expected === -1 ? [] : [expected],
      });
    });
  },
});

oracle<{ form: Form; by: number }>({
  law: 'a form is larger or smaller by as much on every side',
  authority: 'docs/editor.md "Drawing with the pen": Grow and Shrink',
  inputs: record({
    form: someForms.map(([form]) => form ?? box(0, 0, 10, 10)),
    by: integer({ min: -30, max: 30 }),
  }),
  edges: [
    { form: box(0, 0, 20, 20), by: -10 },
    { form: { ...box(0, 0, 180, 20), kind: 'ellipse' }, by: -9 },
    { form: { ...box(0, 0, 180, 20), kind: 'triangle' }, by: 30 },
  ],
  async check({ form, by }) {
    const way = wayOfPath(pathOf(form));
    if (way === undefined) throw new Error('no way');
    const rings = ringsOf(grownForm(way, by));
    const curves = curvesOf(way);
    everywhere((point) => {
      const away = Math.min(...curves.map((curve) => nearest(curve, point).away));
      const beyond = isIn(form, point) ? -away : away;
      if (Math.abs(beyond - by) < 1.2) return;
      expect({ ...point, isIn: goesAround(rings, point) }).toEqual({ ...point, isIn: beyond < by });
    });
  },
});
