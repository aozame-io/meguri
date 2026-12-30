/** Shapes made one that remember what they were made of, and shapes cut into pieces. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { combineCommands } from '../src/editor/combining';
import { createEditor } from '../src/editor/editor';
import { shapeCommands } from '../src/editor/shaping';
import { readDiagram, writeDiagram } from '../src/file/open';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import type { Shape } from '../src/model';
import { apartOf, dividedForms } from '../src/shapes/dividing';
import type { Way } from '../src/shapes/knots';
import { closed, ellipse } from '../src/shapes/path';
import { thingId, thingIds } from './ids';
import { drawing, made } from './stackSamples';

const at = (x: number, y: number, width = 100, height = 100) => ({ x, y, width, height });
const boxes = (): Shape[] => {
  const red = made(thingId('red'), [100, 100], {
    parent: thingId('layer'),
    box: at(0, 0),
  });
  const blue = made(thingId('blue'), [100, 100], {
    parent: thingId('layer'),
    box: at(50, 50),
  });
  return [
    { ...red, text: [{ text: 'Red' }], look: { ...red.look, fill: '#ff0000' } },
    { ...blue, look: { ...blue.look, fill: '#0000ff' } },
  ];
};
function opened(shapes: readonly Shape[] = boxes()) {
  const editor = createEditor(drawing(shapes), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  editor.select(shapes.map(({ id }) => id));
  const all = (): Shape[] =>
    editor.page().things.flatMap((thing) => (thing.kind === 'shape' ? [thing] : []));
  const one = (id = 'red'): Shape => {
    const found = all().find((shape) => shape.id === id);
    if (found === undefined) throw new Error(`no ${id}`);
    return found;
  };
  const boxOf = (id?: string): number[] => {
    const { x, y, width, height } = one(id).box;
    return [x, y, width, height].map((value) => Math.round(value * 100) / 100);
  };
  return {
    editor,
    all,
    one,
    boxOf,
    commands: { ...combineCommands(editor), ...shapeCommands(editor) },
  };
}

describe('a shape that was made of others', () => {
  test('is made in another way with the same shapes', () => {
    const { commands, one, boxOf } = opened();
    expect(commands.madeBy()).toBeUndefined();
    commands.combine('unite');
    expect([commands.madeBy(), one().way?.knots.length]).toEqual(['unite', 8]);
    expect(commands.remake('intersect')).toBe(true);
    expect([commands.madeBy(), ...boxOf()]).toEqual(['intersect', 50, 50, 50, 50]);
    commands.remake('subtract');
    expect(one().way?.knots).toHaveLength(6);
    commands.remake('unite');
    expect(boxOf()).toEqual([0, 0, 150, 150]);
  });
  test('one of them moves with the keys or by a number, in one step to take back', () => {
    const { commands, boxOf, editor } = opened();
    commands.combine('unite');
    commands.showPieces();
    commands.choosePiece(1);
    commands.movePiece({ x: 20, y: 0 });
    commands.movePiece({ x: 10, y: 10 });
    expect(boxOf()).toEqual([0, 0, 180, 160]);
    expect(commands.pieced()?.piece).toBe(1);
    editor.undo();
    expect(boxOf()).toEqual([0, 0, 150, 150]);
  });
  test('it stays when nothing would be left', () => {
    const { commands, boxOf } = opened();
    commands.combine('intersect');
    commands.showPieces();
    commands.choosePiece(0);
    commands.movePiece({ x: -200, y: 0 });
    expect(boxOf()).toEqual([50, 50, 50, 50]);
  });
  test('they are pulled larger and turned with it', () => {
    const { commands, one, editor } = opened();
    commands.combine('unite');
    editor.edit((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.id === 'red' && thing.kind === 'shape'
          ? { ...thing, box: at(0, 0, 300, 150), rotation: 90 }
          : thing,
      ),
    }));
    commands.takeApart();
    const [red, blue] = [one(), opened().one('blue')];
    expect([red.rotation, ...[red.box.width, red.box.height].map(Math.round)]).toEqual([
      90, 200, 100,
    ]);
    expect(blue.box.width).toBe(100);
  });
  test('taken apart, each stands where it stood, in the same order', () => {
    const { commands, all, boxOf, editor } = opened([
      ...boxes(),
      made(thingId('green'), [20, 20], {
        parent: thingId('layer'),
        box: at(140, 140, 20, 20),
      }),
    ]);
    commands.combine('unite');
    commands.takeApart();
    const ids = all().map(({ id }) => id);
    expect(ids).toHaveLength(3);
    expect(ids.map((id) => boxOf(id))).toEqual([
      [0, 0, 100, 100],
      [50, 50, 100, 100],
      [140, 140, 20, 20],
    ]);
    expect(editor.selection()).toEqual(ids);
    expect(all().map(({ text }) => text.length)).toEqual([1, 0, 0]);
    expect(all().every(({ way }) => way?.made === undefined)).toBe(true);
  });
  test('without one of two it is the other', () => {
    const { commands, boxOf, one } = opened();
    commands.combine('unite');
    commands.showPieces();
    commands.choosePiece(0);
    commands.removePiece();
    expect(boxOf()).toEqual([50, 50, 100, 100]);
    expect(one().way?.made).toBeUndefined();
    expect(commands.pieced()).toBeUndefined();
  });
  test('one that is made of others can be in another, and comes back as it was', () => {
    const { commands, editor, one, all } = opened([
      ...boxes(),
      made(thingId('green'), [20, 20], {
        parent: thingId('layer'),
        box: at(10, 10, 20, 20),
      }),
    ]);
    editor.select(thingIds('red', 'blue'));
    commands.combine('unite');
    editor.select(thingIds('red', 'green'));
    commands.combine('subtract');
    expect(one().way?.starts).toHaveLength(1);
    commands.takeApart();
    expect(all()).toHaveLength(2);
    editor.select(thingIds('red'));
    expect(commands.madeBy()).toBe('unite');
  });
  test('a moved point makes it an outline as any other', () => {
    const { commands, one } = opened();
    commands.combine('unite');
    commands.shape();
    expect(one().way?.made).toBeDefined();
    commands.putKnot(0, { x: -10, y: -10 });
    expect(one().way?.made).toBeUndefined();
    expect(commands.madeBy()).toBeUndefined();
  });
  test('both kinds of files keep them', async () => {
    const { commands, editor, one } = opened();
    commands.combine('exclude');
    const wayIn = (things: readonly { id: string }[] | undefined): Way | undefined => {
      const found = (things ?? []).find(({ id }) => id === 'red');
      return found !== undefined && 'way' in found ? (found as Shape).way : undefined;
    };
    const drawio = await readDrawio(writeDrawio(editor.diagram()));
    expect(wayIn(drawio.pages[0]?.things)).toEqual(one().way);
    const own = await readDiagram(writeOwn(editor.diagram()));
    expect(wayIn(own.pages[0]?.things)).toEqual(one().way);
    expect(writeDiagram(own)).toContain('exclude');
  });
  test('it cannot be changed where nothing can, and other shapes have none', () => {
    const { commands, editor, boxOf } = opened();
    commands.takeApart();
    commands.showPieces();
    commands.removePiece();
    commands.movePiece({ x: 5, y: 5 });
    expect(commands.remake('unite')).toBe(true);
    commands.combine('unite');
    editor.set({ fixed: true });
    expect(commands.madeBy()).toBeUndefined();
    commands.takeApart();
    expect(boxOf()).toEqual([0, 0, 150, 150]);
  });
});

describe('cut into pieces', () => {
  test('two boxes give three, and what lies on both looks as the one in front', () => {
    const { commands, all, boxOf, editor } = opened();
    commands.divideForms();
    expect(all()).toHaveLength(3);
    const boxesOf = (fill: string): number[][] =>
      all().flatMap(({ id, look }) => (look.fill === fill ? [boxOf(id)] : []));
    expect(boxesOf('#ff0000')).toEqual([[0, 0, 100, 100]]);
    expect(boxesOf('#0000ff')).toEqual([
      [50, 50, 100, 100],
      [50, 50, 50, 50],
    ]);
    expect(editor.selection()).toHaveLength(3);
    editor.undo();
    expect(all()).toHaveLength(2);
  });
  test('a bar over a box leaves two parts of the box', () => {
    const bar = made(thingId('bar'), [200, 20], {
      parent: thingId('layer'),
      box: at(-50, 40, 200, 20),
    });
    const [box] = boxes();
    if (box === undefined) throw new Error('no box');
    const { commands, all } = opened([box, bar]);
    commands.divideForms();
    expect(all()).toHaveLength(5);
  });
  test('one that lies all behind another is gone', () => {
    const small = made(thingId('small'), [20, 20], {
      parent: thingId('layer'),
      box: at(60, 60, 20, 20),
    });
    const cells = dividedForms([
      closed([60, 60], [80, 60], [80, 80], [60, 80]),
      closed([0, 0], [100, 0], [100, 100], [0, 100]),
    ]);
    expect(cells.map(({ top }) => top)).toEqual([1, 1]);
    const [, blue] = boxes();
    if (blue === undefined) throw new Error('no box');
    const { commands, all } = opened([small, blue]);
    commands.divideForms();
    expect(all().map(({ look }) => look.fill)).toEqual(['#0000ff', '#0000ff']);
  });
  test('a hole goes with the ring around it', () => {
    const cells = dividedForms([ellipse(0, 0, 100, 100), ellipse(30, 30, 40, 40)]);
    expect(cells.map(({ way }) => way.starts?.length ?? 0).toSorted((a, b) => a - b)).toEqual([
      0, 1,
    ]);
    const ring = cells.find(({ way }) => way.starts !== undefined);
    expect(ring && apartOf(ring.way)).toHaveLength(1);
  });
});
