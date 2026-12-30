/** One screen becomes another: what lies in frames, and the lines between things. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import type { Line, Shape } from '../src/model';
import { thingId } from './ids';
import { says, way } from './morphSamples';
import { line } from './playSamples';

describe('what lies in something', () => {
  const frame = (id: string, x: number, y: number): Shape => ({
    ...says(id, [x, y], ''),
    name: 'card',
    container: true,
  });
  const within = (id: string, parent: ThingId, [x, y]: readonly [number, number]): Shape =>
    says(id, [0, 0], 'Tea', { parent, box: { x, y, width: 20, height: 10 } });
  test('goes along with that', () => {
    const { boxAt } = way([
      frame('a', 20, 20),
      within('b', thingId('a'), [5, 5]),
      frame('A', 420, 220),
      within('B', thingId('A'), [25, 5]),
    ]);
    expect(boxAt('B', 0)).toMatchObject({ x: 25, y: 25 });
    expect(boxAt('B', 0.5)).toMatchObject({ x: 35, y: 125 });
    expect(boxAt('B', 1)).toMatchObject({ x: 45, y: 225 });
  });
  test('keeps to its way when it lay beside that before', () => {
    const { boxAt } = way([
      frame('a', 20, 20),
      says('b', [100, 300], 'Tea', { box: { x: 100, y: 300, width: 20, height: 10 } }),
      frame('A', 420, 220),
      within('B', thingId('A'), [30, 10]),
    ]);
    expect(boxAt('B', 0)).toMatchObject({ x: 100, y: 300 });
    expect(boxAt('B', 0.5)).toMatchObject({ x: 75, y: 265 });
    expect(boxAt('B', 1)).toMatchObject({ x: 50, y: 230 });
  });
  test('and is only on the first screen, goes with it and fades', () => {
    const { boxAt, shapeAt } = way([
      frame('a', 20, 20),
      within('b', thingId('a'), [5, 5]),
      frame('A', 420, 220),
    ]);
    expect(shapeAt('was b', 0.5)).toMatchObject({ parent: 'A', look: { opacity: 0.5 } });
    expect(boxAt('was b', 0.5)).toMatchObject({ x: 25, y: 125 });
  });
  test('begins where it was scrolled to', () => {
    const list = (id: string, x: number): Shape => ({
      ...frame(id, x, 20),
      clips: true,
      scrolls: 'down',
    });
    const { boxAt } = way(
      [
        list('a', 20),
        within('b', thingId('a'), [5, 45]),
        list('A', 420),
        within('B', thingId('A'), [5, 5]),
      ],
      { scrolled: { a: { x: 0, y: 30 } } },
    );
    expect(boxAt('B', 0)).toMatchObject({ x: 25, y: 35 });
    expect(boxAt('B', 1)).toMatchObject({ x: 25, y: 25 });
  });
});

describe('a line', () => {
  const joined = (more: Partial<Line> = {}, other: Partial<Line> = {}) =>
    way([
      says('a', [20, 20], 'Tea'),
      says('b', [20, 200], 'Milk'),
      line('a', 'b', { via: [{ x: 10, y: 100 }], ...more }),
      says('A', [420, 20], 'Tea'),
      says('B', [420, 300], 'Milk'),
      line('A', 'B', { via: [{ x: 430, y: 120 }], ...other }),
    ]);
  test('between the same things bends to its new way', () => {
    const { lineAt, idsAt } = joined();
    expect(lineAt('A-B', 0.5)).toMatchObject({
      from: { thing: 'A' },
      to: { thing: 'B' },
      via: [{ x: 20, y: 110 }],
    });
    expect(idsAt(0.5)).not.toContain('was a-b');
  });
  test('of another kind fades, and stays at what moves', () => {
    const { lineAt } = joined({ curved: true });
    expect(lineAt('was a-b', 0.25)).toMatchObject({
      from: { thing: 'A' },
      to: { thing: 'B' },
      look: { opacity: 0.75 },
    });
    expect(lineAt('A-B', 0.25)?.look.opacity).toBe(0.25);
  });
  test('that is gone ends at what is gone', () => {
    const { lineAt } = way([
      says('a', [20, 20], 'Tea'),
      says('b', [20, 200], 'Milk'),
      line('a', 'b'),
      says('A', [420, 20], 'Tea'),
    ]);
    expect(lineAt('was a-b', 0.5)).toMatchObject({ from: { thing: 'A' }, to: { thing: 'was b' } });
  });
});
