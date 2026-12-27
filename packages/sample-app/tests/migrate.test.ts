/** What becomes of the rows when the tables change, and that the way back is there. */
import { beforeAll, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Rows } from '../src/store';
import { memoryStore } from './memoryStore';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/migrate'),
    import('../src/design'),
    import('../src/tables'),
    import('../src/snapshots'),
    import('meguri/preact'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let migrate: Loaded[0];
let design: Loaded[1];
let tables: Loaded[2];
let snapshots: Loaded[3];
let meguri: Loaded[4];
beforeAll(async () => {
  [migrate, design, tables, snapshots, meguri] = await load();
});
const NOBODY = { units: [], members: [] };

/** People with an age that anybody could write as they liked. */
const first = () => {
  const { database } = design.withTableFor(meguri.newDiagram(), 'People', [
    { title: 'Name', asks: 'text', refers: undefined },
    { title: 'Age', asks: 'text', refers: undefined },
  ]);
  const [people] = tables.tablesOf(database);
  const [, name = '', age = ''] = people?.fields.map(({ id }) => id) ?? [];
  const table = people?.id ?? '';
  const row = (id: string, who: string, old: string) => ({
    id,
    by: 'Ann',
    values: { [name]: who, [age]: old },
  });
  const rows: Rows = {
    [table]: [row('1', 'Ann', '1,020 円'), row('2', 'Ben', 'old'), row('4', 'Cy', '')],
  };
  return { database, table, name, age, rows };
};

test('a field that is only called otherwise keeps what is in it', () => {
  const { database, age, rows } = first();
  const next = design.withChange(database, age, { title: 'Years' });
  const plan = migrate.planFor({ database, rows, organization: NOBODY }, next);
  expect(plan).toEqual({ rows, needs: [], notes: [] });
});

test('values go into the new kind, and somebody says what comes where they do not fit', () => {
  const { database, table, age, rows } = first();
  const next = design.withChange(database, age, { kind: 'number', isRequired: true });
  const plan = migrate.planFor({ database, rows, organization: NOBODY }, next);
  expect(plan.needs).toMatchObject([{ empty: ['4'], unfit: ['2'], example: 'old' }]);
  expect(plan.notes).toHaveLength(1);
  const ages = (all: Rows) => all[table]?.map(({ values }) => values[age]);
  expect(ages(migrate.filledIn(plan, { [age]: '30' }))).toEqual(['1020', '30', '30']);
  expect(ages(migrate.filledIn(plan, {}))).toEqual(['1020', '', '']);
  expect(migrate.filledIn(plan, {})[table]?.map(({ id, by }) => [id, by])).toEqual([
    ['1', 'Ann'],
    ['2', 'Ann'],
    ['4', 'Ann'],
  ]);
});

test('days, yes or no, and rows of other tables are found by what they are called', () => {
  const { database, table, name, age, rows } = first();
  const turned = (kind: string, values: string[], from = database): (string | undefined)[] => {
    const own = values.map((value, i) => ({ id: String(i), values: { [age]: value } }));
    const all = { ...rows, [table]: own };
    const next = design.withChange(from, age, { kind });
    const plan = migrate.planFor({ database: from, rows: all, organization: NOBODY }, next);
    return migrate.filledIn(plan, {})[table]?.map((row) => row.values[age]) ?? [];
  };
  expect(turned('date', ['2026/1/5', '2026年12月27日', '2026-02-30'])).toEqual([
    '2026-01-05',
    '2026-12-27',
    '',
  ]);
  expect(turned('time', ['2026-01-05 9:30', '2026-01-05'])).toEqual([
    '2026-01-05T09:30',
    '2026-01-05T00:00',
  ]);
  expect(turned('yesNo', ['はい', 'No', 'perhaps'])).toEqual(['true', 'false', '']);
  const more = design.withTableFor(database, 'Cities', []);
  const [, cityName = ''] =
    tables
      .tablesOf(more.database)
      .find(({ id }) => id === more.id)
      ?.fields.map(({ id }) => id) ?? [];
  const all = { ...rows, [more.id]: [{ id: '7', values: { [cityName]: 'Kyoto' } }] };
  const people = [{ id: '1', values: { [name]: 'Ann', [age]: 'Kyoto' } }];
  const linked = design.withChange(more.database, age, { kind: `table:${more.id}` });
  const there = {
    database: more.database,
    rows: { ...all, [table]: people },
    organization: NOBODY,
  };
  const plan = migrate.planFor(there, linked);
  expect(plan.rows[table]?.[0]?.values[age]).toBe('7');
  const back = migrate.planFor({ ...there, database: linked, rows: plan.rows }, more.database);
  expect(back.rows[table]?.[0]?.values[age]).toBe('Kyoto');
});

test('a table that is gone has no rows, and a new field begins with its own value', () => {
  const { database, table, rows } = first();
  const gone = design.withoutTable(database, table);
  expect(migrate.planFor({ database, rows, organization: NOBODY }, gone).rows).toEqual({
    [table]: [],
  });
  const { database: more, id } = design.withField(database, { table, kind: 'yesNo', title: 'In' });
  const plan = migrate.planFor({ database, rows, organization: NOBODY }, more);
  expect(plan.rows[table]?.map(({ values }) => values[id])).toEqual(['false', 'false', 'false']);
});

test('of the snapshots that take themselves the newest stay, and all that somebody took', () => {
  const { database, rows } = first();
  const taken = Array.from({ length: 12 }, (_, i) => ({
    ...snapshots.snapshotOf({ database }, rows, { why: i === 0 ? 'hand' : 'apply' }),
    id: String(i),
    at: new Date(i * 1000).toISOString(),
  }));
  expect(snapshots.spareOf(taken)).toEqual(['1']);
});

test('only the rows that change are written, and of those that go only the ids', () => {
  const { table, rows } = first();
  const { [table]: all = [] } = rows;
  const [one, two] = all;
  if (one === undefined || two === undefined) throw new Error('there are no rows');
  const changed = { ...two, values: { ...two.values, more: 'x' } };
  // A new column with nothing in it is no change of a row
  const same = { ...one, values: { ...one.values, more: '' } };
  const next = { ...rows, [table]: [same, changed] };
  expect(snapshots.changesOf(rows, next)).toEqual({
    [table]: { put: [changed], gone: all.slice(2).map(({ id }) => id) },
  });
  expect(snapshots.changesOf(rows, { [table]: all.map((row) => ({ ...row })) })).toEqual({});
  expect(snapshots.changesOf(rows, {})[table]?.gone).toHaveLength(all.length);
});

test('the store keeps the way back together with the change', async () => {
  const { database, table, rows } = first();
  const { store, state } = memoryStore();
  const { [table]: all = [] } = rows;
  const before = snapshots.snapshotOf({ database }, rows, { why: 'apply' });
  const text = { boards: {}, flows: {}, database: before.database };
  const empty = snapshots.snapshotOf({ database }, {}, { why: 'apply' });
  await store.replace(text, snapshots.changesOf({}, rows), { before: empty });
  await store.replace(text, snapshots.changesOf(rows, {}), { before });
  expect(await store.rowsOf(table)).toEqual([]);
  const [, kept] = await store.readSnapshots();
  expect(kept?.size).toBe(all.length);
  expect(await store.rowsOfSnapshot(before.id)).toEqual(rows);
  state.isBroken = true;
  const hasFailed = await store.replace(text, snapshots.changesOf({}, rows), { before }).then(
    () => false,
    () => true,
  );
  expect(hasFailed).toBe(true);
});
