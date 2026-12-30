/** SQL that changes the tables of one drawing into those of a later one. What PostgreSQL makes of it was tried with random changes. */
import { describe, expect, test } from 'bun:test';

import { databaseOf } from '../src/database/tables';
import { changeTables } from '../src/editor/changeTables';
import { diagramFromText, writeSqlChanges } from '../src/index';
import type { Diagram } from '../src/model';
import { thingId } from './ids';

const shop =
  diagramFromText(`CREATE TABLE users (id bigint PRIMARY KEY, name text, age text DEFAULT '0', mail text UNIQUE);
  CREATE TABLE orders (id bigint PRIMARY KEY, user_id bigint REFERENCES users (id));
  CREATE INDEX ON users (name);`);
const idOf = (table: string, column?: string, diagram: Diagram = shop): string => {
  const found = databaseOf(diagram).tables.find(({ name }) => name === table);
  const id =
    column === undefined ? found?.id : found?.columns.find((one) => one.name === column)?.id;
  if (id === undefined) throw new Error('not there');
  return id;
};
type Change = Parameters<typeof changeTables>[1];
/** The statements there, and those back again, without the empty lines. */
const both = (change: Change): string[][] => {
  const next = changeTables(shop, change);
  return [writeSqlChanges(shop, next), writeSqlChanges(next, shop)].map((sql) =>
    sql.split('\n').filter((line) => line !== '' && line !== 'BEGIN;' && line !== 'COMMIT;'),
  );
};

describe('the change of the tables as SQL', () => {
  test('is empty where nothing changes, and all of it or nothing else', () => {
    expect(writeSqlChanges(shop, shop)).toBe('');
    const next = changeTables(shop, (tables) => {
      tables.setKey(thingId(idOf('users', 'name')), 'NN', true);
    });
    expect(writeSqlChanges(shop, next)).toBe(`BEGIN;

-- Here goes what moves the data, before the old columns are dropped

ALTER TABLE users ALTER COLUMN name SET NOT NULL;

COMMIT;
`);
    expect(() => writeSqlChanges(shop, shop, 3)).toThrow(RangeError);
  });

  test('another name keeps the rows, and the keys go by it too', () => {
    const [there, back] = both((tables) => {
      tables.changeTable(thingId(idOf('users')), { name: 'people' });
      tables.changeColumn(thingId(idOf('users', 'mail')), { name: 'email' });
    });
    expect(there).toEqual([
      'ALTER TABLE users RENAME TO people;',
      'ALTER TABLE people RENAME COLUMN mail TO email;',
      'ALTER TABLE people RENAME CONSTRAINT users_pkey TO people_pkey;',
      'ALTER TABLE people RENAME CONSTRAINT users_mail_key TO people_email_key;',
      'ALTER INDEX users_name_idx RENAME TO people_name_idx;',
    ]);
    expect(back?.[0]).toBe('ALTER TABLE people RENAME TO users;');
  });

  test('two that change their names go by way of another', () => {
    const [there] = both((tables) => {
      tables.changeColumn(thingId(idOf('users', 'name')), { name: 'age' });
      tables.changeColumn(thingId(idOf('users', 'age')), { name: 'name' });
    });
    expect(there?.slice(0, 4)).toEqual([
      'ALTER TABLE users RENAME COLUMN name TO next__1;',
      'ALTER TABLE users RENAME COLUMN age TO next__2;',
      'ALTER TABLE users RENAME COLUMN next__1 TO age;',
      'ALTER TABLE users RENAME COLUMN next__2 TO name;',
    ]);
  });

  test('another type takes the values along, and new columns come before old ones go', () => {
    const [there, back] = both((tables) => {
      tables.changeColumn(thingId(idOf('users', 'age')), { type: 'int', standard: '0' });
      const first = tables.addColumn(thingId(idOf('users')));
      tables.changeColumn(first, { name: 'first', type: 'text' });
      tables.setKey(first, 'NN', true);
      tables.removeColumn(thingId(idOf('users', 'name')));
    });
    expect(there).toEqual([
      'DROP INDEX users_name_idx;',
      'ALTER TABLE users ADD COLUMN first text;',
      '-- Here goes what moves the data, before the old columns are dropped',
      'ALTER TABLE users DROP COLUMN name;',
      'ALTER TABLE users ALTER COLUMN age DROP DEFAULT;',
      'ALTER TABLE users ALTER COLUMN age TYPE int USING age::int;',
      'ALTER TABLE users ALTER COLUMN age SET DEFAULT 0;',
      'ALTER TABLE users ALTER COLUMN first SET NOT NULL;',
    ]);
    expect(back).toContain('CREATE INDEX users_name_idx ON users (name);');
  });

  test('what refers to a key goes before it, and comes after it', () => {
    const [there, back] = both((tables) => {
      tables.changeColumn(thingId(idOf('users', 'id')), { type: 'uuid' });
      tables.changeColumn(thingId(idOf('orders', 'user_id')), { type: 'uuid' });
    });
    expect(there?.[0]).toBe('ALTER TABLE orders DROP CONSTRAINT orders_user_id_fkey;');
    expect(there).toContain('ALTER TABLE users ALTER COLUMN id TYPE uuid USING id::text::uuid;');
    const key = 'FOREIGN KEY (user_id) REFERENCES users (id)';
    expect(there?.at(-1)).toBe(`ALTER TABLE orders ADD CONSTRAINT orders_user_id_fkey ${key};`);
    expect(back?.at(-1)).toBe(there?.at(-1) ?? '');
  });

  test('a new table is made, and dropped on the way back', () => {
    const [there, back] = both((tables) => {
      tables.changeTable(tables.addTable(), { name: 'tags' });
    });
    expect(there?.[0]).toBe('CREATE TABLE tags (');
    expect(back?.at(-1)).toBe('DROP TABLE tags;');
  });
});

test('a key is called as PostgreSQL calls it, also where a name is too long', () => {
  const table = '顧客ごとの請求書の明細の一覧と支払いの記録のための表です';
  const [number, note] = ['顧客ごとの請求書の番号のとても長い名前の列', 'b'.repeat(40)];
  const old = diagramFromText(
    `CREATE TABLE ${table} (id int PRIMARY KEY, ${number} int UNIQUE);
    CREATE TABLE ${'a'.repeat(40)} (${note} int UNIQUE, short int UNIQUE);`,
  );
  const next = changeTables(old, (tables) => {
    tables.setKey(thingId(idOf(table, 'id', old)), 'PK', false);
    tables.setKey(thingId(idOf(table, number, old)), 'UK', false);
    tables.setKey(thingId(idOf('a'.repeat(40), note, old)), 'UK', false);
    tables.setKey(thingId(idOf('a'.repeat(40), 'short', old)), 'UK', false);
  });
  // The names are those that PostgreSQL 16 gave
  expect(
    [...writeSqlChanges(old, next).matchAll(/DROP CONSTRAINT "?([^";]+)"?;/gu)].map(
      ([, name]) => name,
    ),
  ).toEqual([
    '顧客ごとの請求書の明細の一覧と支払いの_pkey',
    '顧客ごとの請求書の_顧客ごとの請求書の_key',
    `${'a'.repeat(29)}_${'b'.repeat(29)}_key`,
    `${'a'.repeat(40)}_short_key`,
  ]);
});

test('a value alone changes without another type, and a table that goes takes its keys along', () => {
  const [there] = both((tables) => {
    tables.changeColumn(thingId(idOf('users', 'age')), { standard: "'1'" });
    tables.removeTable(thingId(idOf('orders')));
  });
  expect(there).toEqual([
    'ALTER TABLE orders DROP CONSTRAINT orders_user_id_fkey;',
    '-- Here goes what moves the data, before the old columns are dropped',
    'DROP TABLE orders;',
    "ALTER TABLE users ALTER COLUMN age SET DEFAULT '1';",
  ]);
  const [gone] = both((tables) => {
    tables.changeColumn(thingId(idOf('users', 'age')), { standard: '' });
  });
  expect(gone).toEqual(['ALTER TABLE users ALTER COLUMN age DROP DEFAULT;']);
});
