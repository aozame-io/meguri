/** What is chosen on a side or under a pointer, and the size and the turn of it by the keyboard. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { beneath, nearestTo } from '../src/editor/nearby';
import { stampOf } from '../src/editor/templates';
import { readDrawio } from '../src/file/read';
import type { Shape } from '../src/model';
import { CELL } from '../src/shapes/tables';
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

describe('the nearest shape on a side', () => {
  const CROSS = [
    vertex('mid', '', '', at(0, 0)),
    vertex('e', '', '', at(200, 0)),
    vertex('far', '', '', at(400, 0)),
    vertex('w', '', '', at(-200, 10)),
    vertex('n', '', '', at(20, -100)),
    vertex('s', '', '', at(0, 100)),
  ];
  test.each(['n', 'e', 's', 'w'] as const)('to the %s', async (side) => {
    const { editor, commands } = await drawn(...CROSS);
    editor.select(thingIds('mid'));
    commands.reach(side);
    expect(editor.selection()).toEqual(thingIds(side));
  });
  test('at the end it stays, and what is almost below is not to the right', async () => {
    const { editor, commands } = await drawn(...CROSS, vertex('low', '', '', at(410, 200)));
    editor.select(thingIds('far'));
    commands.reach('e');
    expect(editor.selection()).toEqual(thingIds('far'));
  });
  test('straight ahead comes before nearer but aside', async () => {
    const { editor } = await drawn(
      vertex('a', '', '', at(0, 0)),
      vertex('aside', '', '', at(150, 100)),
      vertex('ahead', '', '', at(300, 0)),
    );
    expect(nearestTo(editor.scene(), thingIds('a'), 'e')).toBe(thingId('ahead'));
  });
  test('not the container it lies in, nor what lies in it, nor a locked one', async () => {
    const { editor } = await drawn(
      vertex('box', '', 'swimlane;container=1;', at(0, 0, 600, 300)),
      vertex('in', '', '', at(20, 100), '').replace('parent="1"', 'parent="box"'),
      vertex('next', '', 'locked=1;', at(200, 100)).replace('parent="1"', 'parent="box"'),
      vertex('last', '', '', at(400, 100)).replace('parent="1"', 'parent="box"'),
    );
    const scene = editor.scene();
    expect(nearestTo(scene, thingIds('in'), 'e')).toBe(thingId('last'));
    expect(nearestTo(scene, thingIds('box'), 'w')).toBeUndefined();
    expect(nearestTo(scene, thingIds('last'), 'e')).toBeUndefined();
  });
  test('from several it goes on from the middle of them, and from nothing nowhere', async () => {
    const { editor } = await drawn(...CROSS);
    expect(nearestTo(editor.scene(), thingIds('mid', 'e'), 'e')).toBe(thingId('far'));
    expect(nearestTo(editor.scene(), [], 'e')).toBeUndefined();
  });
});

describe('what lies under the chosen one', () => {
  const PILE = [
    vertex('back', '', '', at(0, 0)),
    vertex('mid', '', '', at(10, 0)),
    vertex('front', '', '', at(20, 0)),
    vertex('away', '', '', at(300, 0)),
  ];
  const point = { x: 50, y: 20 };
  test('one after another, and after the last the front one again', async () => {
    const { editor } = await drawn(...PILE);
    const next = (ids: ThingId[]) => beneath(editor.scene(), point, ids, 5);
    expect(next([])).toBe(thingId('front'));
    expect(next(thingIds('front'))).toBe(thingId('mid'));
    expect(next(thingIds('mid'))).toBe(thingId('back'));
    expect(next(thingIds('back'))).toBe(thingId('front'));
    expect(next(thingIds('away'))).toBe(thingId('front'));
  });
  test('a line counts from near, and an empty place has nothing', async () => {
    const { editor } = await drawn(...PILE, edge('l', 'front', 'away'));
    const scene = editor.scene();
    expect(beneath(scene, { x: 200, y: 23 }, [], 5)).toBe(thingId('l'));
    expect(beneath(scene, { x: 200, y: 40 }, [], 5)).toBeUndefined();
  });
});

describe('size and turn', () => {
  test('grows from the upper left corner, and not to nothing', async () => {
    const { editor, commands, boxOf } = await drawn(vertex('a', '', '', at(10, 20)));
    editor.select(thingIds('a'));
    commands.growBy({ x: 10, y: 0 });
    commands.growBy({ x: 0, y: -10 });
    expect(boxOf('a')).toEqual({ x: 10, y: 20, width: 110, height: 30 });
    commands.growBy({ x: -500, y: -500 });
    expect(boxOf('a')).toEqual({ x: 10, y: 20, width: 10, height: 10 });
    // Several presses are one step
    editor.undo();
    expect(boxOf('a')).toEqual({ x: 10, y: 20, width: 100, height: 40 });
  });
  test('a turned shape keeps the corner where it is seen', async () => {
    const { editor, commands } = await drawn(vertex('a', '', 'rotation=90;', at(0, 0)));
    editor.select(thingIds('a'));
    const corner = () => {
      const placed = editor.scene().placed.get(thingId('a'));
      if (placed === undefined) throw new Error('gone');
      // Turned by a quarter, the first corner is the upper right one that is seen
      return {
        x: placed.box.x + placed.box.width / 2 + placed.box.height / 2,
        y: placed.box.y + placed.box.height / 2 - placed.box.width / 2,
      };
    };
    const before = corner();
    commands.growBy({ x: 40, y: 20 });
    expect(corner()).toEqual(before);
  });
  test('a very flat shape does not grow by getting smaller', async () => {
    const { editor, commands, boxOf } = await drawn(vertex('a', '', '', at(0, 0, 100, 2)));
    editor.select(thingIds('a'));
    commands.growBy({ x: 0, y: -1 });
    expect(boxOf('a')?.height).toBe(2);
  });
  test('a quarter around, four times is where it was, and a line changes its ends', async () => {
    const { editor, commands, lines } = await drawn(
      ...DOWN,
      vertex('t', '', 'rotation=30;', at(500, 500)),
    );
    const turnOf = (id: string) => editor.scene().placed.get(thingId(id))?.rotation;
    editor.select(thingIds('one', 't', 'l1'));
    commands.turnQuarter();
    expect([turnOf('one'), turnOf('t')]).toEqual([90, 120]);
    expect(lines().find(({ id }) => id === 'l1')).toMatchObject({
      from: { thing: 'one' },
      to: { thing: 'top' },
    });
    editor.undo();
    expect([turnOf('one'), turnOf('t')]).toEqual([0, 30]);
    [1, 2, 3, 4].forEach(() => commands.turnQuarter());
    expect([turnOf('one'), turnOf('t')]).toEqual([0, 30]);
  });
  test('the cell of a table has no size and no turn of its own here', async () => {
    const { editor, commands } = await drawn();
    commands.add(stampOf('table', ''), { x: 400, y: 400 });
    const cell = editor.page().things.find((one) => one.kind === 'shape' && one.shape === CELL);
    const before = editor.page();
    editor.select(thingIds(cell?.id ?? ''));
    expect(editor.chosen()).toHaveLength(1);
    commands.turnQuarter();
    commands.growBy({ x: 10, y: 10 });
    commands.addChild();
    expect(editor.page()).toBe(before);
  });
});
