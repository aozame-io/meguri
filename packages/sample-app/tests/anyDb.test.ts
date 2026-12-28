/** Migrations ask for no SQL: they work on a DB with small transactions and no checks, and go to a file for any DB. */
import { afterEach, beforeAll, expect, test } from 'bun:test';
import { tmpdir } from 'node:os';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import type { Rows } from '../src/store';
import { heading, press, start } from './appPage';
import { limitedStore } from './limitedStore';

setupDom();
afterEach(clear);
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/codeRows'),
    import('../src/design'),
    import('../src/loading'),
    import('../src/migrations'),
    import('../src/plainMigration'),
    import('../src/snapshots'),
    import('../src/tables'),
    import('meguri/preact'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let app: {
  code: Loaded[0];
  design: Loaded[1];
  loading: Loaded[2];
  migrations: Loaded[3];
  plain: Loaded[4];
  snapshots: Loaded[5];
  tables: Loaded[6];
  meguri: Loaded[7];
};
beforeAll(async () => {
  const [code, design, loading, migrations, plain, snapshots, tables, meguri] = await load();
  app = { code, design, loading, migrations, plain, snapshots, tables, meguri };
});

/** More rows than one transaction can take, in one more field. */
const largeChange = async (kept: ReturnType<typeof limitedStore>) => {
  const { store } = kept;
  const before = await app.loading.load(store);
  const [members] = app.tables.tablesOf(before.database);
  if (members === undefined) throw new Error('there are no tables');
  const { id: table } = members;
  const { database } = app.design.withField(before.database, { table, kind: 'text', title: 'New' });
  const field = members.fields[1]?.id ?? '';
  const many = Array.from({ length: 1000 }, (_, i) => ({
    id: String(i + 1),
    values: { [field]: `Somebody ${String(i + 1)}` },
  }));
  const rows: Rows = { ...before.rows, [table]: many };
  const made = app.migrations.migrationOf(
    { before: before.database, after: database },
    {},
    { rows: before.rows, all: before.migrations },
  );
  const design = app.loading.written({
    ...before,
    database,
    applied: [...before.applied, made.id],
  });
  const snapshot = app.snapshots.snapshotOf(before, before.rows, { why: 'apply' });
  const changes = app.snapshots.changesOf(before.rows, rows);
  const replace = () => store.replace(design, changes, { before: snapshot, made });
  return { table, before, replace, made, read: () => app.loading.load(store) };
};

test('a change of 1,000 rows goes through where only 100 items fit into one transaction', async () => {
  const kept = limitedStore();
  const { replace, read, table, made } = await largeChange(kept);
  await replace();
  const after = await read();
  expect(after.rows[table]).toHaveLength(1000);
  expect(after.applied.at(-1)).toBe(made.id);
  expect(after.migrations.at(-1)).toEqual(made);
  expect(after.snapshots).toHaveLength(1);
  // The next number comes after all of them
  const [row] = await kept.store.writeRows([{ table, values: {} }], []);
  expect(row?.id).toBe('1001');
});

test('wherever it stops half way, all is as before, and it can be done again', async () => {
  const kept = limitedStore();
  const { replace, read, before } = await largeChange(kept);
  const { writes } = kept.state;
  const other = limitedStore();
  const whole = await largeChange(other);
  const from = other.state.writes;
  await whole.replace();
  const count = other.state.writes - from;
  expect(writes).toBe(from);
  expect(count).toBeGreaterThan(1000);
  // Each time the DB stops answering after some more writes, at last before the very last one
  const stops = [0, 1, 25, 500, 999, 1000, count - 3, count - 2, count - 1];
  await stops.reduce(async (last, stop) => {
    await last;
    kept.state.left = stop;
    expect(await replace().then(String, () => 'stopped')).toBe('stopped');
    kept.state.left = Number.POSITIVE_INFINITY;
    expect(await read()).toEqual(before);
  }, Promise.resolve());
  await replace();
  const after = await read();
  expect(after.migrations).toHaveLength(2);
});

test('the app itself runs on it: a change is applied and taken back', async () => {
  const kept = limitedStore();
  const { again } = await start(kept);
  await press('DB', 'New', 'A table');
  const { applied, migrations } = await again();
  expect(applied).toHaveLength(2);
  location.hash = `#/database//migrations/${migrations[1]?.id ?? ''}/move`;
  await Bun.sleep(0);
  await flush();
  await waitFor(() => heading().startsWith('Take back'));
  const button = () => one('.does button') as HTMLButtonElement;
  await waitFor(() => !button().hasAttribute('disabled'));
  button().click();
  await waitFor(() => all('tbody th').length === 2);
  const back = await again();
  expect(back.applied).toEqual(['first']);
  expect(back.migrations).toHaveLength(2);
  expect(back.snapshots).toHaveLength(1);
});

test('its file says what became of each column, and its code runs without the app', async () => {
  const { design, meguri, tables, code, migrations, plain } = app;
  const first = design.withTableFor(meguri.newDiagram(), 'People', [
    { title: 'Name', asks: 'text', refers: undefined },
    { title: 'Age', asks: 'text', refers: undefined },
  ]);
  const [people] = tables.tablesOf(first.database);
  const [, name = '', age = ''] = people?.fields.map(({ id }) => id) ?? [];
  const table = people?.id ?? '';
  const renamed = meguri.changeTables(first.database, (changes) => {
    changes.changeColumn(name, { name: 'full_name' });
    changes.changeColumn(age, { type: 'int' });
  });
  const after = design.withField(renamed, { table, kind: `table:${table}`, title: 'Boss' });
  const [old] = code.namedIn(first.database);
  const [now] = code.namedIn(after.database);
  const names = (named: typeof old) => named?.fields.map((column) => column.name) ?? [];
  const [, oldName = '', ageName = ''] = names(old);
  const [idName = '', boss = ''] = [names(now)[0], names(now)[3]];
  const tableName = now?.name ?? '';
  const text = plain.writePlain(
    migrations.migrationOf(
      { before: first.database, after: after.database },
      {
        name: 'Say */ who "leads"\nthem',
        said: { [age]: '0' },
        code: `function up(db, old) { db[${JSON.stringify(tableName)}].forEach((row) => { row[${JSON.stringify(boss)}] = 1; }); }\n// down is not written`,
      },
      { rows: {}, all: [] },
    ),
    first.database,
    after.database,
  );
  expect(text).not.toContain('CREATE TABLE');
  const path = `${tmpdir()}/${crypto.randomUUID()}.js`;
  await Bun.write(path, text);
  const file = (await import(path)) as {
    default: Record<string, unknown>;
    up: (db: unknown, old: unknown) => void;
    down?: unknown;
  };
  expect(file.default).toMatchObject({
    number: 1,
    before: { [tableName]: { columns: { [oldName]: { title: 'Name', type: 'text' } } } },
    after: {
      [tableName]: {
        from: tableName,
        columns: {
          full_name: { from: oldName },
          [ageName]: { from: ageName, type: 'number', declared: 'int' },
          [boss]: { type: 'reference', refers: { table: tableName, column: idName } },
        },
      },
    },
    filled: { [tableName]: { [ageName]: '0' } },
  });
  expect(JSON.stringify(file.default)).not.toContain(`"title":"Boss","from"`);
  const db = { [tableName]: [{ [idName]: 1 }] };
  file.up(db, {});
  expect(db).toEqual({ [tableName]: [{ [idName]: 1, [boss]: 1 }] });
  expect(file.down).toBeUndefined();
  await Bun.file(path).delete();
});
