/** How rows are moved when the tables change: what code gets and gives, and what stops it. */
import { beforeAll, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Rows } from '../src/store';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/codeRows'),
    import('../src/design'),
    import('../src/tables'),
    import('../src/template'),
    import('../src/trial'),
    import('meguri/preact'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let code: Loaded[0];
let design: Loaded[1];
let tables: Loaded[2];
let template: Loaded[3];
let trial: Loaded[4];
let meguri: Loaded[5];
beforeAll(async () => {
  [code, design, tables, template, trial, meguri] = await load();
});
const NOBODY = { units: [], members: [] };

const first = () => {
  const { database } = design.withTableFor(meguri.newDiagram(), 'People', [
    { title: 'Name', asks: 'text', refers: undefined },
    { title: 'Age', asks: 'number', refers: undefined },
  ]);
  const [people] = tables.tablesOf(database);
  const [, name = '', age = ''] = people?.fields.map(({ id }) => id) ?? [];
  const table = people?.id ?? '';
  const row = (id: string, who: string, old: string) => ({
    id,
    by: 'Ann',
    values: { [name]: who, [age]: old },
  });
  const rows: Rows = { [table]: [row('1', 'Ann Abe', '20'), row('4', 'Cy', '')] };
  return { database, table, name, age, rows };
};

test('code sees rows by the names in the DB, and what it gives goes back by the ids', () => {
  const { database, table, name, age, rows } = first();
  const named = code.namedIn(database);
  const [people] = named;
  const [idName = '', nameName = '', ageName = ''] = people?.fields.map((one) => one.name) ?? [];
  const plain = code.plainRows(named, rows);
  const list = plain[people?.name ?? ''];
  expect(list).toEqual([
    { [idName]: 1, [nameName]: 'Ann Abe', [ageName]: 20 },
    { [idName]: 4, [nameName]: 'Cy', [ageName]: null },
  ]);
  const before = { rows, highest: () => 9, by: 'Ben' };
  expect(code.readRows(named, plain, before)).toEqual({ rows, wrong: [] });
  // One more gets a number that no row had
  const more = { [people?.name ?? '']: [...(list ?? []), { [nameName]: 'Di' }] };
  expect(code.readRows(named, more, before).rows[table]?.at(-1)).toEqual({
    id: '10',
    by: 'Ben',
    values: { [name]: 'Di', [age]: '' },
  });
});

test('what no table can take is told, with its row and column', () => {
  const { database, rows } = first();
  const named = code.namedIn(database);
  const [people] = named;
  const [idName = '', nameName = ''] = people?.fields.map((one) => one.name) ?? [];
  const wrongOf = (given: unknown) => code.readRows(named, given, { rows, highest: () => 4 }).wrong;
  const table = people?.name ?? '';
  expect(wrongOf(3)).toHaveLength(1);
  expect(wrongOf({})).toEqual([`${table} is no list of rows any more.`]);
  expect(wrongOf({ [table]: [], more: [] })).toEqual(['There is no table more.']);
  expect(
    wrongOf({
      [table]: [{ [idName]: 1, [nameName]: { a: 1 } }, { [idName]: 1, nme: 'Ann' }, null],
    }),
  ).toEqual([
    `${table}, row 1: ${nameName} cannot be {…}`,
    `${table}, row 2: there is no column nme`,
    `${table}, row 2: ${idName} is 1, which cannot be or is there twice`,
    `${table}, row 3: this is no row: null`,
  ]);
});

test('a trial says what changes, and what a DB would not take', async () => {
  const { database, age, rows, table } = first();
  const way = { database, rows, organization: NOBODY, said: {} };
  const next = design.withChange(database, age, { isRequired: true });
  const bad = await trial.tried({ ...way, next });
  expect(bad.wrong).toEqual(['People, No. 4: Age has to be filled in.']);
  const good = await trial.tried({ ...way, next, said: { [age]: '30' } });
  expect(good.wrong).toEqual([]);
  expect(good.outcomes).toMatchObject([
    { title: 'People', added: 0, gone: 0, cells: [{ row: '4', field: 'Age', was: '—', is: '30' }] },
  ]);
  expect(good.rows[table]?.map(({ values }) => values[age])).toEqual(['20', '30']);
  // It was so before, so it is no reason to stop
  const same = design.withChange(next, age, { title: 'Years' });
  const { wrong } = await trial.tried({ ...way, database: next, next: same });
  expect(wrong).toEqual([]);
});

test('the code to begin with is right as it is, and names what changes', () => {
  const { database, table, age } = first();
  const { database: next } = design.withField(database, { table, kind: 'text', title: 'First' });
  const text = template.templateFor('up', database, design.withoutField(next, age));
  expect(text).toStartWith('// db: ');
  expect(text).toContain('// First（new）');
  expect(text).toContain('Gone, and still in was:');
  const made: unknown = new Bun.Transpiler({ loader: 'js' }).transformSync(text);
  expect(made).toBeString();
});

test('the way back is tried too, and it is told where there is none', async () => {
  const { database, table, age, rows } = first();
  const move = { database, rows, organization: NOBODY, said: {} };
  const { database: more } = design.withField(database, { table, kind: 'text', title: 'Town' });
  const added = await trial.triedBoth({ ...move, next: more }, 'up');
  expect(added.back).toEqual({ wrong: [], others: 0 });
  const less = design.withoutField(database, age);
  const gone = await trial.triedBoth({ ...move, next: less }, 'up');
  expect(gone.wrong).toEqual([]);
  expect(gone.back).toBe('none');
  // A number that was a text comes back as one, but not as it was written
  const text = { [table]: [{ id: '1', values: { [age]: '1,020 yen' } }] };
  const old = design.withChange(database, age, { kind: 'text' });
  const turned = await trial.triedBoth(
    { ...move, database: old, rows: text, next: database, said: { [age]: '7' } },
    'up',
  );
  expect(turned.back).toEqual({ wrong: [], others: 1 });
});
