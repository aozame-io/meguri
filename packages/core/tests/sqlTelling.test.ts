/** SQL that is typed beside its drawing: what somebody made of the drawing by hand stays there. */
import { describe, expect, test } from 'bun:test';

import { datumOf } from '../src/about';
import { patched, withLook } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { plain, richOf, type Shape } from '../src/model';
import { readSql } from '../src/written/sql';
import { unfinishedLine } from '../src/written/sqlUnfinished';
import { thingId } from './ids';
import { told, type Told } from './toldEditor';

const SHOP = `CREATE TABLE users (
  id bigint PRIMARY KEY,
  mail text NOT NULL,
  age int
);
CREATE TABLE orders (
  id bigint PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE
);
CREATE TABLE logs (id bigint);`;

/** A shop whose tables were moved apart, with colors on a table, a column and a line. */
function shop() {
  const all = told(SHOP);
  const { editor, things, shape, lines } = all;
  const group = things().find((one) => one.told?.text !== undefined)?.id ?? '';
  const ids = {
    users: shape('users').id,
    mail: shape('NN  mail: text').id,
    line: lines()[0]?.id ?? '',
  };
  editor.edit((page) =>
    patched(page, [ids.users], (one) =>
      one.kind === 'shape' ? { ...one, box: { ...one.box, x: 700, y: 500 } } : one,
    ),
  );
  editor.edit((page) => withLook(page, Object.values(ids), { stroke: '#f00' }));
  const spot = (name: string) => {
    const whole = things().find(({ id }) => id === group);
    const { x, y } = whole?.kind === 'shape' ? whole.box : { x: 0, y: 0 };
    const { box } = shape(name);
    return { x: x + box.x, y: y + box.y };
  };
  const strokes = (): (string | undefined)[] =>
    Object.values(ids).map((id) => {
      const found = things().find((one) => one.id === id);
      return found === undefined || found.kind === 'layer' ? undefined : found.look.stroke;
    });
  const type = (from: string | RegExp, to: string): void => {
    commands.write(thingId(group), SHOP.replace(from, to));
  };
  const { commands } = all;
  return { ...all, group, ids, spot, strokes, type };
}
const rows = ({ things, shape }: Told, table: string): string[] =>
  things()
    .filter((one): one is Shape => one.kind === 'shape' && one.parent === shape(table).id)
    .toSorted((a, b) => a.box.y - b.box.y)
    .map(({ text }) => plain(text));
const RED = ['#f00', '#f00', '#f00'];

describe('places and colors stay', () => {
  test.each([
    ['the type of a column', 'mail text', 'mail varchar(80)', 'users'],
    ['the name of a column', 'mail text', 'address text', 'users'],
    ['the name of a table', /users/gu, 'members', 'members'],
    ['the name of a table that others still call by the old one', 'users', 'members', 'members'],
    ['a new column', 'age int', 'age int,\n  born date', 'users'],
    [
      'a new table before it',
      'CREATE TABLE users',
      'CREATE TABLE a (b int);\nCREATE TABLE users',
      'users',
    ],
    [
      'the key that others refer to',
      'id bigint PRIMARY KEY,\n  mail',
      'id uuid PRIMARY KEY,\n  mail',
      'users',
    ],
    [
      'the name of that key',
      /id bigint PRIMARY KEY,\n {2}mail(?<rest>[\s\S]*)users \(id\)/u,
      'uid bigint PRIMARY KEY,\n  mail$<rest>users (uid)',
      'users',
    ],
  ])('with %s', (_, from, to, name) => {
    const all = shop();
    const [users, orders] = [all.spot('users'), all.spot('orders')];
    all.type(from, to);
    expect(all.shape(name).id).toBe(all.ids.users);
    expect([all.spot(name), all.spot('orders')]).toEqual([users, orders]);
    expect(all.strokes().filter((one) => one !== undefined && one !== '#f00')).toEqual([]);
    all.type(/users/gu, 'members');
    expect(all.strokes()).toEqual(RED);
  });
  test('the columns stand in the order of the text, one below the other', () => {
    const all = shop();
    all.type('  age int', '  age int,\n  born date');
    all.type('  mail text NOT NULL,\n  age int', '  age int,\n  born date,\n  mail text NOT NULL');
    expect(rows(all, 'users')).toEqual([
      'PK  id: bigint',
      'age: int',
      'born: date',
      'NN  mail: text',
    ]);
    const { box } = all.shape('born: date');
    expect(all.shape('NN  mail: text').box).toEqual({ ...box, y: box.y + box.height });
    expect(all.shape('users').box.height).toBe(box.y + 2 * box.height);
  });
  test('what a table was named in the drawing, and a note beside a column', () => {
    const all = shop();
    const note = (id: string, text: string): void =>
      all.editor.edit((page) => patched(page, [id], (one) => ({ ...one, text: richOf(text) })));
    note(all.ids.mail, 'NN, IX  mail: text  (where we write to)');
    note(all.ids.users, 'users  (all of them)');
    const typed = all.text().replace('mail text NOT NULL', 'mail citext UNIQUE');
    all.commands.write(thingId(all.group), typed);
    expect(all.shape('UK, IX  mail: citext  (where we write to)').id).toBe(all.ids.mail);
    all.commands.write(thingId(all.group), typed.replaceAll('users', 'people'));
    expect(all.shape('people  (all of them)').id).toBe(all.ids.users);
  });
  test('all of a session is one step, and what was gone for a while is there again', () => {
    const all = shop();
    const before = all.things();
    all.type(/CREATE TABLE users[\s\S]*?;\n/u, '');
    expect(all.lines()).toEqual([]);
    all.type('', '');
    expect(all.things()).toEqual(before);
  });
  test('what becomes of the rows', () => {
    const all = shop();
    all.type('CASCADE', 'SET NULL');
    expect(all.strokes()).toEqual(RED);
    expect(all.lines().map((line) => datumOf(line, 'onDelete'))).toEqual(['SET NULL']);
  });
});

describe('half-typed SQL leaves the drawing as it is', () => {
  test.each([
    ['', 1],
    ['  \n', 1],
    ['CREATE TABLE users (\n  id bigint,\n  mail varchar(', 3],
    [SHOP.replace('age int\n);', 'age int\n'), 1],
    [SHOP.replace('age int', 'age int,\n  plan varchar('), 5],
    [SHOP.replace('mail text', "mail text DEFAULT 'a"), 3],
    [SHOP.replace('mail text', 'mail text /* where'), 3],
    [SHOP.replace('CREATE TABLE orders', 'CREATE TABL orders'), 6],
    [SHOP.replace('CREATE TABLE orders', 'REATE TABLE orders'), 6],
    [SHOP.replace('CREATE TABLE orders', 'CREATE TABLE'), 6],
    [`${SHOP}\nCREATE`, 11],
    [`${SHOP}\nCREATE TABLE`, 11],
    [`${SHOP}\nCREATE TABLE tags`, 11],
    [`${SHOP}\nCREATE TABLE tags (`, 11],
  ])('%j', (text, line) => {
    const all = shop();
    const before = all.things();
    let wrong: unknown;
    try {
      all.commands.write(thingId(all.group), text);
    } catch (error) {
      wrong = error;
    }
    expect(wrong).toBeInstanceOf(DiagramError);
    expect(wrong).toHaveProperty('line', line);
    expect(all.things()).toBe(before);
  });
  test('every beginning of a text is either read or refused, and takes no table away', () => {
    const all = shop();
    const added =
      "\nCREATE TABLE tags (\n  id int PRIMARY KEY,\n  name varchar(20) DEFAULT 'a, (b' NOT NULL\n);";
    Array.from(added, (_, i) => `${SHOP}${added.slice(0, i + 1)}`).forEach((text) => {
      try {
        all.commands.write(thingId(all.group), text);
      } catch (error) {
        if (!(error instanceof DiagramError)) throw error;
      }
      const texts = new Set(all.texts());
      expect(['users', 'orders', 'logs'].filter((name) => !texts.has(name))).toEqual([]);
      expect(all.strokes()).toEqual(RED);
    });
    expect(all.shape("NN  name: varchar(20) = 'a, (b'").kind).toBe('shape');
  });
  test('another kind of text can take its place', () => {
    const all = shop();
    all.commands.write(thingId(all.group), 'flowchart TD\n  a --> b');
    expect(all.joins()).toEqual(['a>b']);
  });
  test('a dump with something in it that cannot be told from that can still be changed', () => {
    const dump = `\\connect shop\n${SHOP}`;
    const all = told(dump);
    const group = all.things().find((one) => one.told?.text !== undefined)?.id ?? '';
    all.commands.write(thingId(group), dump.replace('mail', 'post'));
    expect(all.shape('NN  post: text').kind).toBe('shape');
  });
});

test('statements that are whole', () => {
  const whole = [
    'BEGIN;\nCREATE TABLE IF NOT EXISTS "a b" (id int);\nCOMMIT;',
    'CREATE TABLE a (id int)\nGO\nCREATE TABLE b (id int)\nGO',
    'CREATE TEMP TABLE a AS SELECT 1;\nCREATE OR REPLACE VIEW b AS SELECT 1;',
    "CREATE FUNCTION f() RETURNS int AS $$ BEGIN; ' ( $$ LANGUAGE sql;\nCREATE TABLE a (b int);",
    "-- it's (\nCREATE TABLE a (b int) /* ( */",
  ];
  expect(whole.map(unfinishedLine)).toEqual(whole.map(() => undefined));
});
test('tables without a sign between them', () => {
  const { nodes } = readSql('CREATE TABLE a (id int)\nCREATE TABLE b (id int)');
  expect(nodes.map(({ id }) => id)).toEqual(['a', 'b']);
});
