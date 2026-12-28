/** Changes of the tables wait until somebody lets the database have them. */
import { beforeAll, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/draft'),
    import('../src/design'),
    import('../src/tables'),
    import('meguri/preact'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let draft: Loaded[0];
let design: Loaded[1];
let tables: Loaded[2];
let meguri: Loaded[3];
beforeAll(async () => {
  [draft, design, tables, meguri] = await load();
});

type Thing = Parameters<Loaded[0]['isSameDatabase']>[0]['pages'][number]['things'][number];
const first = () => {
  const { database } = design.withTableFor(meguri.newDiagram(), 'People', [
    { title: 'Name', asks: 'text', refers: undefined },
    { title: 'Age', asks: 'text', refers: undefined },
  ]);
  const [people] = tables.tablesOf(database);
  if (people === undefined) throw new Error('no table');
  return { database, people };
};

test('all that changes is told before, with how much is lost', () => {
  const { database, people } = first();
  const [, name = '', age = ''] = people.fields.map(({ id }) => id);
  const rows = {
    [people.id]: [
      { id: '1', values: { [name]: 'Ann' } },
      { id: '2', values: {} },
    ],
  };
  const told = (next: typeof database) =>
    draft.changesIn(database, next, rows).map(({ kind, text }) => `${kind}: ${text}`);
  expect(told(database)).toEqual([]);
  expect(told(design.withTitle(database, people.id, 'Staff'))).toEqual([
    'other: The table “People” is now called “Staff”.',
  ]);
  const less = design.withoutField(database, name);
  const other = design.withChange(less, age, { kind: 'number', title: 'Years', isRequired: true });
  const more = design.withField(other, { table: people.id, kind: 'date', title: 'Since' });
  expect(told(design.withTableFor(more.database, 'Orders', []).database)).toEqual([
    'gone: People: Name is deleted, filled in 1 times.',
    'other: People: Age is now called “Years”.',
    'other: People: Age becomes Number instead of Short text.',
    'other: People: Age has to be filled in.',
    'added: People: Since is new (Date).',
    'added: The table “Orders” is new, with: No., Name.',
  ]);
  expect(told(design.withoutTable(database, people.id))).toEqual([
    'gone: The table “People” is deleted, with 2 rows.',
  ]);
  const inside = meguri.changeTables(database, (changes) => {
    changes.changeColumn(age, { standard: "'7'" });
  });
  expect(told(inside)).toEqual([
    'other: People: Age gets other details (name in the DB, default …).',
  ]);
});

test('a table that is only in another place is the same', () => {
  const { database, people } = first();
  const shift = (thing: Thing): Thing =>
    thing.id === people.id && thing.kind === 'shape'
      ? { ...thing, box: { ...thing.box, x: 500 } }
      : thing;
  const moved = {
    ...database,
    pages: database.pages.map((page) => ({ ...page, things: page.things.map(shift) })),
  };
  expect(draft.isSameDatabase(database, moved)).toBe(true);
  expect(draft.isSameDatabase(database, design.withTitle(database, people.id, 'Staff'))).toBe(
    false,
  );
});

test('a table that is made or deleted meanwhile is so in the draft too, and the draft stays', () => {
  const { database, people } = first();
  const waiting = design.withTitle(database, people.id, 'Staff');
  const more = design.withTableFor(database, 'Orders', []).database;
  const titles = (diagram: typeof database) => tables.tablesOf(diagram).map(({ title }) => title);
  const both = draft.carried(waiting, database, more);
  expect(titles(both)).toEqual(['Staff', 'Orders']);
  const without = design.withoutTable(more, people.id);
  expect(titles(draft.carried(both, more, without))).toEqual(['Orders']);
});

test('what an older app has kept stays, and gets what is new', async () => {
  const [{ load: loadKept }, { memoryStore }] = await Promise.all([
    import('../src/loading'),
    import('./memoryStore'),
  ]);
  const { store } = memoryStore();
  await loadKept(store);
  const begun = await store.readDesign();
  if (begun === undefined) throw new Error('nothing was kept');
  const { you: _you, ...boards } = begun.boards;
  const { version: _version, ...old } = begun;
  await store.writeDesign({ ...old, boards });
  const kept = await loadKept(store);
  expect(Object.keys(kept.boards).toSorted()).toEqual(Object.keys(begun.boards).toSorted());
  expect(Object.values(kept.rows).flat().length).toBeGreaterThan(0);
  // Whoever deletes it then does not get it again
  await store.writeDesign({ ...begun, boards });
  const again = await loadKept(store);
  expect(Object.keys(again.boards)).not.toContain('you');
});
