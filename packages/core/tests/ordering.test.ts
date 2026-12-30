import { expect, test } from 'bun:test';

import { patched, removed } from '../src/editor/edits';
import { newLine } from '../src/file/fresh';
import { orderingIn, orderingOf } from '../src/file/orderings';
import { neat } from '../src/layout/neat';
import { endAt, type Line, type Shape } from '../src/model';
import { ORDERS } from '../src/ordering';
import { thingId, thingIds } from './ids';
import { at, editing, frame, get, made } from './stackSamples';

const joined = (from: string, to: string): Line => ({
  ...newLine(thingId('frame'), endAt(thingId(from)), endAt(thingId(to)), 'orthogonal'),
  id: thingId(`${from}${to}`),
});
const home = (change: Partial<Shape> = {}): Shape =>
  frame({ stack: undefined, ordering: { by: 'down', gap: 40, isTurned: false }, ...change });

test('a container lays out what is put into it, and is as large as that', () => {
  const editor = editing([home(), made(thingId('a'), [80, 40]), made(thingId('b'), [80, 40])]);
  editor.edit((page) => ({ ...page, things: [...page.things, joined('a', 'b')] }));
  const [a, b] = at(editor.page(), 'a', 'b');
  expect(a).toEqual([20, 20, 80, 40]);
  expect(b?.[0]).toBe(20);
  expect(b?.[1]).toBeGreaterThan(80);
  const { width, height } = get(editor.page(), 'frame').box;
  expect([width, height]).toEqual([120, (b?.[1] ?? 0) + 60]);
  editor.edit((page) => removed(page, thingIds('b')));
  expect(get(editor.page(), 'frame').box).toMatchObject({ width: 120, height: 80 });
});
test('an edit elsewhere leaves it as it came', () => {
  const editor = editing([
    home(),
    made(thingId('a'), [80, 40]),
    made(thingId('other'), [9, 9], { parent: thingId('layer') }),
  ]);
  editor.edit((page) => patched(page, ['other'], (thing) => ({ ...thing, tooltip: 'x' })));
  expect(at(editor.page(), 'a')).toEqual([[0, 0, 80, 40]]);
});
test('tidying puts a crooked grid into rows and columns', () => {
  const size = { width: 100, height: 40 };
  const from = [
    { x: 0, y: 0 },
    { x: 150, y: 6 },
    { x: 4, y: 100 },
    { x: 146, y: 94 },
  ];
  const [a, b, c, d] = neat([size, size, size, size], from, 20);
  expect(a?.y).toBe(b?.y ?? -1);
  expect(c?.y).toBe(d?.y ?? -1);
  expect(a?.x).toBe(c?.x ?? -1);
  expect(b?.x).toBe(d?.x ?? -1);
});

test('a .drawio file keeps it, and the words of diagrams.net are understood', () => {
  const style = (by: string): Record<string, string | undefined> => ({
    ...orderingIn(orderingOf((name) => ({ meguriOrder: by })[name])),
  });
  expect(style('treeRight 30 1')).toMatchObject({ childLayout: 'treeLayout', horizontalTree: '1' });
  ORDERS.forEach((by) => {
    const words = style(`${by} 30 1`);
    expect(orderingOf((name) => words[name])).toEqual({ by, gap: 30, isTurned: true });
  });
  const theirs: Record<string, string> = { childLayout: 'flowLayout', flowOrientation: 'west' };
  expect(orderingOf((name) => theirs[name])?.by).toBe('right');
  expect(orderingOf(() => undefined)).toBeUndefined();
});
