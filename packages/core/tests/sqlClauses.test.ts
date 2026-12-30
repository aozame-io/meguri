/** What goes and what stays in a statement of SQL when the drawing changes one part of it. */
import { expect, test } from 'bun:test';

import { plain } from '../src/model';
import { thingIds } from './ids';
import { told, type Told } from './toldEditor';

/** Chooses the column that says so, keys and all. */
const choose = ({ things, editor }: Told, row: string, table = 0): void => {
  const found = things().filter((one) => one.kind === 'shape' && plain(one.text).endsWith(row));
  editor.select(thingIds(found[table]?.id ?? ''));
};

const REFERENCES = `CREATE TABLE users (id int PRIMARY KEY);
CREATE TABLE orders (
  a int REFERENCES users (id) MATCH FULL ON DELETE SET NULL ON UPDATE NO ACTION NOT DEFERRABLE INITIALLY IMMEDIATE NOT NULL,
  b int REFERENCES users ON DELETE CASCADE DEFERRABLE DEFAULT 3
);`;
test('a reference goes with all that is said of it, and nothing else does', () => {
  const all = told(REFERENCES);
  all.editor.select(all.lines().map(({ id }) => id));
  all.commands.remove();
  expect(all.text()).toBe(`CREATE TABLE users (id int PRIMARY KEY);
CREATE TABLE orders (
  a int NOT NULL,
  b int DEFAULT 3
);`);
});

test('the last column goes without the comma before it, and remarks stay with theirs', () => {
  const all = told(`CREATE TABLE a (
  id int, -- one
  -- about n
  n text, -- two
  CHECK (id > 0),
  z int -- three
); -- end
SELECT 1; -- not ours`);
  choose(all, 'z: int');
  all.commands.removeColumn();
  choose(all, 'id: int');
  all.commands.addColumn();
  all.commands.changeColumn({ name: 'k' });
  expect(all.text()).toBe(`CREATE TABLE a (
  id int, -- one
  k text,
  -- about n
  n text, -- two
  CHECK (id > 0)
); -- end
SELECT 1; -- not ours`);
});

const MYSQL = `CREATE TABLE a (id int COMMENT 'x', name longtext);
CREATE TABLE b (id int, name varchar(9)) ENGINE=InnoDB;`;
test('MySQL has the beginning of a long text in an index, and the note in the column', () => {
  const all = told(MYSQL);
  choose(all, 'name: longtext');
  all.commands.keyColumn('IX', true);
  choose(all, 'name: varchar(9)');
  all.commands.keyColumn('IX', true);
  // The other table has a column of that name with a note
  choose(all, 'id: int');
  all.commands.changeColumn({ note: 'here' });
  expect(all.text()).toBe(`CREATE TABLE a (id int COMMENT 'x', name longtext);
CREATE TABLE b (id int COMMENT 'here', name varchar(9)) ENGINE=InnoDB;

CREATE INDEX a_name_idx ON a (name(255));
CREATE INDEX b_name_idx ON b (name);`);
});
test('and PostgreSQL has all of it', () => {
  const all = told('CREATE TABLE a (id serial, name text);');
  choose(all, 'name: text');
  all.commands.keyColumn('IX', true);
  expect(all.text()).toEndWith('CREATE INDEX a_name_idx ON a (name);');
});
