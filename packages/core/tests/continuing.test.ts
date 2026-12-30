/** The next shape from an arrow: what it is, where it goes, and that it comes into the next lane. */
import { expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { stampOf } from '../src/editor/templates';
import { readDrawio } from '../src/file/read';
import { newDiagram, plain, richOf, type Diagram, type Shape } from '../src/model';
import { familyOf } from '../src/shapes/place';
import { gridOf, isTable } from '../src/shapes/tables';
import { thingId, thingIds } from './ids';
import { BOX, cells, PAIR, vertex } from './samples';

const nothing = (): void => undefined;
function start(diagram: Diagram = newDiagram()) {
  const editor = createEditor(diagram, { measure: guessed, onChange: nothing, onDraw: nothing });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: nothing,
  });
  const chosen = (): Shape => {
    const [thing] = editor.chosen();
    if (thing?.kind !== 'shape') throw new Error('no shape');
    return thing;
  };
  /** Presses the arrow on that side of a shape, and gives what is made. */
  const next = (side: 'n' | 'e' | 's' | 'w', id?: ThingId): Shape => {
    commands.continue(side, id);
    return chosen();
  };
  return { editor, commands, chosen, next };
}
const drawn = async (inside: string) => start(await readDrawio(cells(inside)));
const within = (parent: string, cell: string): string =>
  cell.replace('parent="1"', `parent="${parent}"`);

test('one after another on the same side stand in a row', async () => {
  const { next, editor } = await drawn(PAIR);
  expect(next('s', thingId('b')).box).toMatchObject({ x: 300, y: 180 });
  expect(next('s', thingId('b')).box).toMatchObject({ x: 420, y: 180 });
  expect(editor.page().things.filter(({ kind }) => kind === 'line')).toHaveLength(3);
});

test('after a question comes a step, and it looks like the one before the question', async () => {
  const question = vertex('b', '', 'rhombus;', 'x="0" y="140" width="160" height="80"');
  const line = '<mxCell id="l" edge="1" parent="1" source="a" target="b"><mxGeometry/></mxCell>';
  const { next } = await drawn(vertex('a', '', 'fillColor=#ff0000;', BOX) + question + line);
  const step = next('s', thingId('b'));
  expect(step.shape).toBe('rectangle');
  expect(step.look.fill).toBe('#ff0000');
  // The middle of both is on one line
  expect(step.box).toEqual({ x: 20, y: 300, width: 120, height: 60 });
});
test('a question at the beginning is followed by a plain step', async () => {
  const { next } = await drawn(vertex('b', '', 'rhombus;', 'x="0" y="0" width="80" height="80"'));
  const step = next('e', thingId('b'));
  expect(step).toMatchObject({
    shape: 'rectangle',
    box: { x: 160, y: 10, width: 120, height: 60 },
  });
});

test('out of a lane the next one comes into the one beside it', () => {
  const { editor, commands, next, chosen } = start();
  commands.add(stampOf('laneTable', ''), { x: 300, y: 300 });
  const table = chosen();
  const lanes = (): readonly Shape[] =>
    gridOf(familyOf(editor.page().things), table).cells[0] ?? [];
  const [first, second] = lanes();
  if (first === undefined || second === undefined) throw new Error('no lanes');
  const step = {
    ...table,
    id: thingId('s'),
    shape: 'rectangle',
    container: false,
    params: {},
  };
  const box = { x: 20, y: 40, width: 80, height: 40 };
  editor.edit((page) => ({
    ...page,
    things: [...page.things, { ...step, parent: first.id, box }],
  }));
  const made = next('e', thingId('s'));
  expect(made.parent).toBe(second.id);
  expect(made.box).toEqual(box);
  // The line is not in the first lane, which the second one would cover
  expect(editor.page().things.find(({ kind }) => kind === 'line')?.parent).toBe(editor.layer());
  // There is no lane after the last one
  expect(next('e').parent).toBe(second.id);
});
test('containers that stand side by side are lanes too', async () => {
  const lane = (id: string, x: number): string =>
    vertex(id, id, 'swimlane;', `x="${String(x)}" y="0" width="200" height="300"`);
  const { next } = await drawn(
    lane('p', 0) + lane('q', 200) + lane('far', 500) + within('p', vertex('a', '', '', BOX)),
  );
  expect(next('e', thingId('a')).parent).toBe(thingId('q'));
  expect(next('e').parent).toBe(thingId('q'));
});

test('beside a table comes one with the same rows and columns, and nothing in it', () => {
  const { editor, commands, next, chosen } = start();
  commands.add(stampOf('titledTable', 'Staff'), { x: 300, y: 300 });
  const table = chosen();
  const [cell] = gridOf(familyOf(editor.page().things), table).cells[0] ?? [];
  editor.edit((page) => ({
    ...page,
    things: page.things.map((thing) =>
      thing.id === cell?.id ? { ...thing, text: richOf('Name') } : thing,
    ),
  }));
  const made = next('e', table.id);
  expect(isTable(made)).toBe(true);
  const grid = gridOf(familyOf(editor.page().things), made);
  expect(grid.cells.map((row) => row.length)).toEqual([3, 3, 3]);
  expect(grid.cells.flat().filter(({ text }) => plain(text).trim() !== '')).toEqual([]);
});

test('a diamond has room for its text when a shape becomes one', async () => {
  const at = 'x="0" y="0" width="120" height="60"';
  const { editor, commands, chosen } = await drawn(
    vertex('a', 'More than 100,000?', '', at) +
      vertex('b', 'Yes', '', at) +
      vertex(
        'c',
        'A text that goes on and on, and is much too long for one line of it',
        'html=1;whiteSpace=wrap;',
        at,
      ),
  );
  editor.select(thingIds('a'));
  commands.reform('rhombus');
  const { box } = chosen();
  expect(box.width).toBeGreaterThan(120);
  // Around the same middle
  expect([box.x + box.width / 2, box.y + box.height / 2]).toEqual([60, 30]);
  editor.select(thingIds('b'));
  commands.reform('rhombus');
  expect(chosen().box).toMatchObject({ width: 120, height: 60 });
  editor.select(thingIds('c'));
  commands.reform('rhombus');
  // It wraps between the slopes
  expect(chosen().textLook.inset).toMatchObject({ left: 50, right: 50 });
  expect(chosen().box.width).toBe(200);
  expect(chosen().box.height).toBeGreaterThan(100);
});
