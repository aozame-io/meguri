/** Everything that can be edited comes back from a PowerPoint file that was written here. */
import { describe, expect, test } from 'bun:test';

import { assert, constantFrom, integer, property, record, string } from 'fast-check';

import { endAt, endOn, plain, type Line, type Shape } from '../src/model';
import { familyOf, placeOf } from '../src/shapes/place';
import { called, named, pageAgain } from './deckAgain';
import { thingId } from './ids';
import { box, line, PIXEL } from './pptxDeck';

async function shapeAgain(more: Partial<Shape>): Promise<Shape> {
  const page = await pageAgain((layer) => [called('it', layer, more)]);
  return named(page, 'it', 'shape');
}
const { look: LOOK, textLook: TEXT } = box(thingId('it'), '');

describe('shapes', () => {
  test.each(['rectangle', 'ellipse', 'rhombus'])('%s', async (shape) => {
    expect(await shapeAgain({ shape, rotation: 30 })).toMatchObject({
      shape,
      rotation: 30,
      box: { x: 100, y: 50, width: 200, height: 100 },
    });
  });
  test('keep their colors, lines, corners and shadow', async () => {
    const look = {
      ...LOOK,
      fill: '#aabbcc',
      stroke: '#112233',
      strokeWidth: 3,
      dash: [4, 3],
      rounded: true,
      shadow: true,
      fade: { fill: 0.5 },
    } as const;
    expect(await shapeAgain({ look, params: { arcSize: 20 } })).toMatchObject({
      params: { arcSize: 20 },
      look: {
        fill: '#aabbcc',
        stroke: '#112233',
        strokeWidth: 3,
        dash: [4, 3],
        rounded: true,
        shadow: true,
        fade: { fill: 0.5 },
      },
    });
  });
  test('keep both colors of a gradient', async () => {
    const look = { ...LOOK, fill: '#ff0000', gradient: '#0000ff', gradientTo: 'east' } as const;
    expect(await shapeAgain({ look })).toMatchObject({
      look: { fill: '#ff0000', gradient: '#0000ff', gradientTo: 'east' },
    });
  });
  test('keep their name, description and address', async () => {
    expect(await shapeAgain({ tooltip: 'About it', link: 'https://example.com/' })).toMatchObject({
      name: 'it',
      tooltip: 'About it',
      link: 'https://example.com/',
    });
  });
  test('pictures keep the part that is seen', async () => {
    const crop = { left: 0.1, top: 0.2, right: 0, bottom: 0.25 };
    const image = PIXEL(40, 20);
    expect(
      await shapeAgain({
        shape: 'image',
        image,
        fit: 'stretch',
        crop,
        look: { ...LOOK, fill: undefined, stroke: undefined },
      }),
    ).toMatchObject({
      shape: 'image',
      image,
      crop,
    });
  });
  test('groups keep what is in them, where it is', async () => {
    const inner = { box: { x: 20, y: 10, width: 60, height: 30 } };
    const page = await pageAgain((layer) => [
      called('all', layer, { shape: 'group' }),
      called('in', 'all', { ...inner, rotation: 90 }),
      called('other', 'all', { box: { x: 90, y: 10, width: 110, height: 90 } }),
    ]);
    const [group, one] = [named(page, 'all', 'shape'), named(page, 'in', 'shape')];
    expect(group.shape).toBe('group');
    expect(one.rotation).toBe(90);
    expect(placeOf(familyOf(page.things), one).box).toMatchObject({
      x: 120,
      y: 60,
      width: 60,
      height: 30,
    });
  });
});

describe('texts', () => {
  test('keep the looks of their parts, their lists and lines', async () => {
    const text = [
      { text: 'Plan ' },
      { text: 'now', bold: true, color: '#ff0000' },
      { text: '\n' },
      { text: 'one\n', list: 'dot' },
      { text: 'two\n', list: 'dot', depth: 1 },
      { text: 'three', list: 'number' },
    ] as const;
    const page = await pageAgain((layer) => [called('it', layer, { text })]);
    const back = page.things.find((thing) => plain(thing.text).startsWith('Plan'));
    expect(plain(back?.text ?? [])).toBe('Plan now\none\ntwo\nthree');
    expect(back?.text.find((run) => run.text.trim() === 'now')).toMatchObject({
      bold: true,
      color: '#ff0000',
    });
    const lists = ['one', 'two', 'three'].map((said) => {
      const run = back?.text.find((one) => one.text.startsWith(said));
      return [run?.list, run?.depth ?? 0];
    });
    expect(lists).toEqual([
      ['dot', 0],
      ['dot', 1],
      ['number', 0],
    ]);
  });
  test('keep how the whole of them looks', async () => {
    const said = {
      size: 30,
      family: 'Georgia',
      color: '#123456',
      italic: true,
      underline: true,
      align: 'right',
      valign: 'bottom',
      lineHeight: 1.5,
      inset: { top: 1, right: 2, bottom: 3, left: 4 },
    } as const;
    const shape = await shapeAgain({ text: [{ text: 'it' }], textLook: { ...TEXT, ...said } });
    expect(shape.textLook).toMatchObject(said);
  });
});

describe('lines', () => {
  const between = (more: Partial<Line>) =>
    pageAgain((layer) => [
      called('a', layer, { box: { x: 0, y: 0, width: 100, height: 40 } }),
      called('b', layer, { box: { x: 300, y: 100, width: 100, height: 40 } }),
      line(thingId('l'), layer, {
        from: endAt(thingId('a'), { x: 1, y: 0.5 }),
        to: endAt(thingId('b'), { x: 0.5, y: 0 }),
        ...more,
      }),
    ]);
  test.each(['straight', 'orthogonal'] as const)('%s ones stay tied', async (route) => {
    const page = await between({ route });
    const [a, b, l] = [
      named(page, 'a', 'shape'),
      named(page, 'b', 'shape'),
      named(page, 'l', 'line'),
    ];
    expect([l.from.thing, l.to.thing]).toEqual([a.id, b.id]);
    expect(l.route).toBe(route);
    expect(l.via).toEqual([]);
  });
  test('keep their signs', async () => {
    const page = await between({
      start: { head: 'diamond', size: 8, filled: true },
      end: { head: 'classic', size: 6, filled: true },
    });
    const { start, end } = named(page, 'l', 'line');
    expect([start.head, end.head]).toEqual(['diamond', 'classic']);
  });
  test('that are tied to nothing end where they did', async () => {
    const page = await pageAgain((layer) => [
      line(thingId('l'), layer, {
        from: endOn({ x: 300, y: 10 }),
        to: endOn({ x: 20, y: 200 }),
      }),
    ]);
    const { from, to } = named(page, 'l', 'line');
    expect([from.point, to.point]).toEqual([
      { x: 300, y: 10 },
      { x: 20, y: 200 },
    ]);
  });
});

test('any text at any place comes back as it was', async () => {
  const letters = string({ unit: 'grapheme', maxLength: 30 }).filter(
    // What the format has no place for, and blanks at which texts are cut
    (text) => text.trim() !== '' && !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\uFFFE\uFFFF]/u.test(text),
  );
  await assert(
    property(
      letters,
      record({
        x: integer({ min: -500, max: 1500 }),
        y: integer({ min: -500, max: 1500 }),
        width: integer({ min: 1, max: 900 }),
        height: integer({ min: 1, max: 900 }),
      }),
      integer({ min: 0, max: 359 }),
      constantFrom('rectangle', 'ellipse', 'rhombus'),
      async (text, place, rotation, shape) => {
        const page = await pageAgain((layer) => [
          called('it', layer, { text: [{ text }], box: place, rotation, shape }),
        ]);
        const back = page.things.find((thing) => thing.kind === 'shape');
        expect(back).toMatchObject({ rotation, box: place, text: [{ text }] });
      },
    ),
    { numRuns: 60 },
  );
});
