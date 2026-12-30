/** The places of a shape that lines are fixed to. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { patched } from '../src/editor/edits';
import { aimAt, portsOf } from '../src/editor/ports';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import type { Diagram, Shape } from '../src/model';
import { thingId, thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

const read = (style: string, size = 'width="200" height="60"'): Promise<Diagram> =>
  readDrawio(fileOf(cells(vertex('a', '', style, `x="0" y="0" ${size}`))));
const shapeOf = (diagram: Diagram): Shape => {
  const found = diagram.pages[0]?.things.find(({ id }) => id === 'a');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};
function open(diagram: Diagram) {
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
  editor.select(thingIds('a'));
  const placed = () => {
    const found = editor.scene().placed.get(thingId('a'));
    if (found === undefined) throw new Error('not drawn');
    return found;
  };
  return { editor, commands, placed, now: () => shapeOf(editor.diagram()) };
}

test('a long side has more places, as far as it is seen long', async () => {
  const { placed, editor } = open(await read(''));
  expect(portsOf(placed(), 1).map(({ part }) => part)).toEqual([
    { x: 0.5, y: 0 },
    { x: 1, y: 0.5 },
    { x: 0.5, y: 1 },
    { x: 0, y: 0.5 },
    { x: 0.25, y: 0 },
    { x: 0.75, y: 0 },
    { x: 0.25, y: 1 },
    { x: 0.75, y: 1 },
  ]);
  expect(portsOf(placed(), 0.25)).toHaveLength(4);
  expect(portsOf(placed(), 2)).toHaveLength(12);
  // The nearest of two counts
  const aimed = aimAt(editor.scene(), { x: 60, y: 3 }, { near: 60, grid: 0, scale: 1 });
  expect(aimed.end.at).toEqual({ x: 0.25, y: 0 });
});

test('reads and writes the places that a file has', async () => {
  const diagram = await read('points=[[0,0.5,0],[0.1,1,0,0,5],[null]];');
  expect(shapeOf(diagram).ports).toEqual([
    { x: 0, y: 0.5 },
    { x: 0.1, y: 1 },
  ]);
  expect(writeDrawio(diagram)).toContain('points=[[0,0.5,0],[0.1,1,0,0,5],');
  expect(shapeOf(await read('points=[];')).ports).toEqual([]);
  expect(shapeOf(await read('points=what;')).ports).toBeUndefined();
  expect(shapeOf(await readDiagram(writeDiagram({ ...diagram, format: 'json' }))).ports).toEqual(
    shapeOf(diagram).ports,
  );
});

test('a place is made where it is asked for, on the edge when that is near, and taken away', async () => {
  const { commands, now, editor } = open(await read('rotation=90;'));
  // Turned to the right around its middle at (100, 30), its upper edge stands at x = 130
  const at = { x: 126, y: -50 };
  expect(commands.hasPort(at)).toBe(false);
  commands.addPort(at);
  expect(now().ports).toHaveLength(9);
  expect(now().ports?.at(-1)).toEqual({ x: 0.1, y: 0 });
  expect(commands.hasPort(at)).toBe(true);
  expect(writeDrawio(editor.diagram())).toContain('[0.1,0]]');
  commands.removePort(at);
  expect(now().ports).toHaveLength(8);
  commands.resetPorts();
  expect(commands.hasOwnPorts()).toBe(false);
  editor.select([]);
  expect(commands.hasPort(at)).toBeUndefined();
});

test('places on a wide shape are written so exactly that no line moves', async () => {
  const { editor } = open(await read('points=[[0,0.5]];', 'width="4000" height="60"'));
  const third = { x: 1 / 3, y: 0 };
  editor.edit((page) =>
    patched(page, ['a'], (thing) =>
      thing.kind === 'shape' ? { ...thing, ports: [third] } : thing,
    ),
  );
  const [port] = shapeOf(await readDrawio(writeDrawio(editor.diagram()))).ports ?? [];
  // In pixels of the shape
  expect(Math.abs((port?.x ?? 0) - third.x) * 4000).toBeLessThan(0.5);
});
test('a place that is far beyond every shape is passed over', async () => {
  expect(shapeOf(await read('points=[[1e300,0],[0,0.5]];')).ports).toEqual([{ x: 0, y: 0.5 }]);
});
