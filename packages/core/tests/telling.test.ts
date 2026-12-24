/** Diagrams of a text, changed by their text after somebody worked on them. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { inserted, patched, withLook, withText } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { newLine, newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { writeDrawio } from '../src/file/write';
import {
  endAt,
  newDiagram,
  plain,
  richOf,
  type Diagram,
  type Line,
  type Shape,
} from '../src/model';

function open(diagram: Diagram = newDiagram()) {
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
  const things = () => editor.page().things;
  const shape = (text: string): Shape => {
    const found = things().find((one) => one.kind === 'shape' && plain(one.text) === text);
    if (found?.kind !== 'shape') throw new Error(`no shape ${text}`);
    return found;
  };
  const lines = (): Line[] => things().filter((one) => one.kind === 'line');
  const texts = (): string[] =>
    things().flatMap((one) =>
      one.kind === 'shape' && one.shape !== 'group' ? [plain(one.text)] : [],
    );
  const joins = (): string[] => {
    const named = (id: string | undefined): string =>
      plain(things().find((one) => one.id === id)?.text ?? []);
    return lines().map(({ from, to }) => `${named(from.thing)}>${named(to.thing)}`);
  };
  return { editor, commands, things, shape, lines, texts, joins };
}
function told(text: string) {
  const all = open();
  all.commands.tell(text);
  return all;
}
const FLOW = 'flowchart TD\n  a[Order] --> b[Pay]\n  b --> c[Ship]';

describe('the text of a diagram', () => {
  test('is found from the group and from each thing in it', () => {
    const { editor, commands, shape } = told(FLOW);
    expect(commands.told()?.told?.text).toBe(FLOW);
    editor.select([shape('Pay').id]);
    expect(commands.told()?.told?.text).toBe(FLOW);
    editor.select([]);
    expect(commands.told()).toBeUndefined();
  });

  test('adds, joins and takes away, and leaves alone what it still tells', () => {
    const { commands, shape, joins, texts } = told(FLOW);
    const [order, pay] = [shape('Order'), shape('Pay')];
    commands.retell('flowchart TD\n  a[Order] --> b[Pay]\n  b --> d[Pick]\n  d --> e[Bill]');
    expect(texts()).toEqual(['Order', 'Pay', 'Pick', 'Bill']);
    expect(joins()).toEqual(['Order>Pay', 'Pay>Pick', 'Pick>Bill']);
    expect([shape('Order').id, shape('Pay').id]).toEqual([order.id, pay.id]);
  });

  test('says a new text for a shape that stays the same one', () => {
    const { commands, shape } = told(FLOW);
    const { id } = shape('Pay');
    commands.retell(FLOW.replace('Pay', 'Charge'));
    expect(shape('Charge').id).toBe(id);
  });

  test('that cannot be read changes nothing', () => {
    const { commands, editor } = told(FLOW);
    const before = editor.page();
    expect(() => commands.retell('flowchart TD\n  a -->')).toThrow(DiagramError);
    expect(editor.page()).toBe(before);
  });
});

describe('what was made by hand', () => {
  test('stays, unless the text says something else about that very thing', () => {
    const { editor, commands, shape } = told(FLOW);
    const [order, ship] = [shape('Order').id, shape('Ship').id];
    editor.edit((page) => withLook(page, [order, ship], { fill: '#ff0000' }));
    editor.edit((page) => withText(page, order, richOf('Buy')));
    commands.retell(`${FLOW}\n  style c fill:#00ff00`);
    expect(shape('Buy')).toMatchObject({ id: order, look: { fill: '#ff0000' } });
    expect(shape('Ship')).toMatchObject({ id: ship, look: { fill: '#00ff00' } });
  });

  test('is its place, as long as the text lays nothing out in another way', () => {
    const { editor, commands, shape } = told(FLOW);
    const { id, box } = shape('Pay');
    editor.edit((page) =>
      patched(page, [id], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...box, x: box.x + 200 } } : thing,
      ),
    );
    commands.retell(`${FLOW}\n  style a fill:#00ff00`);
    expect(shape('Pay').box.x).toBe(box.x + 200);
    commands.retell('flowchart LR\n  a[Order] --> b[Pay]\n  b --> c[Ship]');
    expect(shape('Pay').box.y).toBe(shape('Order').box.y);
    expect(shape('Pay').box.x).toBeLessThan(shape('Ship').box.x);
  });

  test('is a shape or a line that was added, also from outside', () => {
    const { editor, commands, shape, joins, texts } = told(FLOW);
    const group = commands.told()?.id ?? '';
    const box = { x: 300, y: 0, width: 80, height: 40 };
    const note = { ...newShape('note', group, box), text: richOf('Mine') };
    const other = { ...newShape('rectangle', editor.layer(), box), text: richOf('Other') };
    const line = newLine(editor.layer(), endAt(other.id), endAt(shape('Pay').id), 'straight');
    editor.edit((page) => inserted(page, [note, other, line]));
    commands.retell('flowchart TD\n  a[Order] --> b[Paid]');
    expect(texts()).toEqual(['Order', 'Paid', 'Mine', 'Other']);
    expect(joins()).toEqual(['Order>Paid', 'Other>Paid']);
  });

  test('leaves the group just around everything', () => {
    const { commands, shape, editor } = told(FLOW);
    const group = commands.told()?.box;
    commands.retell('flowchart TD\n  a[Order]');
    expect(commands.told()?.box).toMatchObject({ x: group?.x, y: group?.y });
    const { width, height } = shape('Order').box;
    expect(commands.told()?.box).toMatchObject({ width, height });
    expect(editor.selection()).toEqual([commands.told()?.id ?? '']);
  });
});

test.each([
  ['a class', 'classDiagram\n  class A {\n    +int age\n    +name()\n  }', 'int age', 'long age'],
  ['a sequence', 'sequenceDiagram\n  Ann->>Bo: Hello\n  Bo-->>Ann: Hi', 'Hello', 'Good day'],
  ['a table', 'name,job\nAnn,CFO\nBo,IT', 'Bo,IT', 'Cy,IT'],
  ['SQL', 'CREATE TABLE a (id int);\nCREATE TABLE b (id int);', 'TABLE b', 'TABLE c'],
])('%s is made anew too, and nothing of the old one is left', (_, text, from, to) => {
  const next = text.replace(from, to);
  const { commands, texts, joins } = told(text);
  commands.retell(next);
  const fresh = told(next);
  expect(texts().toSorted()).toEqual(fresh.texts().toSorted());
  expect(joins().toSorted()).toEqual(fresh.joins().toSorted());
});

test.each([
  ['our own', writeDiagram],
  ['.drawio', writeDrawio],
])('the text and what it is about are kept in a file: %s', async (_, write) => {
  const text = 'flowchart TD\n  a["50% ; =ü"] --> b';
  const { editor } = told(text);
  const again = open(await readDiagram(write(editor.diagram())));
  const { id } = again.shape('b');
  again.editor.select([id]);
  expect(again.commands.told()?.told?.text).toBe(text);
  again.commands.retell(`${text}[New]`);
  expect(again.shape('New').id).toBe(id);
});

test('a second one of the group has a text of its own', () => {
  const { editor, commands, texts } = told(FLOW);
  commands.duplicate();
  commands.retell('flowchart TD\n  a[Only]');
  expect(texts()).toEqual(['Order', 'Pay', 'Ship', 'Only']);
  expect(editor.selection()).toHaveLength(1);
});
