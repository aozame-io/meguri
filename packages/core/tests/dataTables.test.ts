/** The tables of a database as they are changed in the editor: columns, keys, and what they refer to. */
import { describe, expect, test } from 'bun:test';

import { DATA_TABLE, stampOf } from '../src/editor/templates';
import { writeSql } from '../src/index';
import { plain, type Shape } from '../src/model';
import { thingId } from './ids';
import { open, told } from './toldEditor';

const SHOP = `CREATE TABLE users (id bigserial PRIMARY KEY, name text);
  CREATE TABLE orders (id bigint PRIMARY KEY, note text, user_id int);
  CREATE TABLE lines (order_id bigint REFERENCES orders (id), at int, PRIMARY KEY (order_id, at));`;
/** The editor with the tables, one of them or one of its columns chosen. */
function shop(chosen: string) {
  const all = told(SHOP);
  const choose = (text: string): void => {
    all.editor.select([all.shape(text).id]);
  };
  choose(chosen);
  const rows = (of: string): string[] => {
    const table = all.shape(of);
    return all
      .things()
      .filter((one): one is Shape => one.kind === 'shape' && one.parent === table.id)
      .toSorted((a, b) => a.box.y - b.box.y)
      .map(({ text }) => plain(text));
  };
  const sql = (): string => writeSql(all.editor.diagram());
  return { ...all, choose, rows, sql };
}

describe('columns', () => {
  test('are changed one by one, and the row says it', () => {
    const { commands, rows } = shop('name: text');
    commands.changeColumn({ name: 'full_name', type: 'varchar(20)' });
    commands.changeColumn({ standard: "''", note: 'As it is said' });
    commands.keyColumn('NN', true);
    commands.keyColumn('UK', true);
    expect(rows('users')).toEqual([
      'PK  id: bigserial',
      "UK, NN  full_name: varchar(20) = ''  (As it is said)",
    ]);
    commands.keyColumn('UK', false);
    commands.keyColumn('PK', true);
    expect(commands.dataTable()?.column?.keys).toContain('PK');
    expect(commands.dataTable()?.column?.keys).not.toContain('UK');
  });
  test('make the table wider when they need it', () => {
    const { commands, shape, editor } = shop('name: text');
    const before = shape('users').box.width;
    commands.changeColumn({ note: 'What is said in letters, and on the parcels that go out' });
    const table = shape('users');
    expect(table.box.width).toBeGreaterThan(before);
    const row = editor.page().things.find((one) => one.id === commands.dataTable()?.column?.id);
    expect(row?.kind === 'shape' && row.box.width).toBe(table.box.width);
  });
  test('are added below the chosen one, or at the end', () => {
    const { commands, rows, choose, shape, editor } = shop('PK  id: bigserial');
    const before = shape('users').box.height;
    commands.addColumn();
    expect(rows('users')).toEqual(['PK  id: bigserial', 'column: text', 'name: text']);
    expect(commands.dataTable()?.column?.name).toBe('column');
    choose('users');
    commands.addColumn();
    expect(rows('users').at(-1)).toBe('column_2: text');
    expect(editor.scene().placed.get(shape('users').id)?.shape.box.height).toBeGreaterThan(before);
  });
  test('change places, as far as there are some', () => {
    const { commands, rows } = shop('note: text');
    expect([commands.canMoveColumn(-1), commands.canMoveColumn(1)]).toEqual([true, true]);
    commands.moveColumn(1);
    expect(rows('orders').at(-1)).toBe('note: text');
    expect(commands.canMoveColumn(1)).toBe(false);
    commands.moveColumn(1);
    expect(rows('orders').at(-1)).toBe('note: text');
    commands.moveColumn(-1);
    commands.moveColumn(-1);
    expect(rows('orders')[0]).toBe('note: text');
  });
  test('go with the lines at them, but not the last one', () => {
    const { commands, rows, lines, choose } = shop('PK, FK  order_id: bigint');
    expect(lines()).toHaveLength(1);
    commands.removeColumn();
    expect(lines()).toHaveLength(0);
    expect(rows('lines')).toEqual(['PK  at: int']);
    choose('PK  at: int');
    commands.removeColumn();
    expect(rows('lines')).toEqual(['PK  at: int']);
  });
});

test('a table has a name and a note', () => {
  const { commands, texts } = shop('users');
  commands.nameTable({ name: 'people' });
  commands.nameTable({ note: 'Who buys' });
  expect(texts()).toContain('people  (Who buys)');
  commands.nameTable({ note: '' });
  expect(texts()).toContain('people');
});

describe('a reference', () => {
  test('is chosen for a column, with its line and its type', () => {
    const { commands, choose, shape, lines, sql, joins } = shop('user_id: int');
    commands.referTo(shape('users').id);
    expect(joins()).toContain('PK  id: bigserial>FK  user_id: bigint');
    expect(lines().at(-1)?.start.head).toBe('ERzeroToOne');
    commands.setOnDelete('CASCADE');
    expect(commands.dataTable()?.onDelete).toBe('CASCADE');
    expect(sql()).toContain('FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE');
    // A column that has to be filled in needs the other row
    commands.keyColumn('NN', true);
    expect(lines().at(-1)?.start.head).toBe('ERmandOne');
    commands.setOnDelete('');
    expect(sql()).not.toContain('ON DELETE');
    choose('FK, NN  user_id: bigint');
    commands.referTo(shape('orders').id);
    expect(lines()).toHaveLength(2);
    commands.referTo(undefined);
    expect(lines()).toHaveLength(1);
    expect(commands.dataTable()?.column?.keys).toEqual(['NN']);
  });
  test('goes with the foreign key', () => {
    const { commands, lines } = shop('PK, FK  order_id: bigint');
    commands.keyColumn('FK', false);
    expect(lines()).toHaveLength(0);
  });
  test('is added with a column for each part of the key', () => {
    const { commands, shape, rows, sql, choose, lines } = shop('users');
    commands.addReference(shape('orders').id);
    expect(rows('users').at(-1)).toBe('FK, NN  order_id: bigint');
    choose('users');
    commands.addReference(shape('lines').id);
    expect(rows('users').slice(-2)).toEqual([
      'FK, NN  line_order_id: bigint',
      'FK, NN  line_at: int',
    ]);
    expect(sql()).toContain('FOREIGN KEY (line_order_id, line_at) REFERENCES lines (order_id, at)');
    expect(lines()).toHaveLength(3);
  });
  test('of a table to itself is one to the parent, which the first has not', () => {
    const { commands, shape, rows, sql } = shop('users');
    commands.addReference(shape('users').id);
    expect(rows('users').at(-1)).toBe('FK  parent_id: bigint');
    expect(sql()).toContain('ALTER TABLE users ADD FOREIGN KEY (parent_id) REFERENCES users (id);');
  });
});

describe('the table from the list', () => {
  test('is one of a database, and does not go into another one', () => {
    const { commands, editor, things } = open();
    expect(commands.hasDataTables()).toBe(false);
    commands.addToMiddle(stampOf(DATA_TABLE, 'Table'));
    const first = commands.dataTable();
    expect(first?.table.columns.length).toBeGreaterThan(0);
    commands.addToMiddle(stampOf(DATA_TABLE, 'Table'));
    expect(commands.dataTable()?.tables).toHaveLength(2);
    expect(things().filter((one) => one.parent === first?.table.id)).toHaveLength(
      first?.table.columns.length ?? 0,
    );
    expect(commands.hasDataTables()).toBe(true);
    expect(writeSql(editor.diagram())).toContain('CREATE TABLE table_name (');
    // Two with one name
    expect(commands.databaseProblems().map(({ kind }) => kind)).toEqual(['sameTable']);
  });
});

test('nothing happens where no table is chosen, or where nothing can be changed', () => {
  const { commands, editor } = shop('users');
  const users = commands.dataTable()?.table.id ?? '';
  const all = (): void => {
    commands.nameTable({ name: 'x' });
    commands.changeColumn({ name: 'x' });
    commands.keyColumn('PK', true);
    commands.addColumn();
    commands.removeColumn();
    commands.moveColumn(1);
    commands.referTo(users);
    commands.setOnDelete('CASCADE');
    commands.addReference(users);
  };
  editor.select([]);
  const before = editor.diagram();
  all();
  expect(commands.canMoveColumn(1)).toBe(false);
  expect(editor.diagram()).toBe(before);
  // Two at once are no table either
  editor.select(
    editor
      .page()
      .things.slice(0, 3)
      .map(({ id }) => id),
  );
  expect(commands.dataTable()).toBeUndefined();
});

describe('a line between two tables', () => {
  const chosen = () => {
    const all = shop('user_id: int');
    all.commands.referTo(all.shape('users').id);
    all.commands.setOnDelete('CASCADE');
    const line = (): string => all.lines().at(-1)?.id ?? '';
    all.editor.select([thingId(line())]);
    return { ...all, line };
  };
  test('says what it stands for, and the column behind it is changed by it', () => {
    const { commands, rows, lines } = chosen();
    expect(commands.relation()).toMatchObject({
      child: { name: 'orders' },
      parent: { name: 'users' },
      column: { name: 'user_id' },
      onDelete: 'CASCADE',
    });
    commands.keyColumn('UK', true);
    expect(rows('orders').at(-1)).toBe('FK, UK  user_id: bigint');
    expect(lines().at(-1)?.end.head).toBe('ERzeroToOne');
    commands.keyColumn('UK', false);
    commands.keyColumn('NN', true);
    expect([lines().at(-1)?.start.head, lines().at(-1)?.end.head]).toEqual([
      'ERmandOne',
      'ERzeroToMany',
    ]);
  });
  test('gets another column or table, and stays chosen', () => {
    const { commands, rows, shape, editor, line } = chosen();
    commands.referBy(shape('note: text').id);
    expect(rows('orders').slice(1)).toEqual(['FK  note: bigint', 'user_id: bigint']);
    expect(editor.selection()).toEqual([thingId(line())]);
    expect(commands.relation()).toMatchObject({ column: { name: 'note' }, onDelete: 'CASCADE' });
    commands.referTo(shape('orders').id);
    expect(commands.relation()).toMatchObject({ parent: { name: 'orders' }, onDelete: 'CASCADE' });
    expect(editor.selection()).toEqual([thingId(line())]);
  });
  test('is deleted together with the foreign key', () => {
    const { commands, rows, lines } = chosen();
    commands.remove();
    expect(lines()).toHaveLength(1);
    expect(rows('orders').at(-1)).toBe('user_id: bigint');
  });
});

test('a column that is moved by the keys takes its table along, or changes its place in it', () => {
  const { commands, shape, editor } = shop('name: text');
  const before = { table: shape('users').box, row: shape('name: text').box };
  commands.nudge({ x: 10, y: 0 });
  expect(editor.scene().family.byId.get(shape('name: text').id)?.parent).toBe(shape('users').id);
  expect(shape('name: text').box.x).toBe(before.row.x);
  commands.nudge({ x: 500, y: 0 });
  expect(shape('name: text').box.x).toBe(before.row.x);
  expect(shape('users').box.x).toBeGreaterThanOrEqual(before.table.x);
});
