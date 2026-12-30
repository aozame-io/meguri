/** What is changed in the drawing of a schema of Drizzle, as its code says it. */
import { describe, expect, test } from 'bun:test';

import { databaseIn } from '../src/database/tables';
import { loadDrizzle } from '../src/drizzle/later';
import { removed, withText } from '../src/editor/edits';
import { richOf, type Thing } from '../src/model';
import { isScribed } from '../src/written/scribe';
import { changes, choose } from './databaseChanges';
import { LOOSE, MYSQL_SCHEMA, SCHEMAS, SHOP, SQLITE_SCHEMA } from './drizzleEdits';
import { thingId, thingIds } from './ids';
import { sqlEdits, sqlNow } from './sqlEdits';
import { told, type Told } from './toldEditor';

await loadDrizzle();

test.each(SCHEMAS)('nothing is written anew in %j', (text) => {
  expect(isScribed(text)).toBe(true);
  expect(sqlNow(told(text))).toBe(text);
});

describe('only the names in the database change, as other code calls the ones of the program', () => {
  const naming =
    (row: string, name: string) =>
    (all: Told): void => {
      choose(all, row);
      all.commands.changeColumn({ name });
    };
  test('of a column, with all that is known of it only here', () => {
    expect(changes(SHOP, naming('total', 'sum'))).toEqual([
      "- total: numeric('total', { precision: 10, scale: 2 }), // with tax",
      "+ total: numeric('sum', { precision: 10, scale: 2 }), // with tax",
    ]);
    expect(changes(SHOP, naming('token', 'secret'))).toEqual([
      '- token: text().$defaultFn(() => nanoid()),',
      "+ token: text('secret').$defaultFn(() => nanoid()),",
    ]);
    const all = told(SQLITE_SCHEMA);
    naming('done', 'is_done')(all);
    expect(all.text()).toContain("done: integer('is_done', { mode: 'boolean' }).default(false)");
  });
  test('of a table', () => {
    const renaming = (all: Told): void => {
      choose(all, 'users');
      all.commands.nameTable({ name: 'people' });
    };
    expect(changes(SHOP, renaming)).toEqual([
      "- export const users = pgTable('users', {",
      "+ export const users = pgTable('people', {",
    ]);
  });
});

const PAID = `check('paid', sql\`\${t.total} >= 0\`)`;
const LARGE = `index('large').on(t.total).where(sql\`\${t.total} > 100\`)`;
describe('columns', () => {
  test('type, value and note', () => {
    const change = (all: Told): void => {
      choose(all, 'total');
      all.commands.changeColumn({ type: 'numeric(12,4)', standard: '0', note: "it's net" });
    };
    expect(changes(SHOP, change)).toEqual([
      "- total: numeric('total', { precision: 10, scale: 2 }), // with tax",
      "+ /** it's net */",
      "+ total: numeric('total', { precision: 12, scale: 4 }).default(sql`0`), // with tax",
    ]);
  });
  test('a function that is not needed any more goes from the import', () => {
    const change = (all: Told): void => {
      choose(all, 'note');
      all.commands.changeColumn({ type: 'varchar(40)' });
    };
    const lines = changes(MYSQL_SCHEMA, change);
    expect(lines).toContain('+ note: varchar({ length: 40 }),');
    expect(lines).toContain(
      "+ import { bigint, foreignKey, int, mysqlTable, mysqlTableCreator, primaryKey, varchar } from 'drizzle-orm/mysql-core';",
    );
  });
  test('a new one, with a key and an index', () => {
    const add = (all: Told): void => {
      choose(all, 'mail');
      all.commands.addColumn();
      all.commands.changeColumn({ name: 'phone_number' });
      all.commands.keyColumn('UK', true);
      all.commands.keyColumn('IX', true);
    };
    expect(changes(SHOP, add)).toEqual([
      '- });',
      "+ phoneNumber: text('phone_number').unique(),",
      '+ }, (t) => [',
      "+ index('users_phone_number_idx').on(t.phoneNumber),",
      '+ ]);',
    ]);
  });
  test('without one, all that speaks of it goes, and nothing else', () => {
    const remove = (all: Told): void => {
      choose(all, 'total');
      all.commands.removeColumn();
    };
    expect(changes(SHOP, remove)).toEqual([
      "- import { relations, sql } from 'drizzle-orm';",
      '- check,',
      '- numeric,',
      "- total: numeric('total', { precision: 10, scale: 2 }), // with tax",
      '- // Nobody gets money',
      `- ${PAID},`,
      `- ${LARGE},`,
      "+ import { relations } from 'drizzle-orm';",
    ]);
  });
  test('those that several tables share are changed in one of them', () => {
    const all = told(SHOP);
    choose(all, 'created_at');
    all.commands.changeColumn({ type: 'date' });
    const text = all.text();
    expect(text).toContain("  createdAt: date('created_at').notNull().defaultNow(),\n");
    // In the table, and still in what all others have
    expect(
      text.split("updatedAt: timestamp('updated_at').$onUpdate(() => new Date())"),
    ).toHaveLength(3);
    expect(text).toContain('    ...times,\n');
  });
});

describe('keys and references', () => {
  test('a key of two', () => {
    const all = told(SHOP);
    choose(all, 'user_id');
    all.commands.keyColumn('FK', false);
    all.commands.keyColumn('PK', true);
    const text = all.text();
    expect(text).toContain('primaryKey({ columns: [t.id, t.userId] }),');
    expect(text).toContain("id: uuid('id').notNull(),");
    // What led along that key says nothing now
    expect(text).not.toContain('one(users');
  });
  test('what becomes of the rows', () => {
    const deleting = (all: Told): void => {
      choose(all, 'user_id');
      all.commands.setOnDelete('SET NULL');
    };
    expect(changes(SHOP, deleting).at(-1)).toBe(
      "+ .notNull().references(() => users.id, { onDelete: 'set null' }),",
    );
  });
  test('one that only the relations knew becomes a foreign key where it has to say more', () => {
    const deleting = (all: Told): void => {
      choose(all, 'author_id');
      all.commands.setOnDelete('CASCADE');
    };
    expect(changes(LOOSE, deleting)).toEqual([
      '- authorId: pg.integer("author_id"),',
      '+ authorId: pg.integer("author_id").references(() => authors.id, { onDelete: "cascade" }),',
    ]);
  });
  test('one to a table that comes later says its type', () => {
    const refer = (all: Told): void => {
      const id = choose(all, 'shop.orders');
      choose(all, 'users');
      all.commands.addReference(id);
    };
    expect(changes(SHOP, refer)).toEqual([
      '+ type AnyPgColumn,',
      "+ orderId: uuid('order_id').notNull().references((): AnyPgColumn => orders.id),",
    ]);
  });
});

test('a table that is gone takes what refers to it along', () => {
  const all = told(SHOP);
  const id = choose(all, 'users');
  all.editor.edit((page) => removed(page, thingIds(id)));
  const text = all.text();
  expect(text).not.toContain('users');
  expect(text).toContain("userId: uuid('user_id')\n      .notNull(),");
  expect(text).toContain(PAID);
  expect(text).toContain('// --- What is bought');
});

test('the text goes on from the drawing, and the drawing from the text', () => {
  const all = told(SHOP);
  choose(all, 'mail');
  all.commands.changeColumn({ name: 'post' });
  const row = all.shape('UK, NN  post: varchar(80)  (Where we write to)').id;
  all.commands.write(
    thingId(all.commands.told()?.id ?? ''),
    all.text().replace("varchar('post', { length: 80 })", "text('post')"),
  );
  expect(all.shape('UK, NN  post: text  (Where we write to)').id).toBe(row);
});

describe('a name that is taken already takes no code away', () => {
  const titled = (from: string, to: string): Told => {
    const all = told(SHOP);
    const id = choose(all, from);
    all.editor.edit((page) => withText(page, id, richOf(to)));
    return all;
  };
  test.each(['users', ''])('of a table that is called %j now', (name) => {
    const all = titled('shop.orders', name);
    expect(all.text()).toBe(SHOP);
  });
  test('also when a copy has its old name', () => {
    const all = told(SHOP);
    const id = choose(all, 'shop.orders');
    all.commands.duplicate();
    all.editor.edit((page) => withText(page, id, richOf('users')));
    expect(all.text()).toBe(SHOP);
  });
  test('of a column', () => {
    expect(titled('total', 'id').text()).toContain(PAID);
  });
  test('and the next name goes on from there', () => {
    const all = told(SHOP);
    const id = choose(all, 'shop.orders');
    ['users', 'shop.sales'].forEach((name) => {
      all.editor.edit((page) => withText(page, id, richOf(name)));
      all.text();
    });
    expect(all.text()).toBe(SHOP.replace("'orders'", "'sales'"));
  });
});

/** What the drawing has no place for in `SHOP`, at any time or by the column that it belongs to. */
const UNREAD: readonly (readonly [string, string])[] = [
  ['', "import { invoices } from './invoices';"],
  ['', "export const role = pgEnum('role', ['admin', 'member']);"],
  ['', "const shop = pgSchema('shop');"],
  ['', '.$onUpdate(() => new Date()),\n};'],
  ['', 'export type Order = typeof orders.$inferSelect;'],
  ['users/role', ".$type<'admin' | 'member'>()"],
  ['users/token', '.$defaultFn(() => nanoid())'],
  ['shop.orders/invoice_id', '.references(() => invoices.id)'],
  ['shop.orders/total', `// Nobody gets money\n    ${PAID}`],
  ['shop.orders/total', LARGE],
];
/** Whether a column that the text told is still in its table. A copy comes behind it, and has nothing of what only the text knows. */
function isThere(things: readonly Thing[], key: string): boolean {
  const [table, column] = [key.replace(/\/.*$/u, ''), key].map((one) =>
    things.find(({ told: own }) => own?.key === one),
  );
  return databaseIn({ things }).tables.some(
    ({ id, columns }) => id === table?.id && columns.some((one) => one.id === column?.id),
  );
}

test('whatever is changed, the code says it, and what the drawing does not know stays', () => {
  sqlEdits(SCHEMAS, ({ things }, text) => {
    const group = things().find((one) => one.told?.text !== undefined);
    if (group === undefined || !things().some((one) => one.parent === group.id)) return;
    if (text === undefined) throw new Error('a change cannot be written');
    // Throws where it is no TypeScript
    new Bun.Transpiler({ loader: 'ts' }).transformSync(text);
    if (!text.startsWith('// The shop')) return;
    const lost = UNREAD.filter(
      ([key, code]) => (key === '' || isThere(things(), key)) && !text.includes(code),
    );
    expect(lost.map(([, code]) => code)).toEqual([]);
  });
}, 60_000);
