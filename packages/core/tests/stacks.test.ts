/** Stacks: where they put things, and what the sides of shapes go by. */
import { describe, expect, test } from 'bun:test';

import { withText } from '../src/editor/edits';
import { STACK } from '../src/editor/newShapes';
import { placedAt } from '../src/editor/sizes';
import { withSizing } from '../src/editor/stacks';
import { richOf } from '../src/model';
import type { Sizing } from '../src/stack';
import { thingId } from './ids';
import { A, at, B, drawing, editing, frame, get, HUG, laid, made } from './stackSamples';

describe('places', () => {
  test('one below the other, and the frame as large as they are', () => {
    expect(at(laid([frame({ sizing: HUG }), A, B]), 'frame', 'a', 'b')).toEqual([
      [100, 50, 152, 142],
      [16, 16, 80, 40],
      [16, 66, 120, 60],
    ]);
  });
  test('beside each other, in the middle across the way', () => {
    const stack = { ...STACK, way: 'row', gap: 20, align: 'center' } as const;
    expect(at(laid([frame({ stack, sizing: HUG }), A, B]), 'frame', 'a', 'b')).toEqual([
      [100, 50, 252, 92],
      [16, 26, 80, 40],
      [116, 16, 120, 60],
    ]);
  });
  test.each([
    ['start', 16, 66],
    ['center', 45, 95],
    ['end', 74, 124],
    ['between', 16, 124],
  ] as const)('with room to spare, at the %s', (along, a, b) => {
    const page = laid([frame({ stack: { ...STACK, along } }), A, B]);
    expect(at(page, 'a', 'b').map(([, y]) => y)).toEqual([a, b]);
  });
  test('without enough room they begin at the start', () => {
    const box = { x: 0, y: 0, width: 50, height: 50 };
    const page = laid([frame({ box, stack: { ...STACK, along: 'end', align: 'end' } }), A, B]);
    expect(at(page, 'a', 'b').map(([x, y]) => [x, y])).toEqual([
      [16, 16],
      [16, 66],
    ]);
  });
  test('what is hidden takes no place', () => {
    const page = laid([frame({ sizing: HUG }), { ...A, hidden: true }, B]);
    expect(at(page, 'b', 'frame')).toEqual([
      [16, 16, 120, 60],
      [100, 50, 152, 92],
    ]);
  });
  test('a shape that is turned takes as much as it covers', () => {
    const page = laid([frame({ sizing: HUG }), { ...A, rotation: 90 }, B]);
    const [turned, below] = at(page, 'a', 'b');
    // 40 wide and 80 high as it is seen
    expect(turned?.map(Math.round)).toEqual([-4, 36, 80, 40]);
    expect(below?.[1]).toBeCloseTo(106);
  });
  test('the title of a lane stays free', () => {
    const lane = frame({ shape: 'swimlane', params: { startSize: 30 }, sizing: HUG });
    expect(at(laid([lane, A]), 'frame', 'a')).toEqual([
      [100, 50, 112, 102],
      [16, 46, 80, 40],
    ]);
  });
});

describe('sides', () => {
  test('what fills the frame shares the room that the others leave', () => {
    const stack = { ...STACK, way: 'row' } as const;
    const fill: Sizing = { width: 'fill', height: 'fill' };
    const wide = made(thingId('c'), [10, 10], { sizing: fill });
    const page = laid([frame({ stack }), A, { ...B, sizing: { width: 'fill' } }, wide]);
    // 300 less the padding, two gaps and 80, for two
    expect(at(page, 'a', 'b', 'c')).toEqual([
      [16, 16, 80, 40],
      [106, 16, 84, 60],
      [200, 16, 84, 168],
    ]);
  });
  test('what fills it across takes the width of the widest', () => {
    const page = laid([frame({ sizing: HUG }), { ...A, sizing: { width: 'fill' } }, B]);
    expect(at(page, 'a', 'frame')).toEqual([
      [16, 16, 120, 40],
      [100, 50, 152, 142],
    ]);
  });
  test('a text is as wide as it says, and a frame in a frame grows with it', () => {
    const inner = frame({
      id: thingId('inner'),
      parent: thingId('frame'),
      sizing: HUG,
    });
    const button = made(thingId('a'), [10, 10], {
      parent: thingId('inner'),
      sizing: HUG,
      text: richOf('Go'),
    });
    const editor = editing([frame({ sizing: HUG }), inner, button, B]);
    editor.edit((page) => withText(page, 'a', richOf('Send the order to the shop')));
    const [text, middle, outer, below] = at(editor.page(), 'a', 'inner', 'frame', 'b');
    expect(text?.[2]).toBeGreaterThan(120);
    expect(middle?.[2]).toBe((text?.[2] ?? 0) + 32);
    expect(outer?.[2]).toBe((middle?.[2] ?? 0) + 32);
    expect(below?.[1]).toBe(16 + (middle?.[3] ?? 0) + 10);
    editor.undo();
    expect(get(editor.page(), 'a')).toBe(button);
  });
  test('a text that is wrapped is as high as its width asks for', () => {
    const text = richOf('One two three four five six seven eight nine ten');
    const sizing: Sizing = { width: 'fill', height: 'content' };
    const note = made(thingId('a'), [500, 20], { text, sizing });
    const [wide] = at(laid([frame(), note]), 'a');
    const narrow = laid([
      frame({ box: { x: 0, y: 0, width: 132, height: 200 } }),
      { ...note, sizing },
    ]);
    expect(wide?.[2]).toBe(268);
    expect(at(narrow, 'a')[0]?.[2]).toBe(100);
    expect(at(narrow, 'a')[0]?.[3]).toBeGreaterThan(wide?.[3] ?? 0);
  });
  test('a side that is pulled by hand is fixed, and the other one is not', () => {
    const editor = editing([frame({ sizing: HUG }), A, B]);
    editor.edit((page) =>
      placedAt(page, new Map([['frame', { x: 100, y: 50, width: 400, height: 200 }]])),
    );
    expect(get(editor.page(), 'frame').sizing).toEqual({ height: 'content' });
    expect(at(editor.page(), 'frame')).toEqual([[100, 50, 400, 142]]);
    editor.edit((page) =>
      placedAt(page, new Map([['frame', { x: 100, y: 50, width: 400, height: 190 }]])),
    );
    expect(get(editor.page(), 'frame').sizing).toBeUndefined();
    expect(at(editor.page(), 'frame')).toEqual([[100, 50, 400, 190]]);
  });
  test('something that fills the frame along the way takes its length from the frame', () => {
    const editor = editing([frame({ sizing: HUG }), A, B]);
    editor.edit((page) => withSizing(page, ['a'], 'height', 'fill'));
    expect(get(editor.page(), 'frame').sizing).toEqual({ width: 'content' });
    expect(get(editor.page(), 'a').sizing).toEqual({ height: 'fill' });
  });
  test('only shapes in a stack can fill one, and only a text or a stack has a content', () => {
    const loose = made(thingId('loose'), [80, 40], { parent: thingId('layer') });
    const round = made(thingId('round'), [80, 40], {
      shape: 'ellipse',
      parent: thingId('layer'),
    });
    const { pages } = drawing([loose, round]);
    const [page] = pages;
    if (page === undefined) throw new Error('no page');
    expect(withSizing(page, ['loose'], 'width', 'fill')).toBe(page);
    expect(get(withSizing(page, ['loose'], 'width', 'content'), 'loose').sizing).toEqual({
      width: 'content',
    });
  });
});
