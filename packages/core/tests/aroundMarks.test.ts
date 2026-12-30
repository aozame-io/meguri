/** What is drawn around a shape: its line where that is not the usual one, its shadows, and the room that they need. */
import { describe, expect, test } from 'bun:test';

import type { Mark } from '../src/canvas/marks';
import { borderMarks } from '../src/draw/borderMarks';
import { blurredWhole, withEffects } from '../src/draw/effectMarks';
import { shadowMarks, withShadow } from '../src/draw/shadow';
import { EFFECTS, type Effect } from '../src/effects';
import { LOOK, type Look } from '../src/model';
import { box, type Radii } from '../src/shapes/form';
import { pathText } from '../src/shapes/path';
import { thingId } from './ids';

const size = { width: 200, height: 100 };
const look = (change: Partial<Look>): Look => ({
  ...LOOK,
  stroke: '#112233',
  strokeWidth: 1,
  dash: [],
  ...change,
});
const FORM = pathText(box(200, 100));
const SHARP: Radii = [0, 0, 0, 0];

describe('a line with a width for each side', () => {
  const sides = { top: 2, right: 4, bottom: 6, left: 8 };
  const around = (change: Partial<Look>, radii = SHARP): Mark[] =>
    borderMarks({ form: [], d: FORM, size, radii }, look(change)) ?? [];
  /** What lies between two forms, with a curve of no length at each sharp corner left out. */
  const forms = (marks: readonly Mark[]): string[] =>
    marks.map(({ attrs }) =>
      String(attrs['d']).replaceAll(/(?<to>\S+ \S+)C(?:\k<to> ){2}\k<to>/gu, '$<to>'),
    );
  test('lies within the edge, outside of it, or half on each side', () => {
    const edge = 'M0 0L200 0L200 100L0 100L0 0Z';
    const at = (place?: 'inside' | 'outside'): string | undefined =>
      forms(around({ border: { place, sides } }))[0];
    expect(at('inside')).toBe(`${edge}M8 2L196 2L196 94L8 94L8 2Z`);
    expect(at('outside')).toBe(`M-8 -2L204 -2L204 106L-8 106L-8 -2Z${edge}`);
    expect(at()).toBe('M-4 -1L202 -1L202 103L-4 103L-4 -1ZM4 1L198 1L198 97L4 97L4 1Z');
  });
  test('goes around the corners: with a larger radius outside, and a smaller one inside', () => {
    const [ring] = around(
      { border: { sides: { top: 4, right: 4, bottom: 4, left: 4 } } },
      [10, 20, 0, 1],
    );
    expect(ring?.attrs['d']).toBe(
      [
        // 12, 22, none and 3, two pixels out
        'M10 -2L180 -2C192.15 -2 202 7.85 202 20L202 102C202 102 202 102 202 102',
        'L1 102C-0.66 102 -2 100.66 -2 99L-2 10C-2 3.37 3.37 -2 10 -2Z',
        // 8, 18, none and none, two pixels in
        'M10 2L180 2C189.94 2 198 10.06 198 20L198 98C198 98 198 98 198 98',
        'L2 98C2 98 2 98 2 98L2 10C2 5.58 5.58 2 10 2Z',
      ].join(''),
    );
    expect(ring?.attrs).toMatchObject({ fill: '#112233', 'fill-rule': 'evenodd' });
  });
  test('fills a shape that has no room for more', () => {
    const wide = { top: 60, right: 0, bottom: 60, left: 0 };
    expect(forms(around({ border: { place: 'inside', sides: wide } }))).toEqual([
      'M0 0L200 0L200 100L0 100L0 0Z',
    ]);
  });
  test('has its dashes on each side by itself, in the middle of where the line lies', () => {
    const dashed = (place?: 'inside' | 'outside'): Mark[] =>
      around({ dash: [3, 3], border: { place, sides } });
    expect(forms(dashed('inside'))).toEqual([
      'M0 1L200 1',
      'M198 0L198 100',
      'M200 97L0 97',
      'M4 100L4 0',
    ]);
    expect(forms(dashed('outside'))).toEqual([
      'M0 -1L200 -1',
      'M202 0L202 100',
      'M200 103L0 103',
      'M-4 100L-4 0',
    ]);
    expect(forms(dashed())[1]).toBe('M200 0L200 100');
    expect(dashed().map(({ attrs }) => attrs['stroke-width'])).toEqual([2, 4, 6, 8]);
  });
});
test('a line can only be on one side of an edge that is closed, and that has a line', () => {
  const at = (d: string, change: Partial<Look>): Mark[] | undefined =>
    borderMarks(
      { form: [], d, size, radii: undefined },
      look({ border: { place: 'inside' }, ...change }),
    );
  expect(at(FORM, {})).toHaveLength(2);
  expect(at('M0 0L200 0', {})).toBeUndefined();
  expect(at(FORM, { strokeWidth: 0 })).toBeUndefined();
  expect(at(FORM, { stroke: undefined })).toBeUndefined();
  expect(at(FORM, { border: { join: 'miter' } })).toBeUndefined();
});

/** All marks in there, with those within others. */
const all = (marks: readonly (Mark | string)[]): Mark[] =>
  marks.flatMap((one) => (typeof one === 'string' ? [] : [one, ...all(one.children)]));
const numbersOf = (d: unknown): number[] =>
  [...String(d).matchAll(/-?[\d.]+/gu)].map(([number]) => Number(number));
const shade = { color: '#445566', opacity: 0.5, x: 0, y: 0, blur: 0 } as const;
const cast = (change: Partial<Effect>): Mark[] =>
  withEffects(
    { marks: [], form: box(200, 100), size, casts: true },
    look({ effects: [{ ...EFFECTS.shadow, ...shade, ...change }] }),
  );
const formOf = (marks: readonly Mark[]): Mark | undefined =>
  all(marks).find(({ tag, attrs }) => tag === 'path' && attrs['fill'] === shade.color);

describe('a shadow', () => {
  test('lies beside the shape, and is larger or smaller than it', () => {
    const at = (change: Partial<Effect>): unknown => formOf(cast(change))?.attrs['d'];
    expect(at({ x: 5, y: -7 })).toBe('M5 -7L205 -7L205 93L5 93Z');
    // A smaller one is smaller on each side
    expect(at({ x: 5, spread: -10 })).toBe('M15 10L195 10L195 90L15 90Z');
    expect(at({ spread: -60 })).toBe('M60 50L140 50L140 50L60 50Z');
    // A larger one has a line around it, half of which lies outside
    expect(formOf(cast({ spread: 10 }))?.attrs).toMatchObject({
      d: FORM,
      stroke: shade.color,
      'stroke-width': 20,
    });
    expect(formOf(cast({}))?.attrs['stroke']).toBeUndefined();
  });
  test('inside of a shape leaves a hole, which a thicker one makes smaller', () => {
    const hole = (change: Partial<Effect>): number[] =>
      numbersOf(formOf(cast({ as: 'inner', ...change }))?.attrs['d']).slice(-8);
    expect(hole({ x: 5, y: 7 })).toEqual([5, 7, 205, 7, 205, 107, 5, 107]);
    expect(hole({ spread: 10 })).toEqual([10, 10, 190, 10, 190, 90, 10, 90]);
    expect(hole({ spread: -10 })).toEqual([-10, -10, 210, -10, 210, 110, -10, 110]);
  });

  /** From where a blur ends to the edge of its room, on the side where that is nearest. Less than 0: it is cut off. */
  const spare = (marks: readonly Mark[], reach: { x: number; y: number; by: number }): number => {
    const filter = all(marks).find(({ tag }) => tag === 'filter');
    const [x = 0, y = 0, width = 0, height = 0] = ['x', 'y', 'width', 'height'].map((name) =>
      Number(filter?.attrs[name]),
    );
    return Math.min(
      reach.x - reach.by - x,
      reach.y - reach.by - y,
      x + width - (size.width + reach.x + reach.by),
      y + height - (size.height + reach.y + reach.by),
    );
  };
  // After one and a half times its length nothing is seen of a blur
  const places = [
    { x: 0, y: 0 },
    { x: 30, y: 4 },
    { x: -4, y: -30 },
  ];
  test('has room for all of its blur, and not much more', () => {
    places.forEach(({ x, y }) => {
      [0, 25].forEach((spread) => {
        const room = spare(cast({ x, y, blur: 20, spread }), { x, y, by: spread + 30 });
        expect(room).toBeGreaterThanOrEqual(0);
        expect(room).toBeLessThan(100);
      });
      const usual = look({ shade: { ...shade, x, y, blur: 20 } });
      // The usual one is moved with its filter
      const own = spare(shadowMarks(usual, FORM, { x: 0, y: 0, ...size }), { x: 0, y: 0, by: 30 });
      expect(own).toBeGreaterThanOrEqual(0);
      expect(own).toBeLessThan(20);
      const picture = spare(withShadow([], usual, size), { x, y, by: 30 });
      expect(picture).toBeGreaterThanOrEqual(0);
      expect(picture).toBeLessThan(20);
    });
  });
  test('inside comes from all around, also where it is moved and blurred', () => {
    places.forEach(({ x, y }) => {
      const inner = cast({ as: 'inner', x, y, blur: 20, spread: 5 });
      const [left = 0, top = 0, ...others] = numbersOf(formOf(inner)?.attrs['d']);
      // The corner across from the first one
      const [right = 0, bottom = 0] = others.slice(2);
      // What is not painted out there would be seen as light at the edge
      expect(Math.max(left, top)).toBeLessThanOrEqual(-30);
      expect(Math.min(right - 200, bottom - 100)).toBeGreaterThanOrEqual(30);
      expect(spare(inner, { x: 0, y: 0, by: 30 })).toBeGreaterThanOrEqual(0);
    });
  });
  test('is blurred by half of what it says, as in CSS', () => {
    const blurs = [
      cast({ blur: 20 }),
      shadowMarks(look({ shade: { ...shade, blur: 20 } }), FORM, { x: 0, y: 0, ...size }),
      withShadow([], look({ shade: { ...shade, blur: 20 } }), size),
    ].map((marks) => all(marks).find(({ attrs }) => attrs['stdDeviation'] !== undefined));
    expect(blurs.map((one) => one?.attrs['stdDeviation'])).toEqual([10, 10, 10]);
    expect(all(cast({})).some(({ tag }) => tag === 'filter')).toBe(false);
  });
});

test('a shape that is blurred as a whole has room for its blur, its line and its shadow', () => {
  const marks = [formOf(cast({}))].flatMap((one) => one ?? []);
  expect(blurredWhole(marks, { id: thingId('a'), look: look({}) }, size)).toBe(marks);
  const effects = [
    { ...EFFECTS.blur, blur: 20 },
    { ...EFFECTS.shadow, x: 300, blur: 40 },
  ];
  const [filter] = blurredWhole(
    marks,
    { id: thingId('a'), look: look({ effects, strokeWidth: 10 }) },
    size,
  );
  // The shadow ends at 360, and is blurred by 30 more
  expect(Number(filter?.attrs['x'])).toBeLessThanOrEqual(-390);
  expect(Number(filter?.attrs['width'])).toBeGreaterThanOrEqual(200 + 2 * 390);
  expect(Number(filter?.attrs['height'])).toBeGreaterThanOrEqual(100 + 2 * 390);
});
