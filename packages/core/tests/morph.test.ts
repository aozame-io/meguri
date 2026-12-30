/** One screen becomes another: what is on both moves, and the rest fades. */
import { describe, expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { LOOK, plain, TEXT_LOOK, type Shape } from '../src/model';
import { GROUND } from '../src/play/pairing';
import { thingId } from './ids';
import { laid, says, way } from './morphSamples';

describe('the same things', () => {
  test('have the same name, the same text or the same component', () => {
    const { pairs } = way([
      says('a', [20, 20], 'Tea', { name: 'title' }),
      says('b', [20, 60], 'Buy'),
      says('c', [20, 100], 'Green', { copyOf: thingId('card') }),
      says('d', [20, 140], 'Only here'),
      says('A', [420, 20], 'Coffee', { name: 'title' }),
      says('B', [420, 60], 'Buy'),
      says('C', [420, 100], 'Black', { copyOf: thingId('card') }),
      says('D', [420, 140], 'Only there'),
    ]);
    expect(pairs).toEqual({
      last: thingId('first'),
      A: thingId('a'),
      B: thingId('b'),
      C: thingId('c'),
    });
  });
  test('of several, the first goes with the first', () => {
    const { pairs } = way([
      says('a', [20, 20], 'Buy'),
      says('b', [20, 60], 'Buy'),
      says('A', [420, 20], 'Buy'),
      says('B', [420, 60], 'Buy'),
      says('C', [420, 90], 'Buy'),
    ]);
    expect(pairs).toEqual({
      last: thingId('first'),
      A: thingId('a'),
      B: thingId('b'),
    });
  });
  test('without a name and a text, their form counts', () => {
    const { pairs } = way([
      says('a', [20, 20], ''),
      says('b', [20, 60], '', { shape: 'ellipse' }),
      says('A', [420, 20], '', { shape: 'ellipse' }),
      says('B', [420, 60], 'Now with a text'),
    ]);
    expect(pairs).toEqual({ last: thingId('first'), A: thingId('b') });
  });
  test('a name goes before a text', () => {
    const { pairs } = way([
      says('a', [20, 20], 'Tea'),
      says('b', [20, 60], 'Milk', { name: 'drink' }),
      says('A', [420, 20], 'Tea', { name: 'drink' }),
    ]);
    expect(pairs).toEqual({ last: thingId('first'), A: thingId('b') });
  });
});

describe('on the way', () => {
  const moving = (from: Partial<Shape>, to: Partial<Shape>) =>
    way([says('a', [20, 20], 'Tea', from), says('A', [420, 20], 'Tea', to)]);
  test('one goes to its new place and size, seen from the corner of its screen', () => {
    const { boxAt } = moving({}, { box: { x: 500, y: 220, width: 40, height: 50 } });
    expect(boxAt('A', 0)).toEqual({ x: 20, y: 20, width: 80, height: 30 });
    expect(boxAt('A', 0.5)).toEqual({ x: 60, y: 120, width: 60, height: 40 });
    expect(boxAt('A', 1)).toEqual({ x: 100, y: 220, width: 40, height: 50 });
  });
  test('it turns, and its colors, its line and its text change bit by bit', () => {
    const { shapeAt } = moving(
      {
        look: { ...LOOK, fill: '#000000', strokeWidth: 1 },
        textLook: { ...TEXT_LOOK, size: 10, color: '#ff0000' },
      },
      {
        rotation: 90,
        box: { x: 420, y: 120, width: 80, height: 30 },
        look: { ...LOOK, fill: '#ffffff', strokeWidth: 5, opacity: 0.5 },
        textLook: { ...TEXT_LOOK, size: 20, color: '#0000ff' },
      },
    );
    const half = shapeAt('A', 0.5);
    expect(half.rotation).toBe(45);
    expect(half.look).toMatchObject({ fill: '#808080', strokeWidth: 3, opacity: 0.75 });
    expect(half.textLook).toMatchObject({ size: 15, color: '#800080' });
    expect(shapeAt('A', 1).look).toMatchObject({ fill: '#ffffff', strokeWidth: 5, opacity: 0.5 });
  });
  test('the numbers of its form change too', () => {
    const { shapeAt } = moving({ params: { arcSize: 10 } }, { params: { arcSize: 30 } });
    expect(shapeAt('A', 0.25).params).toEqual({ arcSize: 15 });
  });
  test('a spring goes too far, but nothing gets smaller than nothing', () => {
    const { shapeAt } = moving(
      { look: { ...LOOK, strokeWidth: 1, fill: '#000000' } },
      {
        box: { x: 420, y: 20, width: 0, height: 0 },
        look: { ...LOOK, strokeWidth: 0, fill: '#ffffff' },
      },
    );
    const far = shapeAt('A', 1.2);
    expect(far.box).toMatchObject({ width: 0, height: 0 });
    expect(far.look).toMatchObject({ strokeWidth: 0, opacity: 1, fill: '#ffffff' });
  });
  test('what is on one screen only comes and goes', () => {
    const { shapeAt, idsAt } = way([says('a', [20, 20], 'Old'), says('A', [420, 20], 'New')]);
    expect(idsAt(0.5)).toEqual([GROUND, 'last', 'was a', 'A']);
    expect([0, 0.25, 1].map((at) => shapeAt('was a', at).look.opacity)).toEqual([1, 0.75, 0]);
    expect([0, 0.25, 1].map((at) => shapeAt('A', at).look.opacity)).toEqual([0, 0.25, 1]);
  });
  test('another text fades on a body that stays', () => {
    const { shapeAt } = way([
      says('a', [20, 20], 'One', { name: 'count' }),
      says('A', [420, 120], 'Two', { name: 'count' }),
    ]);
    const [body, old, next] = ['A', 'was a', 'says A'].map((id) => shapeAt(id, 0.25));
    expect(body).toMatchObject({ look: { opacity: 1 }, textLook: { unseen: true } });
    expect([old, next].map((one) => [plain(one?.text ?? []), one?.look.opacity])).toEqual([
      ['One', 0.75],
      ['Two', 0.25],
    ]);
    expect([old, next].map((one) => one?.box)).toEqual([body?.box, body?.box]);
  });
  test('another form fades into the first one, in the same place', () => {
    const { shapeAt } = moving(
      {},
      { shape: 'ellipse', box: { x: 420, y: 120, width: 80, height: 30 } },
    );
    expect(shapeAt('was a', 0.5)).toMatchObject({
      shape: 'rectangle',
      look: { opacity: 1 },
      box: { y: 70 },
    });
    expect(shapeAt('A', 0.5)).toMatchObject({
      shape: 'ellipse',
      look: { opacity: 0.5 },
      box: { y: 70 },
    });
    expect(shapeAt('was a', 1).look.opacity).toBe(0);
  });
  test('no color becomes one by fading', () => {
    const { idsAt } = moving({ look: { ...LOOK, fill: undefined } }, {});
    expect(idsAt(0.5)).toContain('was a');
  });
});

test('at its ends, the way looks as the screens do', () => {
  const things = [
    says('a', [20, 20], 'Tea', { look: { ...LOOK, fill: '#ddeeff' } }),
    says('b', [20, 200], 'Milk'),
    says('A', [500, 90], 'Tea'),
    says('C', [420, 300], 'Sugar', { shape: 'ellipse' }),
  ];
  const { at } = way(things);
  const last = laid(at(1)).order.flatMap((thing) =>
    thing.kind === 'shape' && thing.look.opacity > 0
      ? [[thing.id, thing.box, thing.look.fill]]
      : [],
  );
  expect(last).toEqual([
    [sure(Color, 'last'), { x: 0, y: 0, width: 200, height: 400 }, '#ffffff'],
    [sure(Color, 'A'), { x: 100, y: 90, width: 80, height: 30 }, '#ffffff'],
    [sure(Color, 'C'), { x: 20, y: 300, width: 80, height: 30 }, '#ffffff'],
  ]);
});
