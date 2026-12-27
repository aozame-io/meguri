/** The editor of an app that takes nothing but the tables of a database: what comes in, and how tables come to refer to each other. */
import { describe, expect, test } from 'bun:test';

import { overlaps } from '../src/canvas/geometry';
import { DATA_TABLE, stampOf } from '../src/editor/templates';
import { databaseOf, diagramFromText } from '../src/index';
import { open } from './toldEditor';

const SHOP = `CREATE TABLE users (id bigserial PRIMARY KEY, name text);
  CREATE TABLE orders (id bigint PRIMARY KEY, note text, user_id int);`;
function shop(sql = SHOP) {
  const all = open(diagramFromText(sql), 'database');
  /** Each table with its columns, and who refers to whom. */
  const seen = () => {
    const { tables, references } = databaseOf(all.editor.diagram());
    const named = (id: string): string => tables.find((table) => table.id === id)?.name ?? '';
    return {
      tables: tables.map(({ name, columns }) => [name, ...columns.map((one) => one.name)]),
      refers: references.map(({ from, to, columns }) => {
        const own = tables.flatMap((table) => table.columns);
        const by = columns.map((id) => own.find((one) => one.id === id)?.name).join(', ');
        return `${named(from)}.${by} > ${named(to)}`;
      }),
    };
  };
  const id = (text: string): string => all.shape(text).id;
  return { ...all, seen, id };
}

describe('what may come to the page', () => {
  test('is a table, also from SQL, and nothing else', async () => {
    const { editor, commands, seen } = shop();
    const before = editor.diagram();
    commands.add('rectangle', { x: 900, y: 900 });
    commands.addToMiddle(stampOf('umlClass', 'Class'));
    await commands.paste('Just a text', { x: 900, y: 900 });
    await commands.paste('flowchart LR\n a --> b');
    expect(editor.diagram()).toBe(before);
    commands.addToMiddle(stampOf(DATA_TABLE, ''));
    await commands.paste('CREATE TABLE tags (\n  id int PRIMARY KEY,\n  word text\n);');
    expect(seen().tables.map(([name]) => name)).toEqual(['users', 'orders', 'table_name', 'tags']);
  });
  test('is no other form for what is there, and no page with anything else', () => {
    const { editor, commands, id } = shop();
    const before = editor.diagram();
    editor.select([id('name: text')]);
    commands.reform('ellipse');
    commands.addSlide('Slide', 'cover');
    expect(editor.diagram()).toBe(before);
    editor.addPage('Another');
    expect(editor.diagram().pages).toHaveLength(2);
  });
  test('leaves what was there before, and copies of tables', () => {
    const { editor, commands, seen, id } = shop();
    editor.select([id('users')]);
    commands.duplicate();
    commands.addColumn();
    expect(seen().tables.at(-1)).toEqual(['users', 'id', 'name', 'column']);
    editor.undo();
    editor.undo();
    expect(seen().tables).toHaveLength(2);
  });
});

describe('a new table', () => {
  test('has a name of its own, which is typed next', () => {
    const { editor, commands, seen } = shop();
    commands.addTable();
    commands.addTable({ x: 900, y: 900 });
    expect(seen().tables.slice(2)).toEqual([
      ['table_name', 'id', 'name'],
      ['table_name_2', 'id', 'name'],
    ]);
    expect(editor.state().typing).toBe(editor.selection()[0]);
  });
  test('stands clear of the others, also with one of them chosen', () => {
    const { editor, commands, things, id } = shop();
    editor.select([id('users')]);
    Array.from({ length: 4 }).forEach(() => commands.addTable());
    const boxes = things().flatMap((one) =>
      one.kind === 'shape' && one.container ? [one.box] : [],
    );
    expect(boxes).toHaveLength(6);
    const covered = boxes.filter((one, i) =>
      boxes.slice(i + 1).some((other) => overlaps(one, other)),
    );
    expect(covered).toEqual([]);
  });
  test('beside another one refers to it, in one step', () => {
    const { editor, commands, seen, id } = shop();
    commands.continue('e', id('users'));
    expect(seen().tables.at(-1)).toEqual(['table_name', 'id', 'name', 'user_id']);
    expect(seen().refers).toEqual(['table_name.user_id > users']);
    const [first, last] = [editor.bounds([id('users')]), editor.bounds([id('table_name')])];
    expect(last?.x).toBeGreaterThan((first?.x ?? 0) + (first?.width ?? 0));
    editor.undo();
    expect(seen().tables).toHaveLength(2);
  });
  test('comes where a line ends beside all tables', () => {
    const { commands, seen, id } = shop();
    commands.refer({ from: id('users'), to: undefined }, { x: 900, y: 900 });
    expect(seen().refers).toEqual(['table_name.user_id > users']);
  });
});

describe('a line between two tables', () => {
  test('takes the column that waits for it, whichever way it is drawn', () => {
    const [one, other] = [shop(), shop()];
    one.commands.refer({ from: one.id('users'), to: one.id('orders') });
    other.commands.refer({ from: other.id('user_id: int'), to: other.id('name: text') });
    [one, other].forEach(({ seen }) => {
      expect(seen().refers).toEqual(['orders.user_id > users']);
      expect(seen().tables[1]).toEqual(['orders', 'id', 'note', 'user_id']);
    });
    expect(one.texts()).toContain('FK  user_id: bigint');
  });
  test('adds the column where there is none, and one more for the next line', () => {
    const { commands, seen, id } = shop();
    commands.refer({ from: id('orders'), to: id('users') });
    // The orders have a column for the users, so that is what it was drawn from
    expect(seen().refers).toEqual(['orders.user_id > users']);
    commands.refer({ from: id('users'), to: id('orders') });
    expect(seen().tables[1]).toEqual(['orders', 'id', 'note', 'user_id', 'user_id_2']);
    commands.refer({ from: id('users'), to: id('users') });
    expect(seen().refers).toContain('users.parent_id > users');
  });
  test('needs a key to refer to', () => {
    const { commands, id } = shop(`${SHOP} CREATE TABLE logs (at timestamp, what text);`);
    const may = (from: string, to?: string): boolean =>
      commands.canRefer({ from: id(from), to: to === undefined ? undefined : id(to) });
    expect([may('users', 'logs'), may('users'), may('logs', 'users'), may('logs')]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(commands.canRefer({ from: undefined, to: id('users') })).toBe(false);
  });
});
