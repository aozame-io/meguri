/** A page that is a table: written in with the keys, chosen with the pointer, and made into a chart. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { newDiagram } from '../../core/src/model';
import type { DiagramEditorProps } from '../src/diagramEditorProps';
import { clear, click, key, open } from './editorStage';

setupDom();
afterEach(clear);

const COSTS = 'name,cost\r\n"tea",3\r\nbread,2\r\nmilk,\r\n';
const field = (which = 'cell'): HTMLTextAreaElement => {
  const found = one(`[data-writer="${which}"] textarea`);
  if (!(found instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  return found;
};
/** The cell that has the keyboard, and what it says. */
const at = (): string => field().getAttribute('aria-label') ?? '';
async function begin(text = COSTS, props: Partial<DiagramEditorProps> = {}) {
  const editor = await open({
    defaultDiagram: await readDiagram(text, { name: 'costs.csv' }),
    ...props,
  });
  // The table is drawn a moment before it hears the keys: what is set along with that says when
  await waitFor(() => all('[data-writer="cell"] textarea[spellcheck="false"]').length > 0);
  field().focus();
  return { ...editor, text: () => writeDiagram(editor.now(), 'csv') };
}
async function type(text: string, which = 'cell'): Promise<void> {
  field(which).focus();
  field(which).value = text;
  field(which).dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
}
async function press(...names: string[]): Promise<void> {
  // oxlint-disable-next-line no-restricted-syntax -- one key after the other
  for (const name of names) {
    const parts = name.split('+');
    // oxlint-disable-next-line no-await-in-loop -- as above
    await key(parts.at(-1) ?? '', {
      ctrlKey: parts.includes('Ctrl'),
      shiftKey: parts.includes('Shift'),
    });
  }
}
async function clip(kind: 'copy' | 'cut' | 'paste', board = new DataTransfer()) {
  const event = new ClipboardEvent(kind, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: board });
  field().dispatchEvent(event);
  await flush();
  return board;
}
const said = (selector: string): (string | null)[] =>
  all(selector).map(({ textContent }) => textContent);
// The field that is written in lies over them, in a cell of its own
const shown = (): (string | null)[] => said('span[role="gridcell"]');

test('a file of CSV is a table, and only the row that is written in changes', async () => {
  const editor = await begin();
  expect(shown()).toEqual(['name', 'cost', 'tea', '3', 'bread', '2', 'milk']);
  expect(one('[role="application"]').closest('[inert]')).not.toBeNull();
  await press('ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight');
  expect(at()).toBe('B4 ');
  await type('4');
  await press('Enter');
  expect(editor.text()).toBe('name,cost\r\n"tea",3\r\nbread,2\r\nmilk,4\r\n');
  expect(at()).toBe('B5 ');
  await press('Ctrl+z');
  expect(editor.text()).toBe(COSTS);
});
test('Tab goes along a row, and Enter back to where it began', async () => {
  await begin();
  await press('Tab');
  expect(at()).toBe('B1 cost');
  await press('Enter');
  expect(at()).toBe('A2 tea');
  await press('Ctrl+End');
  expect(at()).toBe('B4 ');
});
test('Escape leaves the cell as it was, and Ctrl+S takes what is typed with it', async () => {
  const saved: string[] = [];
  await begin(COSTS, {
    onSave(diagram) {
      saved.push(writeDiagram(diagram, 'csv'));
    },
  });
  await type('no');
  await press('Escape');
  expect(at()).toBe('A1 name');
  await type('what');
  await press('Ctrl+s');
  expect(saved).toEqual([COSTS.replace('name', 'what')]);
});
test('“Open” and “Save as” reach the app around it, with what is typed', async () => {
  const heard: string[] = [];
  const hear = (event: KeyboardEvent): void => {
    heard.push(event.key);
  };
  document.addEventListener('keydown', hear);
  const editor = await begin();
  await type('what');
  await press('Ctrl+o', 'Ctrl+a');
  document.removeEventListener('keydown', hear);
  expect(heard).toEqual(['o']);
  expect(editor.now().pages[0]?.cells?.rows[0]?.[0]).toBe('what');
});
const menuItem = async (menu: string, item: string): Promise<void> => {
  await click(menu);
  await click(item);
  await flush();
};
/** Pulls the corner by so much. Nothing is laid out here: the table begins at the corner of the window. */
async function pullCorner(x: number, y: number): Promise<void> {
  const send = (kind: string, target: EventTarget): boolean =>
    target.dispatchEvent(
      new PointerEvent(kind, { clientX: x, clientY: y, pointerId: 1, bubbles: true }),
    );
  send('pointerdown', one('[data-grip="corner"]'));
  send('pointermove', document);
  await flush();
  send('pointerup', document);
  await flush();
}
test('what is chosen goes on where its corner is pulled to', async () => {
  const editor = await begin('id,cost\nA-01,=2*B9\n');
  await press('ArrowDown', 'Shift+ArrowRight');
  // The letters and the names of the columns are 50 high, and each row 26
  await pullCorner(60, 50 + 26 * 2 + 5);
  expect(editor.now().pages[0]?.cells?.rows).toEqual([
    ['id', 'cost'],
    ['A-01', '=2*B9'],
    ['A-02', '=2*B10'],
    ['A-03', '=2*B11'],
  ]);
  await press('Ctrl+z');
  expect(editor.now().pages[0]?.cells?.rows).toHaveLength(2);
  await press('Ctrl+Home');
  await type('Mon');
  await press('Enter', 'ArrowUp');
  await pullCorner(780, 40);
  expect(editor.now().pages[0]?.cells?.rows[0]?.slice(0, 3)).toEqual(['Mon', 'Tue', 'Wed']);
});
test('a double click on the corner goes as far as the column beside it', async () => {
  const editor = await begin('a,b\n1,=A2\n2,\n3,\n');
  await press('ArrowDown', 'ArrowRight');
  one('[data-grip="corner"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await flush();
  expect(editor.text()).toBe('a,b\n1,=A2\n2,=A3\n3,=A4\n');
});
test('numbers get a look, which a number below takes on, and copies carry', async () => {
  const editor = await begin();
  const looks = () => editor.now().pages[0]?.cells?.looks;
  await press('ArrowDown', 'ArrowRight', 'Shift+ArrowDown');
  await menuItem('Number format', '$1,234 (dollars)');
  expect(at()).toBe('B2 $3');
  await menuItem('Number format', 'More decimals');
  expect(shown()).toContain('$2.0');
  await press('ArrowDown', 'ArrowDown');
  await type('4');
  await press('Enter', 'ArrowUp');
  expect(at()).toBe('B4 $4.0');
  expect(looks()).toEqual([{ cells: 'B2:B4', number: '$', digits: 1 }]);
  const board = await clip('copy');
  expect(board.getData('text/plain')).toBe('$4.0');
  await press('ArrowRight');
  await clip('paste', board);
  expect(at()).toBe('C4 $4.0');
  await menuItem('Number format', '12% (percent)');
  await type('50');
  await press('Enter', 'ArrowUp');
  expect(at()).toBe('C4 50%');
  await menuItem('Number format', 'As typed');
  expect(looks()).toEqual([{ cells: 'B2:B4', number: '$', digits: 1 }]);
});
test('cells get a color and lines, and undo takes them back', async () => {
  const editor = await begin();
  await menuItem('Color and borders of cells', 'Light green');
  await menuItem('Color and borders of cells', 'Border below');
  expect(editor.now().pages[0]?.cells?.looks).toEqual([
    { cells: 'A1', fill: '#d8f0dc', lines: 'b' },
  ]);
  expect(all('[data-sides="b"]')).toHaveLength(1);
  await press('Ctrl+z', 'Ctrl+z');
  expect(editor.now().pages[0]?.cells?.looks).toBeUndefined();
  expect(editor.text()).toBe(COSTS);
});
test('a sum is worked out, moves with a copy, and goes to other programs as its result', async () => {
  const editor = await begin();
  await press('ArrowRight', 'ArrowRight', 'ArrowDown');
  await type('＝B2*2');
  await press('Enter', 'ArrowUp');
  expect(at()).toBe('C2 6');
  expect(field().value).toBe('=B2*2');
  const board = await clip('copy');
  expect(board.getData('text/plain')).toBe('6');
  await press('ArrowDown');
  await clip('paste', board);
  expect(at()).toBe('C3 4');
  await press('Delete');
  expect(editor.now().pages[0]?.cells?.rows[2]).toEqual(['bread', '2', '']);
});
test('cells of another program are pasted, and what would run there is made a text', async () => {
  const editor = await begin();
  const board = new DataTransfer();
  board.setData('text/plain', 'a\t"b\nc"\r\n=cmd|x\t１２\r\n');
  await press('ArrowDown');
  await clip('paste', board);
  expect(editor.now().pages[0]?.cells?.rows.slice(1, 3)).toEqual([
    ['a', 'b\nc'],
    ['=cmd|x', '12'],
  ]);
  expect(editor.text()).toContain("'=cmd|x");
});
test('the bar puts the rows in order, adds them up, and filters them', async () => {
  const editor = await begin();
  await press('ArrowRight', 'ArrowDown');
  await click('Sort from the smallest');
  expect(editor.text()).toBe('name,cost\r\nbread,2\r\n"tea",3\r\nmilk,\r\n');
  await click('Sum');
  expect(editor.now().pages[0]?.cells?.rows[4]?.[1]).toBe('=SUM(B2:B4)');
  await click('Filter');
  const filter = one('[aria-label="Filter name"]');
  if (!(filter instanceof HTMLInputElement)) throw new TypeError('no field');
  filter.value = 'tea';
  filter.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  expect(shown()).toEqual(['name', 'cost', 'tea', '3', '5']);
});
test('rows and columns come and go, and sums follow them', async () => {
  const editor = await begin('a,b\n1,=A2\n');
  await click('Insert a column to the left');
  expect(editor.now().pages[0]?.cells?.rows).toEqual([
    ['', 'a', 'b'],
    ['', '1', '=B2'],
  ]);
  await click('Delete the columns');
  expect(editor.text()).toBe('a,b\n1,=A2\n');
});
test('a chart of the table goes on a page beside it, and leads back', async () => {
  const editor = await begin();
  await click('Make a chart');
  await waitFor(() => all('[role="grid"]').length === 0);
  const chart = editor.now().pages[1]?.things.find(({ kind }) => kind === 'shape');
  expect(chart?.kind === 'shape' && chart.chart?.from?.range).toBe('A1:B4');
  await waitFor(() => said('button').includes('Open the table'));
  await click('Open the table');
  await waitFor(() => all('[role="grid"]').length > 0);
});
test('an empty page becomes a table, and undo takes that back', async () => {
  const editor = await open({ defaultDiagram: newDiagram('Page 1') });
  await click('Make a table (rows and columns)');
  await waitFor(() => all('[role="grid"]').length > 0);
  expect(editor.now().pages[0]?.cells?.rows).toEqual([]);
  await click('Undo');
  expect(editor.now().pages[0]?.cells).toBeUndefined();
});
test('whoever only reads can copy, and nothing else', async () => {
  const editor = await begin(COSTS, { readOnly: true });
  expect(field().readOnly).toBe(true);
  await press('Ctrl+a', 'Delete');
  const board = await clip('cut');
  expect(board.getData('text/plain')).toContain('tea\t3');
  expect(editor.edits()).toBe(0);
});
test('of ten thousand rows only those near the window are made', async () => {
  const rows = Array.from({ length: 10_000 }, (_, i) => `${String(i)},x`);
  await begin(`n,m\n${rows.join('\n')}\n`);
  expect(all('[role="row"]').length).toBeLessThan(80);
  await press('Ctrl+End');
  expect(at()).toBe('B10001 x');
});
test('keys that come faster than the table is drawn are all taken', async () => {
  const editor = await begin();
  const strike = (name: string): void => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
  };
  ['ArrowDown', 'ArrowDown', 'ArrowRight'].forEach(strike);
  field().value = '7';
  field().dispatchEvent(new Event('input', { bubbles: true }));
  ['Enter', 'Delete', 'ArrowUp', 'ArrowUp', 'Delete'].forEach(strike);
  await flush();
  expect(editor.text()).toBe('name,cost\r\ntea,\r\nbread,7\r\nmilk,\r\n');
});

test('begins at the row that was asked for, or at the last one that there is', async () => {
  await begin(COSTS, { tableRow: 2 });
  expect(at()).toContain('A3');
  clear();
  await begin(COSTS, { tableRow: 50 });
  expect(at()).toContain('A4');
});
