/** The keys and the presses that build a drawing fast: trees, room, turns, sizes, and what lies underneath. */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { thingIds } from '../../core/tests/ids';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, drag, key, open, press, shape, thing, thingsOf } from './editorStage';

setupDom();
const at = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="100" height="40"`;
let tree: Diagram;
beforeAll(async () => {
  tree = await readDrawio(
    fileOf(
      cells(
        [
          vertex('a', 'A', '', at(0, 0)),
          vertex('b', 'B', '', at(0, 100)),
          vertex('c', 'C', '', at(200, 0)),
          vertex('over', 'Over', '', at(210, 0)),
          '<mxCell id="l" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>',
        ].join(''),
      ),
    ),
  );
});
afterEach(clear);

const scaleNow = (): number =>
  Number(
    /scale\((?<scale>[\d.]+)/u.exec(one('g[transform^="scale"]').getAttribute('transform') ?? '')
      ?.groups?.['scale'],
  );

describe('a tree by the keyboard', () => {
  test('Alt+Enter adds one under it, and with Shift one beside it, ready to be typed on', async () => {
    const editor = await open({ diagram: tree });
    await press(thing('b'), 20, 110);
    expect(await key('Enter', { altKey: true, shiftKey: true })).toBe(true);
    expect(thingsOf(editor.now())).toHaveLength(7);
    await key('Enter', { altKey: true });
    expect(thingsOf(editor.now())).toHaveLength(9);
    await key('z', { ctrlKey: true });
    await key('z', { ctrlKey: true });
    expect(thingsOf(editor.now())).toHaveLength(5);
  });
  test('with nothing chosen the key is not ours', async () => {
    const editor = await open({ diagram: tree });
    canvas().focus();
    expect(await key('Enter', { altKey: true })).toBe(false);
    expect(editor.edits()).toBe(0);
  });
});

test('Alt and an arrow key go to the shape on that side', async () => {
  const editor = await open({ diagram: tree });
  await press(thing('a'), 20, 10);
  expect(await key('ArrowDown', { altKey: true })).toBe(true);
  await key('Delete');
  expect(thingsOf(editor.now()).map(({ id }) => id)).toEqual(thingIds('a', 'c', 'over'));
});

test('Ctrl and an arrow key move an edge: by the grid, and with Shift by one', async () => {
  const editor = await open({ diagram: tree });
  await press(thing('a'), 20, 10);
  await key('ArrowRight', { ctrlKey: true });
  await key('ArrowDown', { ctrlKey: true, shiftKey: true });
  expect(shape(editor.now(), 'a').box).toEqual({ x: 0, y: 0, width: 110, height: 41 });
});

test('Ctrl+R turns by a quarter, and is the key of the browser while nothing is chosen', async () => {
  const editor = await open({ diagram: tree });
  canvas().focus();
  expect(await key('r', { ctrlKey: true })).toBe(false);
  await press(thing('a'), 20, 10);
  expect(await key('r', { ctrlKey: true })).toBe(true);
  expect(shape(editor.now(), 'a').rotation).toBe(90);
});

describe('zooming', () => {
  test('Ctrl with plus, minus and zero', async () => {
    await open({ diagram: tree });
    canvas().focus();
    await key('0', { ctrlKey: true });
    expect(scaleNow()).toBe(1);
    await key('=', { ctrlKey: true });
    expect(scaleNow()).toBeGreaterThan(1);
    await key('0', { ctrlKey: true });
    await key('-', { ctrlKey: true });
    expect(scaleNow()).toBeLessThan(1);
  });
  test('Shift+2 shows what is chosen, and Shift+1 everything', async () => {
    await open({ diagram: tree });
    await press(thing('a'), 20, 10);
    await key('8', { ctrlKey: true });
    await key('-', { ctrlKey: true });
    await key('-', { ctrlKey: true });
    const small = scaleNow();
    expect(await key('"', { shiftKey: true, code: 'Digit2' })).toBe(true);
    expect(scaleNow()).toBeGreaterThan(small);
  });
  test('of a drawing that is only read the browser keeps its keys', async () => {
    await open({ diagram: tree, readOnly: true });
    canvas().focus();
    expect(await key('=', { ctrlKey: true })).toBe(false);
    expect(await key('r', { ctrlKey: true })).toBe(false);
  });
});

test('a press with Alt chooses what lies under, and no copy is made', async () => {
  const editor = await open({ diagram: tree });
  await press(thing('over'), 250, 20);
  await press(thing('over'), 250, 20, { altKey: true });
  expect(editor.edits()).toBe(0);
  await key('Delete');
  expect(thingsOf(editor.now()).map(({ id }) => id)).toEqual(thingIds('a', 'b', 'over', 'l'));
});

describe('drags on the empty sheet', () => {
  const empty = (): Element => one('[role="application"] svg');
  test('with Ctrl and Shift make room, on the grid, in one step', async () => {
    const editor = await open({ diagram: tree });
    await drag(
      empty(),
      [
        [150, 80],
        [170, 82],
        [203, 85],
      ],
      { ctrlKey: true, shiftKey: true },
    );
    expect(editor.edits()).toBe(1);
    expect(shape(editor.now(), 'c').box.x).toBe(250);
    expect(shape(editor.now(), 'over').box.x).toBe(260);
    expect(shape(editor.now(), 'a').box.x).toBe(0);
    expect(all('[data-part="marquee"]')).toEqual([]);
  });
  test('and back they take away no more than is free', async () => {
    const editor = await open({ diagram: tree });
    await drag(
      empty(),
      [
        [150, 80],
        [100, 82],
        [-200, 85],
      ],
      { ctrlKey: true, shiftKey: true },
    );
    expect(shape(editor.now(), 'c').box.x).toBe(150);
  });
  test('a frame with Alt and Shift takes what is in it out of what is chosen', async () => {
    const editor = await open({ diagram: tree });
    canvas().focus();
    await key('a', { ctrlKey: true });
    await drag(
      empty(),
      [
        [190, -20],
        [250, 60],
        [330, 60],
      ],
      { altKey: true, shiftKey: true },
    );
    await key('Delete');
    expect(thingsOf(editor.now()).map(({ id }) => id)).toEqual(thingIds('c', 'over'));
  });
});
