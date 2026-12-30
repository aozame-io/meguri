/** Whether a text can be read on what is behind it, choosing the others, and how far an arrow key goes. */
import { describe, expect, test } from 'bun:test';

import { contrastOf, laidOn, madeReadable, readable, type Light } from '../src/contrast';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { nudgeOf, nudgesFrom } from '../src/editor/nudges';
import { readDrawio } from '../src/file/read';
import { thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

const WHITE: Light = [1, 1, 1];
const lightOf = (color: string, below = WHITE): Light => laidOn(color, 1, below) ?? [];
const box = (id: string, style: string, parent = '1', x = 0): string =>
  vertex(id, id, style, `x="${String(x)}" y="0" width="100" height="40"`).replace(
    'parent="1"',
    `parent="${parent}"`,
  );
async function started(...inside: readonly string[]) {
  const diagram = await readDrawio(fileOf(cells(inside.join(''))));
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  return { editor, commands };
}

describe('contrast', () => {
  test('is counted as the web counts it', () => {
    expect(contrastOf(lightOf('#000000'), WHITE)).toBeCloseTo(21, 5);
    expect(contrastOf(lightOf('#777777'), WHITE)).toBeCloseTo(4.48, 2);
    expect(readable(4.48, false)).toBe('low');
    expect(readable(4.48, true)).toBe('AA');
    expect(readable(7, false)).toBe('AAA');
  });
  test('sees through what is not opaque', () => {
    // Half black on white is a gray in the middle, as it is written
    expect(contrastOf(lightOf('#00000080'), lightOf('#7f7f7f'))).toBeCloseTo(1, 1);
  });
  test.each([
    ['#ffcc00', '#ffffff'],
    ['#3355aa', '#112244'],
    ['#777777', '#767676'],
    ['#ff0000', '#00aa00'],
    ['#ffffff', '#ffffff'],
    ['#000000', '#000000'],
  ])('%s is made readable on %s', (color, back) => {
    const on = lightOf(back);
    const next = madeReadable(color, on, false) ?? '';
    expect(contrastOf(lightOf(next), on)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the texts of a page', () => {
  test('are looked at on their fill, on what they lie on, or on the paper', async () => {
    const { editor, commands } = await started(
      box('dark', 'fillColor=#222222;fontColor=#ffffff;'),
      box('bare', 'text;html=1;fillColor=none;fontColor=#333333;'),
      box('paper', 'fillColor=none;fontColor=#333333;', '1', 300),
      box('shine', 'fillColor=#ffffff;gradientColor=#000000;fontColor=#888888;', '1', 600),
    );
    editor.select(thingIds('dark'));
    expect(commands.legible()?.level).toBe('AAA');
    // It lies on the dark one
    editor.select(thingIds('bare'));
    expect(commands.legible()?.level).toBe('low');
    editor.select(thingIds('paper'));
    expect(commands.legible()?.level).toBe('AAA');
    editor.select(thingIds('shine'));
    expect(commands.legible()).toBeUndefined();
    expect(commands.faintTexts().map(({ id }) => id)).toEqual(thingIds('bare'));
  });
  test('get a color that can be read, and are left alone where they had one', async () => {
    const { editor, commands } = await started(
      box('pale', 'fillColor=#ffffff;fontColor=#ffd966;'),
      box('good', 'fillColor=#ffffff;fontColor=#112233;', '1', 300),
    );
    const good = editor.page().things.find(({ id }) => id === 'good');
    commands.makeLegible(['pale', 'good']);
    expect(commands.faintTexts()).toEqual([]);
    expect(editor.page().things.find(({ id }) => id === 'good')).toEqual(good);
  });
});

test('the others are those that lie beside what is chosen', async () => {
  const { editor, commands } = await started(
    box('frame', 'swimlane;'),
    box('a', '', 'frame'),
    box('b', '', 'frame'),
    box('c', '', 'frame'),
    box('out', '', '1', 300),
  );
  editor.select(thingIds('a'));
  commands.selectOthers();
  expect(editor.selection()).toEqual(thingIds('b', 'c'));
  editor.select(thingIds('out'));
  commands.selectOthers();
  expect(editor.selection()).toEqual(thingIds('frame'));
  commands.selectOthers();
  expect(editor.selection()).toEqual(thingIds('out'));
  editor.select([]);
  commands.selectOthers();
  expect(editor.selection()).toEqual(thingIds('frame', 'out'));
});

test('an arrow key goes as far as the reader says', async () => {
  const { editor } = await started(box('a', ''));
  editor.edit((page) => ({ ...page, grid: true, gridSize: 10 }));
  expect([nudgeOf(editor, false), nudgeOf(editor, true)]).toEqual([10, 1]);
  editor.set({ nudges: { usual: 1, shifted: 8 } });
  expect([nudgeOf(editor, false), nudgeOf(editor, true)]).toEqual([1, 8]);
  expect(nudgesFrom('{"usual":4,"other":1}')).toEqual({ usual: 4 });
  expect(nudgesFrom('{"usual":"far"}')).toEqual({});
  expect(nudgesFrom('{"usual":-3}')).toEqual({});
  expect(nudgesFrom('no')).toEqual({});
  expect(nudgesFrom(null)).toEqual({});
});
