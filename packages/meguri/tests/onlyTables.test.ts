/** The editor of an app that takes only the tables of a database. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { databaseOf, diagramFromText } from '../../core/src/index';
import { canvas, clear, click, drag, open, pointer, onScreen, thing, type } from './editorStage';

setupDom();
afterEach(clear);

const defaultDiagram = diagramFromText(`CREATE TABLE users (id bigint PRIMARY KEY, name text);
  CREATE TABLE orders (id bigint PRIMARY KEY, note text);`);
const start = async () => {
  const opened = await open({ defaultDiagram, only: 'database' });
  return { ...opened, database: () => databaseOf(opened.now()) };
};

test('there is a button for a table, and nothing else to draw with', async () => {
  const { database } = await start();
  const tools = one('[aria-label="Diagram tools"]').textContent;
  const names = all('button').map((el) => el.getAttribute('aria-label') ?? el.textContent);
  expect(names).toContain('Add a table');
  expect(names.filter((name) => ['Rectangle', 'Freehand', 'Pen', 'Text'].includes(name))).toEqual(
    [],
  );
  expect(tools).toContain('Insert from SQL');
  expect(tools).not.toContain('Start from a template');
  await click('Add a table');
  await type('tags');
  one('[role="application"] [role="textbox"]').blur();
  await flush();
  expect(database().tables.map(({ name }) => name)).toEqual(['users', 'orders', 'tags']);
});

test('a table has no handles, and a column is changed in the panel instead of as a text', async () => {
  const { database, now } = await start();
  const [users] = database().tables;
  const column = users?.columns[1]?.id ?? '';
  const box = now().pages[0]?.things.find(({ id }) => id === users?.id);
  if (box?.kind !== 'shape') throw new Error('no table');
  const at: [number, number] = [box.box.x + 20, box.box.y + 10];
  await drag(thing(users?.id ?? ''), [at]);
  expect(all('[data-handle]')).toEqual([]);
  expect(all('[data-side]').length).toBeGreaterThan(0);
  const row: [number, number] = [box.box.x + 20, box.box.y + box.box.height - 8];
  const [clientX, clientY] = onScreen(...row);
  pointer('pointerdown', thing(column), [clientX, clientY]);
  pointer('pointerup', canvas(), [clientX, clientY]);
  thing(column).dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX, clientY }));
  await flush();
  expect(all('[role="application"] [role="textbox"]')).toEqual([]);
  const labels = all('aside label').map(({ textContent }) => textContent);
  expect(labels.some((text) => text.startsWith('Type'))).toBe(true);
});

test('a double click beside the tables adds one', async () => {
  const { database } = await start();
  const [clientX, clientY] = onScreen(-300, -300);
  pointer('pointerdown', canvas(), [clientX, clientY]);
  pointer('pointerup', canvas(), [clientX, clientY]);
  canvas().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX, clientY }));
  await flush();
  expect(database().tables).toHaveLength(3);
});

test('an arrow of a table that is dragged to another one makes that refer to it', async () => {
  const { database, now } = await start();
  const [users, orders] = database().tables;
  const box = (id = '') => {
    const found = now().pages[0]?.things.find((one_) => one_.id === id);
    if (found?.kind !== 'shape') throw new Error('no table');
    return found.box;
  };
  const at = (id = ''): [number, number] => [box(id).x + 20, box(id).y + 10];
  await drag(thing(users?.id ?? ''), [at(users?.id)]);
  await drag(one('[data-side="e"]'), [at(users?.id), [-200, -200], at(orders?.id)]);
  expect(database().references).toMatchObject([{ from: orders?.id, to: users?.id }]);
  expect(database().tables[1]?.columns.at(-1)?.name).toBe('user_id');
});

test('a text without tables is told to be none', async () => {
  const { edits } = await start();
  const field = one('dialog textarea');
  if (!(field instanceof HTMLTextAreaElement)) throw new Error('no field');
  field.value = 'flowchart LR\n a --> b';
  await click('Insert');
  expect(document.body.textContent).toContain('Only the tables of a database can be put here');
  expect(edits()).toBe(0);
});

test('whoever pulls at a column pulls the table', async () => {
  const { database, now } = await start();
  const table = database().tables[1];
  const things = () => now().pages[0]?.things ?? [];
  const boxOf = (id = '') => {
    const found = things().find((thing_) => thing_.id === id);
    if (found?.kind !== 'shape') throw new Error('no shape');
    return found;
  };
  const row = table?.columns[1]?.id ?? '';
  const [before, own] = [boxOf(table?.id).box, boxOf(row)];
  const at = (by: number): [number, number] => [before.x + 20 + by, before.y + before.height - 8];
  await drag(thing(row), [at(0), at(200), at(400)]);
  expect(boxOf(table?.id).box.x - before.x).toBeGreaterThan(300);
  expect(boxOf(row).parent).toBe(own.parent);
  expect(boxOf(row).box).toEqual(own.box);
  // A copy of it is one of the table as well
  await drag(thing(row), [at(400), at(700), at(900)], { altKey: true });
  expect(database().tables).toHaveLength(3);
});

test('without room for both, the keyboard goes along to the column and back', async () => {
  const { database } = await start();
  const [users] = database().tables;
  const box = thing(users?.id ?? '');
  pointer('pointerdown', box, onScreen(20, 10));
  pointer('pointerup', canvas(), onScreen(20, 10));
  await flush();
  const name = () => one('aside [aria-label="Columns of the table"] li:last-child button');
  // No stylesheet is there to put the table out of sight
  const side = name().closest('section')?.parentElement;
  if (!side) throw new Error('no table in the panel');
  side.style.display = 'none';
  name().focus();
  name().click();
  await flush();
  expect(document.activeElement?.textContent).toBe('Back to the table');
  side.style.display = '';
  await click('Back to the table');
  expect(document.activeElement).toBe(name());
});

test('SQL stands beside the tables, and what is added comes into it', async () => {
  await start();
  await click('Edit as SQL');
  expect(all('button').map((el) => el.textContent)).not.toContain('Make a text of this page');
  await click('Make SQL of the tables');
  const sql = (): string => {
    const field = one('aside textarea');
    return field instanceof HTMLTextAreaElement ? field.value : '';
  };
  expect(sql()).toContain('CREATE TABLE orders (');
  await click('Add a table');
  await type('tags');
  one('[role="application"] [role="textbox"]').blur();
  await flush();
  expect(sql()).toContain('CREATE TABLE tags (');
});
test('SQL has to wait for the first table', async () => {
  await open({ only: 'database' });
  await click('Edit as SQL');
  expect(one('aside').textContent).toContain('There is nothing on this page yet.');
  await click('Add a table');
  await type('tags');
  one('[role="application"] [role="textbox"]').blur();
  await flush();
  await click('Make SQL of the tables');
  const field = one('aside textarea');
  expect(field instanceof HTMLTextAreaElement && field.value).toContain('CREATE TABLE tags (');
});
