/** Cells that come from a spreadsheet: into a table that is there, and as a new one. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { cellTextsOf } from '../src/editor/cellTexts';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { stampOf } from '../src/editor/templates';
import { newDiagram, plain } from '../src/model';
import { familyOf } from '../src/shapes/place';
import { gridOf, isTable } from '../src/shapes/tables';
import { thingId } from './ids';

const nothing = (): void => undefined;
function start() {
  const editor = createEditor(newDiagram(), {
    measure: guessed,
    onChange: nothing,
    onDraw: nothing,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: nothing,
  });
  const grid = () => {
    const { things } = editor.page();
    const table = things.find(isTable);
    return table && gridOf(familyOf(things), table);
  };
  const choose = (...at: [number, number][]): void => {
    editor.select(at.map(([row, column]) => thingId(grid()?.cells[row]?.[column]?.id ?? '')));
  };
  const texts = () => grid()?.cells.map((row) => row.map(({ text }) => plain(text)));
  return { editor, commands, grid, choose, texts };
}
const withTable = () => {
  const all = start();
  all.commands.add(stampOf('table', ''), { x: 300, y: 300 });
  return all;
};

test('a cell with a line, a tab or a quote in it stands in quotes', () => {
  expect(cellTextsOf('a\tb\n\t"c\nd"\n"say ""hi"""\te "f"')).toEqual([
    ['a', 'b'],
    ['', 'c\nd'],
    ['say "hi"', 'e "f"'],
  ]);
});

test('they go in from the chosen cell on, and the table grows, all in one step', async () => {
  const { editor, commands, grid, choose, texts } = withTable();
  choose([1, 1]);
  await commands.paste('a\tb\tc\r\nd\te\tf\r\ng\th\t\r\n');
  expect(texts()).toEqual([
    ['', '', '', ''],
    ['', 'a', 'b', 'c'],
    ['', 'd', 'e', 'f'],
    ['', 'g', 'h', ''],
  ]);
  expect([grid()?.table.box.width, grid()?.table.box.height]).toEqual([240, 160]);
  expect(editor.selection()).toHaveLength(9);
  editor.undo();
  expect(texts()).toEqual([
    ['', '', ''],
    ['', '', ''],
    ['', '', ''],
  ]);
});

test('one text goes into all chosen cells', async () => {
  const { commands, choose, texts } = withTable();
  choose([0, 0], [1, 1]);
  await commands.paste('yes');
  expect(texts()).toEqual([
    ['yes', 'yes', ''],
    ['yes', 'yes', ''],
    ['', '', ''],
  ]);
});

test('without a table they become one; a text with a tab in it does not', async () => {
  const { editor, commands, texts, grid } = start();
  await commands.paste('Name\tAge\nKen\t30');
  expect(texts()).toEqual([
    ['Name', 'Age'],
    ['Ken', '30'],
  ]);
  expect(editor.selection()).toEqual([thingId(grid()?.table.id ?? '')]);
  const other = start();
  await other.commands.paste('if (a)\n\tgo();');
  expect(other.grid()).toBeUndefined();
  expect(other.editor.page().things).toHaveLength(2);
});
