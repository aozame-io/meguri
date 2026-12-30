/** Schemas of Drizzle: read into tables, and written of them. */
import { describe, expect, test } from 'bun:test';

import {
  databaseOf,
  diagramFromText,
  followsText,
  isTold,
  readDiagram,
  withTold,
  writeDiagram,
  writeSql,
  type Diagram,
} from '../src';
import type { Dialect } from '../src/database/types';
import { isDrizzle } from '../src/drizzle/text';
import { drizzleOf } from '../src/drizzle/write';
import { leftOutOf } from '../src/internal';

const CORE = "import { pgTable } from 'drizzle-orm/pg-core';\n";
const writeDrizzle = (diagram: Diagram, dialect: Dialect = 'postgres'): string =>
  drizzleOf(databaseOf(diagram), dialect);
/** The tables, each with its columns as they stand in the rows. */
const rowsIn = (diagram: Diagram): Record<string, string[]> =>
  Object.fromEntries(
    databaseOf(diagram).tables.map(({ name, columns }) => [
      name,
      columns.map(({ keys, name: own, type, standard }) =>
        [keys.join(' '), own, type, standard]
          .filter((part) => part !== undefined && part !== '')
          .join(' | '),
      ),
    ]),
  );
const read = (text: string): Record<string, string[]> => rowsIn(diagramFromText(text));

describe('a schema of Drizzle', () => {
  test('becomes tables with their keys, values and notes', () => {
    const diagram = diagramFromText(`import { sql } from 'drizzle-orm';
import { index, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
/** Who may log in */
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  /**
   * Where we write
   */
  email: varchar('email', { length: 255 }).notNull().unique(),
  tags: text().array().default(['a', 'b c']),
  createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).defaultNow().notNull(),
});
export const posts = pgTable('posts', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  score: integer().default(-1),
  state: text().default(sql\`lower('NEW')\`),
}, (t) => [index('by_author').on(t.authorId, t.score)]);`);
    expect(rowsIn(diagram)).toEqual({
      users: [
        'PK | id | uuid | gen_random_uuid()',
        'UK NN | email | varchar(255)',
        `tags | text[] | '{a,"b c"}'`,
        'NN | created_at | timestamptz(3) | now()',
      ],
      posts: [
        'PK | id | integer | AUTO_INCREMENT',
        'FK IX1 | author_id | uuid',
        'IX1 | score | integer | -1',
        "state | text | lower('NEW')",
      ],
    });
    const { tables, references } = databaseOf(diagram);
    expect(tables[0]?.note).toBe('Who may log in');
    expect(tables[0]?.columns[1]?.note).toBe('Where we write');
    expect(references).toMatchObject([
      { onDelete: 'SET NULL', columns: [tables[1]?.columns[1]?.id] },
    ]);
  });

  test('can have helpers of its own', () => {
    expect(
      read(`import { pgTableCreator, pgSchema, customType, snakeCase } from "drizzle-orm/pg-core";
const createTable = pgTableCreator((name) => \`app_\${name}\`);
const id = () => uuid().primaryKey();
const times = { createdAt: timestamp().notNull() };
const citext = customType<{ data: string }>({ dataType() { return 'citext'; } });
const auth = pgSchema('auth');
const pattern = /^['"\`]/;
export const a = createTable("a", (d) => ({ id: id(), ...times, name: d.varchar({ length: 9 }), mail: citext() }));
export const b = auth.table('b', { one: integer(), two: integer() }, (t) => ({ pk: primaryKey({ columns: [t.one, t.two] }) }));
export const c = snakeCase.table('c', { someThing: integer(), aId: uuid().references(() => a.id) });`),
    ).toEqual({
      app_a: ['PK | id | uuid', 'NN | createdAt | timestamp', 'name | varchar(9)', 'mail | citext'],
      'auth.b': ['PK | one | integer', 'PK | two | integer'],
      c: ['some_thing | integer', 'FK | a_id | uuid'],
    });
  });

  test('of MySQL and SQLite has the types of those', () => {
    expect(
      read(`import { mysqlTable } from 'drizzle-orm/mysql-core';
export const a = mysqlTable('a', { id: bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey(),
  kind: mysqlEnum(['x', "it's"]).default('x'), at: datetime({ fsp: 3 }) });`),
    ).toEqual({
      a: [
        'PK | id | bigint unsigned | AUTO_INCREMENT',
        "kind | enum('x', 'it''s') | 'x'",
        'at | datetime(3)',
      ],
    });
    expect(
      read(`export const a = sqliteTable('a', { id: integer().primaryKey({ autoIncrement: true }),
  done: integer({ mode: 'boolean' }).default(false) }, (t) => [uniqueIndex('u').on(t.done)]);`),
    ).toEqual({ a: ['PK | id | integer | AUTO_INCREMENT', 'UK | done | boolean | false'] });
  });

  test('without foreign keys is joined by its relations, of the old and the new kind', () => {
    const tables = `${CORE}export const users = pgTable('users', { id: integer().primaryKey() });
export const posts = pgTable('posts', { id: integer().primaryKey(), userId: integer() });\n`;
    const old = `export const r = relations(posts, ({ one }) => ({ user: one(users, { fields: [posts.userId], references: [users.id] }) }));
export const s = relations(users, ({ many }) => ({ posts: many(posts) }));`;
    const next = `export const r = defineRelations({ users, posts }, (r) => ({
  posts: { user: r.one.users({ from: r.posts.userId, to: r.users.id }) },
  users: { post: r.one.posts({ from: r.users.id, to: r.posts.userId }), posts: r.many.posts() } }));`;
    [old, next].forEach((relations) => {
      const diagram = diagramFromText(tables + relations);
      expect(databaseOf(diagram).references).toHaveLength(1);
      expect(rowsIn(diagram)['posts']).toEqual(['PK | id | integer', 'FK | userId | integer']);
    });
  });

  test('says what found no place in the drawing, and where it breaks off', () => {
    expect(
      Object.fromEntries(
        leftOutOf(`${CORE}export const role = pgEnum('role', ['a']);
export const a = pgTable('a', { id: text().$defaultFn(() => nanoid()), role: role().default(first), x: integer().references(() => other.id) },
  (t) => [check('c', sql\`\${t.id} > 0\`), index().on(t.x.desc()), index().using('gin', t.id), index().on(t.id)]);`),
      ),
    ).toEqual({ pgEnum: 1, $defaultFn: 1, default: 1, check: 1, index: 2, references: 1 });
    const broken = `${CORE}export const a = pgTable('a', {\n  id: integer(,\n  b: text(\n});`;
    expect(() => diagramFromText(broken)).toThrow(
      expect.objectContaining({ name: 'DiagramError' }),
    );
    expect(() => diagramFromText(`${CORE}const a = pgTable('a', { id: text('x) });`)).toThrow(
      expect.objectContaining({ line: 2 }),
    );
    // Too deep for anybody to have written
    expect(() => diagramFromText(`${CORE}const a = pgTable('a', ${'['.repeat(50_000)}`)).toThrow(
      expect.objectContaining({ name: 'DiagramError' }),
    );
  });

  test('is only read as text: nothing in it runs', () => {
    const text = `${CORE}globalThis.ran = true;
export const a = pgTable('a', { id: text().default((() => { globalThis.ran = true; return 'x'; })()) });`;
    expect(read(text)).toEqual({ a: ['id | text'] });
    expect('ran' in globalThis).toBe(false);
  });
});

describe('a file of it', () => {
  const text = `${CORE}export const users = pgTable('users', { id: integer().primaryKey(), name: text() });`;
  test('is opened, and the drawing follows when it changes', async () => {
    const opened = await readDiagram(new File([text], 'schema.ts'));
    expect([isTold(opened), followsText(opened)]).toEqual([false, true]);
    const page = opened.pages[0];
    if (page === undefined) throw new Error('no page');
    const things = page.things.map((thing) =>
      thing.kind === 'shape' && thing.shape === 'swimlane'
        ? { ...thing, look: { ...thing.look, fill: '#ff0000' as const } }
        : thing,
    );
    const colored: Diagram = { ...opened, pages: [{ ...page, things }] };
    const next = withTold(colored, text.replace('name: text()', 'name: text(), age: integer()'));
    expect(rowsIn(next)['users']).toEqual(['PK | id | integer', 'name | text', 'age | integer']);
    expect(writeDiagram(next)).toContain('#ff0000');
    // Saved and opened again it has its text still
    const again = await readDiagram(writeDiagram(next));
    expect(leftOutOf(text)).toEqual([]);
    expect(followsText(again)).toBe(true);
  });
  test('is no other text that speaks of Drizzle', () => {
    expect(isDrizzle("import { eq } from 'drizzle-orm';\nconst a = 1;")).toBe(false);
    expect(isDrizzle("import { PgColumn } from 'drizzle-orm/pg-core';")).toBe(false);
  });
});

const SQL = `
CREATE TABLE shop.users (id bigserial PRIMARY KEY, mail character varying(255) DEFAULT 'a@b'::character varying NOT NULL UNIQUE,
  boss_id bigint REFERENCES shop.users(id) ON DELETE SET NULL, meta jsonb DEFAULT '{"a":1}', loc citext, tags text[],
  created_at timestamptz NOT NULL DEFAULT now(), price numeric(10,2) DEFAULT 0, "2nd name" text DEFAULT 'it''s');
COMMENT ON TABLE shop.users IS 'who */ may';
CREATE TABLE "index" (a int, b int, user_id bigint NOT NULL REFERENCES shop.users(id) ON DELETE CASCADE, done boolean DEFAULT false, PRIMARY KEY (a, b), UNIQUE (b, user_id));
CREATE INDEX ON "index" (user_id, done);
CREATE TABLE parts (id int PRIMARY KEY, a int, b int, FOREIGN KEY (a, b) REFERENCES "index" (a, b) ON UPDATE CASCADE);`;

describe('the tables of a drawing', () => {
  const diagram = diagramFromText(SQL);
  test('are written as a schema', () => {
    const text = writeDrizzle(diagram);
    [
      "export const shopSchema = pgSchema('shop');",
      "const citext = customType<{ data: string }>({ dataType: () => 'citext' });",
      '/** who * / may */\nexport const users = shopSchema.table(',
      "mail: varchar('mail', { length: 255 }).notNull().default('a@b').unique(),",
      "bossId: bigint('boss_id', { mode: 'number' }).references((): AnyPgColumn => users.id, { onDelete: 'set null' }),",
      "tags: text('tags').array(),",
      "createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),",
      "price: numeric('price', { precision: 10, scale: 2 }).default(sql`0`),",
      String.raw`_2ndName: text('2nd name').default('it\'s'),`,
      // No table is called like a function that the schema takes
      "export const indexTable = pgTable('index', {",
      'primaryKey({ columns: [t.a, t.b] }),',
      'unique().on(t.b, t.userId),',
      "index('index_user_id_done_idx').on(t.userId, t.done),",
      "foreignKey({ columns: [t.a, t.b], foreignColumns: [indexTable.a, indexTable.b] }).onUpdate('cascade'),",
    ].forEach((part) => {
      expect(text).toContain(part);
    });
  });
  test('say the same when the schema is read again', () => {
    const again = diagramFromText(writeDrizzle(diagram));
    // What closes a comment is written another way
    const plain = (one: Diagram): string => writeSql(one).replace('*/', '* /');
    expect(plain(again)).toBe(
      plain(diagram)
        .replace("DEFAULT 'a@b'::character varying", "DEFAULT 'a@b'")
        .replace('character varying(', 'varchar(')
        .replaceAll(/\bint\b/gu, 'integer'),
    );
    expect(writeDrizzle(again)).toBe(writeDrizzle(diagram));
  });
  test('are written for MySQL and SQLite too', () => {
    const mysql = writeDrizzle(diagram, 'mysql');
    expect(mysql).toContain("id: bigint('id', { mode: 'number' }).primaryKey().autoincrement(),");
    expect(mysql).toContain("done: boolean('done').default(false),");
    const sqlite = writeDrizzle(diagram, 'sqlite');
    expect(sqlite).toContain("export const shopUsers = sqliteTable('shop_users', {");
    expect(sqlite).toContain("id: integer('id').primaryKey({ autoIncrement: true }),");
    expect(sqlite).toContain("done: integer('done', { mode: 'boolean' }).default(false),");
  });
  test('cannot break out of their names and values', () => {
    const wild = diagramFromText(
      // oxlint-disable-next-line no-template-curly-in-string -- it must not become a place to put something in
      "CREATE TABLE \"a'; x\" (\"${b}`\" text DEFAULT '\\', id integer DEFAULT f('`${1}'));",
    );
    const text = writeDrizzle(wild);
    expect(() => new Bun.Transpiler({ loader: 'ts' }).transformSync(text)).not.toThrow();
    expect(rowsIn(diagramFromText(text))).toEqual(rowsIn(wild));
  });
});
