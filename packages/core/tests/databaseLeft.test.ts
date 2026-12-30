/** What a dump has beside its tables: indexes and actions, which are kept, and the rest, which is told of. */
import { describe, expect, test } from 'bun:test';

import { DIALECTS } from '../src/database/types';
import { diagramFromText, writeSql } from '../src/index';
import { leftOutOf } from '../src/written/written';
import { forms } from './writtenThings';

const USERS = 'CREATE TABLE users (id bigint PRIMARY KEY, a int, b int, mail text);';
const again = (text: string, dialect: (typeof DIALECTS)[number] = 'postgres'): string =>
  writeSql(diagramFromText(text), { dialect });

describe('indexes', () => {
  const text = `${USERS}
    CREATE INDEX i1 ON users USING btree (mail);
    CREATE INDEX CONCURRENTLY IF NOT EXISTS i2 ON ONLY public.users (a ASC, b);
    CREATE INDEX i3 ON users (b, a);
    CREATE UNIQUE INDEX i4 ON users (b, a);
    CREATE UNIQUE INDEX i5 ON users (a);`;
  test('stand in the rows, with their places where the rows have another order', () => {
    expect(forms(text).slice(2)).toEqual([
      'text UK1.2, UK, IX1, IX2.2  a: int',
      'text UK1.1, IX1, IX2.1  b: int',
      'text IX  mail: text',
    ]);
    expect(leftOutOf(text)).toEqual([]);
  });
  test('are written in their order, each with a name of its own', () => {
    const written = again(`${text} CREATE INDEX i6 ON users (mail);
      CREATE TABLE users_a (b int); CREATE INDEX i7 ON users_a (b);`);
    expect(written).toContain('  UNIQUE (b, a)\n');
    expect(written).toContain('CREATE INDEX users_a_b_idx ON users (a, b);');
    expect(written).toContain('CREATE INDEX users_b_a_idx ON users (b, a);');
    expect(written).toContain('CREATE INDEX users_a_b_2_idx ON users_a (b);');
  });
  test.each(DIALECTS)('are the same when they are read again: %s', (dialect) => {
    const once = again(text, dialect);
    expect(leftOutOf(once)).toEqual([]);
    expect(again(once, dialect)).toBe(once);
  });
  test('of a long text are over its beginning in MySQL, and a key makes it a short one', () => {
    expect(again(text, 'mysql')).toContain('ON users (mail(255));');
    expect(again('CREATE TABLE a (b text UNIQUE)', 'mysql')).toContain('b varchar(255) UNIQUE');
  });
  test('stand in the table itself in MySQL', () => {
    const inside = `CREATE TABLE t (a int, b int, c text, KEY k (a), UNIQUE KEY u (b), INDEX (a, b),
      FULLTEXT KEY f (c), KEY p (c(10)))`;
    expect(forms(inside).slice(1)).toEqual([
      'text IX, IX1  a: int',
      'text UK, IX1  b: int',
      'text c: text',
    ]);
    expect(leftOutOf(inside)).toEqual([['INDEX', 2]]);
  });
});

test('what becomes of a row when the other one changes is kept', () => {
  const text = `${USERS} CREATE TABLE logs (user_id bigint REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL);`;
  expect(again(text)).toContain('REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE;');
});

test('a dump of PostgreSQL changes the tables after it made them', () => {
  const text = `CREATE TABLE public.users (id bigint NOT NULL, mail text);
    ALTER TABLE public.users OWNER TO somebody;
    CREATE SEQUENCE public.users_id_seq START WITH 1;
    ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);
    ALTER TABLE ONLY public.users ALTER mail SET NOT NULL, ALTER mail SET DEFAULT 'none';
    ALTER TABLE ONLY public.users ADD CONSTRAINT users_pkey PRIMARY KEY (id);
    ALTER TABLE public.users ADD COLUMN age int;`;
  expect(forms(text)).toEqual([
    'swimlane public.users',
    'text PK  id: bigint = AUTO_INCREMENT',
    "text NN  mail: text = 'none'",
    'text age: int',
  ]);
  expect(leftOutOf(text)).toEqual([]);
});

describe('what has no place in the drawing', () => {
  test.each([
    ['CREATE TABLE a (b int CHECK (b IS NOT NULL), CONSTRAINT c CHECK (b > 0))', [['CHECK', 2]]],
    ['CREATE TABLE a (b int GENERATED ALWAYS AS (1 + 1) STORED)', [['GENERATED', 1]]],
    ['CREATE TABLE a (b timestamp DEFAULT now() ON UPDATE CURRENT_TIMESTAMP)', [['ON UPDATE', 1]]],
    ['CREATE TABLE a (b int, EXCLUDE USING gist (b WITH =))', [['EXCLUDE', 1]]],
    ['CREATE TABLE a (b int REFERENCES gone (id))', [['REFERENCES gone', 1]]],
    [`${USERS} CREATE INDEX i ON users (lower(mail))`, [['INDEX', 1]]],
    [`${USERS} CREATE INDEX i ON users (a DESC)`, [['INDEX', 1]]],
    [`${USERS} CREATE INDEX i ON users (a) INCLUDE (b)`, [['INDEX', 1]]],
    [`${USERS} CREATE INDEX i ON users USING gin (mail)`, [['INDEX', 1]]],
    [`${USERS} CREATE INDEX i ON gone (a)`, [['INDEX', 1]]],
    [`${USERS} CREATE UNIQUE INDEX i ON users (a) WHERE a > 1`, [['UNIQUE INDEX', 1]]],
    [`${USERS} CREATE OR REPLACE VIEW v AS SELECT 1; CREATE VIEW w AS SELECT 2`, [['VIEW', 2]]],
    [
      `${USERS} CREATE TYPE t AS ENUM ('a'); CREATE TABLE b AS SELECT 1`,
      [
        ['TYPE', 1],
        ['CREATE TABLE', 1],
      ],
    ],
    [
      `${USERS} ALTER TABLE users ENABLE ROW LEVEL SECURITY; ALTER TABLE gone ADD x int`,
      [['ALTER TABLE', 2]],
    ],
  ])('%s', (text, left) => {
    expect(leftOutOf(text)).toEqual(left as never);
  });
  test('is not looked for in the body of a function', () => {
    const text = `${USERS} CREATE FUNCTION f() RETURNS trigger AS $x$ BEGIN; CREATE TABLE no (a int); END; $x$ LANGUAGE plpgsql;`;
    expect(leftOutOf(text)).toEqual([['FUNCTION', 1]]);
    expect(forms(text)).toHaveLength(5);
  });
  test('says nothing of other texts, nor of the column that it is in', () => {
    expect(leftOutOf('graph TD\n  a --> b')).toEqual([]);
    expect(leftOutOf('CREATE TABLE AS SELECT 1')).toEqual([]);
    expect(forms('CREATE TABLE a (b int CHECK (b IS NOT NULL))')).toContain('text b: int');
  });
});
