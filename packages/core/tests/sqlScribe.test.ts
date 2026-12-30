/** What is changed in the drawing of a database, as its SQL says it. */
import { describe, expect, test } from 'bun:test';

import { removed, withText } from '../src/editor/edits';
import { plain, richOf } from '../src/model';
import { isScribed } from '../src/written/scribe';
import { scriptOf, textOf } from '../src/written/sqlScript';
import { thingId, thingIds } from './ids';
import { DUMP, MYSQL, POSTGRES, SCRIPTS, sqlEdits, SQLITE, sqlNow } from './sqlEdits';
import { told, type Told } from './toldEditor';

/** Chooses the first shape whose text begins so, behind its keys. */
function choose({ things, editor }: Told, start: string): string {
  const found = things().find(
    (one) =>
      one.kind === 'shape' &&
      plain(one.text)
        .replace(/^.*? {2}(?=\S)/u, (keys) => (/^[A-Z\d., ]+$/u.test(keys) ? '' : keys))
        .startsWith(start),
  );
  if (found === undefined) throw new Error(`nothing says ${start}`);
  editor.select([found.id]);
  return found.id;
}
/** The lines that a change takes from the text (`-`), and those that it puts there (`+`). */
function changes(text: string, change: (all: Told) => void): string[] {
  const all = told(text);
  change(all);
  const [before, after] = [text.split('\n'), all.text().split('\n')];
  const only = (own: readonly string[], others: readonly string[], sign: string): string[] =>
    own.filter((line) => !others.includes(line)).map((line) => `${sign} ${line.trim()}`);
  return [...only(before, after, '-'), ...only(after, before, '+')];
}

test.each(SCRIPTS)('nothing is written anew in %j', (text) => {
  expect(isScribed(text)).toBe(true);
  expect(textOf(scriptOf(text))).toBe(text);
  expect(sqlNow(told(text))).toBe(text);
});

describe('names go with all that calls them so', () => {
  test('of a column', () => {
    const renaming = (all: Told): void => {
      choose(all, 'total');
      all.commands.changeColumn({ name: 'sum' });
    };
    expect(changes(POSTGRES, renaming)).toEqual([
      '- total numeric(10,2),',
      '- CONSTRAINT paid CHECK (total >= 0),',
      '- CREATE INDEX large ON shop.orders (total) WHERE total > 100;',
      "- COMMENT ON COLUMN shop.orders.total IS 'With tax; it''s all';",
      '+ sum numeric(10,2),',
      '+ CONSTRAINT paid CHECK (sum >= 0),',
      '+ CREATE INDEX large ON shop.orders (sum) WHERE sum > 100;',
      "+ COMMENT ON COLUMN shop.orders.sum IS 'With tax; it''s all';",
    ]);
  });
  test('of a table, in the signs that it had', () => {
    const renaming = (all: Told): void => {
      choose(all, 'users');
      all.commands.nameTable({ name: 'people' });
    };
    expect(changes(MYSQL, renaming)).toEqual([
      '- CREATE TABLE `users` (',
      '- CONSTRAINT `fk` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON UPDATE CASCADE',
      '+ CREATE TABLE `people` (',
      '+ CONSTRAINT `fk` FOREIGN KEY (`user`) REFERENCES `people` (`id`) ON UPDATE CASCADE',
    ]);
  });
  test('of the columns of a key that others refer to', () => {
    const renaming = (all: Told): void => {
      choose(all, 'x: integer');
      all.commands.changeColumn({ name: 'col x' });
    };
    expect(changes(DUMP, renaming)).toEqual([
      '- x integer NOT NULL,',
      '- ALTER TABLE ONLY public.a ADD CONSTRAINT a_pkey PRIMARY KEY (x, y);',
      '- ADD CONSTRAINT b_x_y_fkey FOREIGN KEY (x, y) REFERENCES public.a(x, y) ON DELETE SET NULL;',
      '+ "col x" integer NOT NULL,',
      '+ ALTER TABLE ONLY public.a ADD CONSTRAINT a_pkey PRIMARY KEY ("col x", y);',
      '+ ADD CONSTRAINT b_x_y_fkey FOREIGN KEY (x, y) REFERENCES public.a("col x", y) ON DELETE SET NULL;',
    ]);
  });
});

describe('columns', () => {
  test('type, value and note', () => {
    const change = (all: Told): void => {
      choose(all, 'total');
      all.commands.changeColumn({ type: 'numeric(12,4)', standard: '0', note: "it's net" });
    };
    expect(changes(POSTGRES, change)).toEqual([
      '- total numeric(10,2),',
      "- COMMENT ON COLUMN shop.orders.total IS 'With tax; it''s all';",
      '+ total numeric(12,4) DEFAULT 0,',
      "+ COMMENT ON COLUMN shop.orders.total IS 'it''s net';",
    ]);
  });
  test('a new one stands where it does in the drawing', () => {
    const add = (all: Told): void => {
      choose(all, 'mail');
      all.commands.addColumn();
      all.commands.changeColumn({ name: 'phone' });
      all.commands.keyColumn('UK', true);
      all.commands.keyColumn('IX', true);
    };
    const all = told(POSTGRES);
    add(all);
    expect(all.text()).toContain('-- where we write to\n  phone text UNIQUE,\n  "Full name"');
    expect(changes(POSTGRES, add)).toEqual([
      '+ phone text UNIQUE,',
      '+ CREATE INDEX users_phone_idx ON users (phone);',
    ]);
  });
  test('one that moves takes its remark along', () => {
    const all = told(POSTGRES);
    choose(all, 'mail');
    all.commands.moveColumn(1);
    all.commands.moveColumn(1);
    expect(all.text()).toContain(
      'age int CHECK (age > 0),\n  mail varchar(80) NOT NULL UNIQUE -- where we write to\n);',
    );
  });
  test('without one, all that speaks of it goes', () => {
    const remove = (all: Told): void => {
      choose(all, 'total');
      all.commands.removeColumn();
    };
    expect(changes(POSTGRES, remove)).toEqual([
      '- total numeric(10,2),',
      '- CONSTRAINT paid CHECK (total >= 0),',
      '- CREATE INDEX large ON shop.orders (total) WHERE total > 100;',
      "- COMMENT ON COLUMN shop.orders.total IS 'With tax; it''s all';",
    ]);
  });
});

describe('keys and references', () => {
  test('a key of two', () => {
    const key = (all: Told): void => {
      choose(all, 'user_id');
      all.commands.keyColumn('FK', false);
      all.commands.keyColumn('PK', true);
    };
    expect(changes(POSTGRES, key)).toEqual([
      '- user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,',
      '- CONSTRAINT orders_pkey PRIMARY KEY (id),',
      '+ user_id bigint NOT NULL,',
      '+ CONSTRAINT orders_pkey PRIMARY KEY (id, user_id),',
    ]);
  });
  test('what becomes of the rows', () => {
    const change = (all: Told): void => {
      choose(all, 'user_id');
      all.commands.setOnDelete('SET NULL');
    };
    expect(changes(POSTGRES, change)).toEqual([
      '- user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,',
      '+ user_id bigint NOT NULL REFERENCES users (id) ON DELETE SET NULL,',
    ]);
  });
  test('one to a table that comes later is added behind both', () => {
    const refer =
      (from: string, to: string) =>
      (all: Told): void => {
        const id = choose(all, to);
        choose(all, from);
        all.commands.addReference(id);
      };
    expect(changes(POSTGRES, refer('users', 'shop.orders'))).toEqual([
      '- age int CHECK (age > 0)',
      '+ age int CHECK (age > 0),',
      '+ order_id uuid NOT NULL',
      '+ ALTER TABLE users ADD FOREIGN KEY (order_id) REFERENCES shop.orders (id);',
    ]);
    // SQLite can add none later
    expect(changes(SQLITE, refer('a', 'a')).at(-1)).toContain(
      'parent_id INTEGER, FOREIGN KEY (parent_id) REFERENCES a (id));',
    );
  });
});

describe('tables', () => {
  test('one that is gone, with its comment and what refers to it', () => {
    const all = told(POSTGRES);
    const id = choose(all, 'users');
    all.editor.edit((page) => removed(page, thingIds(id)));
    const text = all.text();
    expect(text).toStartWith('-- The shop\n\nCREATE TABLE IF NOT EXISTS shop.orders (');
    expect(text).toContain('user_id bigint NOT NULL,');
    expect(text).not.toContain('users');
    expect(text).toContain('CREATE VIEW recent');
  });
  test('all of them: they come again when they are typed again', () => {
    const all = told(SQLITE);
    const ids = [choose(all, 'a'), choose(all, 'b')];
    all.editor.edit((page) => removed(page, thingIds(ids[0] ?? '')));
    expect(all.text()).toBe('CREATE TABLE b (id INTEGER PRIMARY KEY, a_id INTEGER)');
  });
  test('a new one', () => {
    const copy = (all: Told): void => {
      choose(all, 'users');
      all.commands.duplicate();
      const [id = ''] = all.editor.selection();
      all.editor.edit((page) => withText(page, id, richOf('Archive')));
    };
    expect(changes(POSTGRES, copy)).toEqual([
      '+ CREATE TABLE "Archive" (',
      '+ id bigint PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY,',
      '+ mail varchar(80) NOT NULL UNIQUE,',
      `+ "Full name" text NOT NULL DEFAULT 'no, (one)',`,
      '+ age int',
    ]);
  });
});

test('the text goes on from the drawing, and the drawing from the text', () => {
  const all = told(POSTGRES);
  choose(all, 'mail');
  all.commands.changeColumn({ name: 'post' });
  const group = all.commands.told();
  const row = all.shape('UK, NN  post: varchar(80)').id;
  all.commands.write(thingId(group?.id ?? ''), all.text().replace('post varchar(80)', 'post text'));
  expect(all.shape('UK, NN  post: text').id).toBe(row);
  expect(all.lines()).toHaveLength(1);
  expect(all.text()).toContain('post text NOT NULL UNIQUE, -- where we write to');
});
test('what SQL has no words for stays in the drawing, and what cannot be read there gets signs around it', () => {
  const all = told(SQLITE);
  const id = choose(all, 'name');
  all.editor.edit((page) => withText(page, id, richOf('FK  name: varchar( = (  (so)')));
  expect(all.text()).toContain(`name "varchar(" DEFAULT '('`);
  all.commands.write(
    thingId(all.commands.told()?.id ?? ''),
    all.text().replace('"varchar("', 'text'),
  );
  expect(all.shape('FK  name: text = (  (so)').id).toBe(thingId(id));
});

test('whatever is changed, the text says it', () => {
  sqlEdits(SCRIPTS, ({ things }, text) => {
    const group = things().find((one) => one.told?.text !== undefined);
    const isEmpty = !things().some((one) => one.parent === group?.id);
    if (group !== undefined && !isEmpty) expect(text).toBeDefined();
  });
}, 60_000);
