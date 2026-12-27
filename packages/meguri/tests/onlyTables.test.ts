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
  expect(tools).toContain('Insert from text');
  expect(tools).not.toContain('Start from a template');
  await click('Add a table');
  await type('tags');
  one('[role="application"] [role="textbox"]').blur();
  await flush();
  expect(database().tables.map(({ name }) => name)).toEqual(['users', 'orders', 'tags']);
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
