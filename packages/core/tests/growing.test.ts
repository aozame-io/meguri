/** A tree that grows by the keyboard: one more shape under another, or beside it. */
import { describe, expect, test } from 'bun:test';

import { readDrawio } from '../src/file/read';
import type { Shape } from '../src/model';
import { thingId, thingIds } from './ids';
import { cells, vertex } from './samples';
import { open } from './toldEditor';

const at = (x: number, y: number, width = 100, height = 40): string =>
  `x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}"`;
const edge = (id: string, source: string, target: string, style = '', more = ''): string =>
  `<mxCell id="${id}" value="word" style="${style}" edge="1" parent="1" source="${source}" target="${target}"><mxGeometry relative="1" as="geometry">${more}</mxGeometry></mxCell>`;
const drawn = async (...inside: string[]) => {
  const told = open(await readDrawio(cells(inside.join(''))));
  const { editor } = told;
  return {
    ...told,
    /** The only chosen shape. */
    chosen: (): Shape => {
      const [thing, second] = editor.chosen();
      if (thing?.kind !== 'shape' || second !== undefined) throw new Error('not one shape');
      return thing;
    },
    boxOf: (id: string) => {
      const thing = editor.page().things.find((one) => one.id === id);
      return thing?.kind === 'shape' ? thing.box : undefined;
    },
  };
};
/** A boss over two people. */
const DOWN = [
  vertex('top', 'Top', '', at(100, 0)),
  vertex('one', 'One', 'ellipse;fillColor=#ff0000;', at(0, 100)),
  vertex('two', 'Two', 'fillColor=#00ff00;', at(200, 100)),
  edge('l1', 'top', 'one', 'strokeColor=#0000ff;'),
  edge(
    'l2',
    'top',
    'two',
    'dashed=1;exitX=0.5;exitY=1;',
    '<Array as="points"><mxPoint x="1" y="2"/></Array>',
  ),
];

describe('one more under a shape', () => {
  test('comes after the last one there, and looks like it, with a line like its own', async () => {
    const { editor, commands, chosen, lines } = await drawn(...DOWN);
    editor.select(thingIds('top'));
    commands.addChild();
    expect(chosen()).toMatchObject({ box: { x: 320, y: 100, width: 100, height: 40 }, text: [] });
    expect(chosen().look.fill).toBe('#00ff00');
    const line = lines().at(-1);
    expect(line).toMatchObject({ from: { thing: 'top', at: { x: 0.5, y: 1 } }, via: [], text: [] });
    expect(line?.to.thing).toBe(chosen().id);
    expect(line?.look.dash).toEqual(lines().find(({ id }) => id === 'l2')?.look.dash);
    expect(line?.look.dash).not.toEqual([]);
  });
  test('is one step to take back, also with its line', async () => {
    const { editor, commands } = await drawn(...DOWN);
    const before = editor.page();
    editor.select(thingIds('top'));
    commands.addChild();
    editor.undo();
    expect(editor.page()).toEqual(before);
    expect(editor.canUndo()).toBe(false);
  });
  test('the first one goes on as the tree does: as far away, and with such a line', async () => {
    const { editor, commands, chosen, lines } = await drawn(
      vertex('a', 'A', '', at(0, 0, 60, 80)),
      vertex('b', 'B', 'ellipse;', at(200, 20)),
      edge('l', 'a', 'b', 'strokeColor=#0000ff;exitX=1;exitY=0.5;'),
    );
    editor.select(thingIds('b'));
    commands.addChild();
    expect(chosen()).toMatchObject({ shape: 'ellipse', box: { x: 440, y: 20, width: 100 } });
    expect(lines().at(-1)).toMatchObject({
      look: { stroke: '#0000ff' },
      from: { thing: 'b', at: { x: 1, y: 0.5 } },
      to: { thing: chosen().id },
    });
  });
  test('it goes down by the gap too, from a high one to a low one', async () => {
    const { editor, commands, chosen } = await drawn(
      vertex('a', 'A', '', at(0, 0, 100, 200)),
      vertex('b', 'B', '', at(50, 260)),
      edge('l', 'a', 'b'),
    );
    editor.select(thingIds('b'));
    commands.addChild();
    expect(chosen().box).toMatchObject({ x: 50, y: 360 });
  });
  test('after a question comes a plain step', async () => {
    const { editor, commands, chosen } = await drawn(
      vertex('a', 'A', '', at(0, 0)),
      vertex('b', 'B', 'rhombus;', at(0, 100)),
      edge('l', 'a', 'b'),
    );
    editor.select(thingIds('b'));
    commands.addChild();
    expect(chosen().shape).toBe('rectangle');
  });
  test('of a shape alone it goes below', async () => {
    const { editor, commands, chosen } = await drawn(vertex('a', 'A', '', at(0, 0)));
    editor.select(thingIds('a'));
    commands.addChild();
    expect(chosen().box).toMatchObject({ x: 0, y: 120 });
  });
  test.each([
    ['right', at(200, -50), at(200, 50), { x: 200, y: 110 }],
    ['left', at(-200, -50), at(-200, 50), { x: -200, y: 110 }],
    ['up', at(-100, -100), at(100, -100), { x: 220, y: -100 }],
  ])('a tree to the %s has them in a row of its own', async (_, one, two, box) => {
    const { editor, commands, chosen } = await drawn(
      vertex('a', 'A', '', at(0, 0)),
      vertex('b', 'B', '', one),
      vertex('c', 'C', '', two),
      edge('l', 'a', 'b'),
      edge('m', 'a', 'c'),
    );
    editor.select(thingIds('a'));
    commands.addChild();
    expect(chosen().box).toMatchObject(box);
  });
  test('goes past what stands there already, but not past a frame around all', async () => {
    const { editor, commands, chosen } = await drawn(
      vertex('frame', '', 'swimlane;container=1;', at(-50, -50, 900, 400)),
      ...DOWN,
      vertex('cousin', '', '', at(340, 110)),
      vertex('other', '', '', at(470, 90)),
    );
    editor.select(thingIds('top'));
    commands.addChild();
    expect(chosen().box).toMatchObject({ x: 590, y: 100 });
  });
  test('nothing comes of a line, of several, or of nothing', async () => {
    const { editor, commands } = await drawn(...DOWN);
    const before = editor.page();
    [[], thingIds('l1'), [thingId('one'), thingId('two')]].forEach((ids) => {
      editor.select(ids);
      commands.addChild();
      commands.addSibling();
      expect(commands.hasTrunk()).toBe(false);
    });
    expect(editor.page()).toBe(before);
  });
});

describe('one more beside a shape', () => {
  test('hangs on the same one, and stands at the next free place', async () => {
    const { editor, commands, chosen, lines } = await drawn(...DOWN);
    editor.select(thingIds('one'));
    expect(commands.hasTrunk()).toBe(true);
    commands.addSibling();
    // Between the two there is room for no more than 100, less than two gaps and a shape need
    expect(chosen().shape).toBe('ellipse');
    expect(chosen().box.y).toBe(100);
    expect(chosen().box.x).toBe(320);
    expect(lines().at(-1)?.from.thing).toBe(thingId('top'));
    expect(lines().at(-1)?.look.stroke).toBe('#0000ff');
  });
  test('several one after another stand apart', async () => {
    const { editor, commands, chosen } = await drawn(...DOWN);
    editor.select(thingIds('two'));
    const places = [1, 2, 3].map(() => {
      commands.addSibling();
      return chosen().box.x;
    });
    expect(places).toEqual([320, 440, 560]);
  });
  test('the first of a tree has none', async () => {
    const { editor, commands } = await drawn(...DOWN);
    const before = editor.page();
    editor.select(thingIds('top'));
    commands.addSibling();
    expect(editor.page()).toBe(before);
  });
  test('a line back to itself is no tree', async () => {
    const { editor, commands } = await drawn(vertex('a', 'A', '', at(0, 0)), edge('l', 'a', 'a'));
    editor.select(thingIds('a'));
    expect(commands.hasTrunk()).toBe(false);
  });
  test('a circle of two goes on without an end', async () => {
    const { editor, commands, chosen } = await drawn(
      vertex('a', 'A', '', at(0, 0)),
      vertex('b', 'B', '', at(0, 100)),
      edge('l', 'a', 'b'),
      edge('m', 'b', 'a'),
    );
    editor.select(thingIds('a'));
    commands.addChild();
    expect(chosen().box).toMatchObject({ x: 120, y: 100 });
  });
});
