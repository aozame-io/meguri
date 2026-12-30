/** Schemas of Drizzle as people write them, for what changes them from the drawing. */
export const SHOP = `// The shop
import { relations, sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { nanoid } from 'nanoid';
import { invoices } from './invoices';

export const role = pgEnum('role', ['admin', 'member']);
const shop = pgSchema('shop');

// Every table has these
const times = {
  /** When it was made */
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at').$onUpdate(() => new Date()),
};

/** Who buys */
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  /** Where we write to */
  mail: varchar('mail', { length: 80 }).notNull().unique('one_mail'), // never shown
  role: role('role').default('member').$type<'admin' | 'member'>(),
  token: text().$defaultFn(() => nanoid()),
  ...times,
});

// --- What is bought

export const orders = shop.table(
  'orders',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    invoiceId: integer('invoice_id').references(() => invoices.id),
    total: numeric('total', { precision: 10, scale: 2 }), // with tax
    ...times,
  },
  (t) => [
    index('by_user').on(t.userId, t.createdAt),
    // Nobody gets money
    check('paid', sql\`\${t.total} >= 0\`),
    index('large').on(t.total).where(sql\`\${t.total} > 100\`),
  ],
);

export type Order = typeof orders.$inferSelect;
export const usersRelations = relations(users, ({ many }) => ({ orders: many(orders) }));
export const ordersRelations = relations(orders, ({ one }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
}));
`;
/** Without foreign keys, and without semicolons. */
export const LOOSE = `import * as pg from "drizzle-orm/pg-core"
import { defineRelations } from "drizzle-orm"

export const authors = pg.pgTable("authors", { id: pg.integer().primaryKey(), name: pg.text() })
export const books = pg.pgTable("books", {
  id: pg.integer().primaryKey(),
  authorId: pg.integer("author_id"),
  shelf: pg.integer(),
  place: pg.integer(),
}, (books) => ({ where: pg.uniqueIndex("where").on(books.shelf, books.place) }))

export const relations = defineRelations({ authors, books }, (r) => ({
  authors: { books: r.many.books() },
  books: { author: r.one.authors({ from: r.books.authorId, to: r.authors.id }) },
}))
`;
export const MYSQL_SCHEMA = `import { bigint, foreignKey, int, mysqlTable, mysqlTableCreator, primaryKey, text, varchar } from 'drizzle-orm/mysql-core';

const table = mysqlTableCreator((name) => \`app_\${name}\`);
export const parts = table('parts', {
  order: int().notNull(),
  line: int().notNull(),
  note: text(),
}, (t) => [primaryKey({ columns: [t.order, t.line] })]);
export const moves = mysqlTable('moves', (d) => ({
  id: d.bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey(),
  order: d.int(),
  line: d.int(),
}), (t) => [
  foreignKey({ columns: [t.order, t.line], foreignColumns: [parts.order, parts.line], name: 'of_part' }).onDelete('set null'),
]);
`;
export const SQLITE_SCHEMA = `import { integer, snakeCase, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
export const pages = sqliteTable('pages', { id: integer().primaryKey({ autoIncrement: true }), parent: integer().references((): AnySQLiteColumn => pages.id), done: integer({ mode: 'boolean' }).default(false) });
export const words = snakeCase.table('words', { pageId: integer().references(() => pages.id), theWord: text({ length: 20 }) });`;
export const SCHEMAS = [SHOP, LOOSE, MYSQL_SCHEMA, SQLITE_SCHEMA];
