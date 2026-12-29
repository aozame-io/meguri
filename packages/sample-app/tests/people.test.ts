/** The organization stands on a board like any other. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import { heading, press, start } from './appPage';
import { keptBefore, PEOPLE } from './before';

setupDom();
afterEach(clear);

const goTo = async (hash: string): Promise<void> => {
  location.hash = hash;
  await Bun.sleep(0);
  await flush();
};
const inputs = (): HTMLInputElement[] => all('dialog[open] input') as HTMLInputElement[];
const saved = async (): Promise<void> => {
  one('dialog[open] [type="submit"]').click();
  await waitFor(() => all('dialog[open]').length === 0);
};
const chart = (): string => one('.shown').textContent;
const inRow = (text: string, name: string): HTMLElement | undefined => {
  const row = all('tbody tr').find(({ textContent }) => textContent.includes(text));
  // The one that is asked for once more comes last
  return [...(row?.querySelectorAll<HTMLElement>('button, a') ?? [])].findLast(
    ({ textContent }) => textContent === name,
  );
};

test('its board has only parts like any others, and can be copied and deleted', async () => {
  const { again } = await start();
  // Where its page was once, its board is now
  await goTo('#/people');
  expect(heading()).toBe('Organization');
  // The chart says who is where
  expect(chart()).toMatch(
    /The company.*Aya Mori.*Director.*Sales.*Mika Sato.*Team lead.*Design.*Ken Ito/u,
  );
  const { boards, rows } = await again();
  const { formOf } = await import('meguri/preact');
  const { people } = boards;
  expect(people && formOf(people.form).fields.map(({ kind }) => kind)).toEqual([
    'tree',
    'rows',
    'rows',
    'rows',
  ]);
  await press('Boards');
  inRow('Organization', 'Make a copy')?.click();
  await flush();
  await press('Done');
  expect(chart()).toContain('Aya Mori');
  await press('Boards');
  const names = () => all('tbody th').map(({ textContent }) => textContent);
  expect(names()).toContain('Organization 2');
  const own = all('tbody tr').find(
    ({ textContent }) =>
      textContent.startsWith('Organization') && !textContent.includes('Organization 2'),
  );
  own?.querySelectorAll<HTMLElement>('dialog button').forEach((button) => {
    if (button.textContent === 'Delete') button.click();
  });
  await waitFor(() => !names().includes('Organization'));
  const after = await again();
  expect(after.rows).toEqual(rows);
  // The old link leads to the list then
  await goTo('#/people');
  expect(heading()).toBe('Boards');
});

test('people are added, changed and deleted there, and are who the app goes by at once', async () => {
  const { again } = await start();
  await goTo('#/people');
  const add = (list: number): void =>
    all('.shown button')
      .filter(({ textContent }) => textContent === 'Add a row')
      .at(list)
      ?.click();
  // Titles are chosen, so it has to be there first
  add(2);
  await flush();
  const [clerk] = inputs();
  if (clerk !== undefined) clerk.value = 'Clerk';
  await saved();
  add(0);
  await flush();
  const [name] = inputs();
  if (name === undefined) throw new Error('there are no fields');
  name.value = 'Rin Abe';
  const [unit, title] = all('dialog[open] select') as HTMLSelectElement[];
  if (unit === undefined || title === undefined) throw new Error('there is nothing to choose');
  unit.value = '2';
  title.value = '3';
  await saved();
  expect(chart()).toMatch(/Sales.*Mika Sato.*Rin Abe.*Clerk/u);
  // They can use the app
  expect(one('header').textContent).toContain('Rin Abe');
  inRow('Rin Abe', 'Edit')?.click();
  await flush();
  const [first] = inputs();
  if (first !== undefined) first.value = 'Rin Ito';
  await saved();
  expect(chart()).toContain('Rin Ito');
  inRow('Rin Ito', 'Delete')?.click();
  await waitFor(() => !chart().includes('Rin Ito'));
  const { rows, people } = await again();
  expect(rows[people?.members.table ?? '']).toHaveLength(3);
});

test('a part says who may change its rows', async () => {
  const { mayEdit, ALL } = await import('../src/user');
  const [aya, mika] = PEOPLE.members;
  const can = (edits?: string): boolean[] =>
    [aya, mika].map((user) => mayEdit(PEOPLE, user, edits));
  expect(can()).toEqual([false, false]);
  expect(can('')).toEqual([false, false]);
  expect(can(ALL)).toEqual([true, true]);
  expect(can('Director')).toEqual([true, false]);
  // Nobody has it, so it lets nobody
  expect(can('Gone')).toEqual([false, false]);
});

test('units that would be in themselves stand at the top', async () => {
  const { parentsIn } = await import('../src/tree');
  const rows = [
    ['1', undefined],
    ['2', '1'],
    ['3', '4'],
    ['4', '3'],
    ['5', '5'],
    ['6', 'gone'],
    ['7', '3'],
  ] as const;
  expect([...parentsIn(rows)]).toEqual([
    ['2', '1'],
    ['7', '3'],
  ]);
});

test('what somebody kept before comes into the tables, and nobody is lost', async () => {
  const { store, ids, design } = await keptBefore();
  const { load } = await import('../src/loading');
  const { formOf } = await import('meguri/preact');
  const { organizationOf } = await import('../src/organization');
  const { tablesOf, titlesIn } = await import('../src/tables');
  const {
    database: after,
    rows,
    people,
    boards,
    flows,
    snapshots,
    migrations,
    applied,
  } = await load(store);
  const { units, members } = organizationOf(people, rows, titlesIn(people, tablesOf(after), rows));
  const unitOf = (id?: string): string | undefined => units.find((unit) => unit.id === id)?.name;
  expect(members.map(({ id, name, unit, title }) => [id, name, unitOf(unit), title])).toEqual([
    ['1', 'Mika Sato', 'Sales', 'Team lead'],
    // Only the table knew where they were
    ['2', 'Ken Ito', 'Design', undefined],
    ['3', 'Aya Mori', 'The company', 'Director'],
    // Number 4 is taken: an expense still has it
    ['5', 'Rin Abe', 'Sales', undefined],
  ]);
  expect(units.map(({ name, parent }) => [name, unitOf(parent)])).toEqual([
    ['The company', undefined],
    ['Sales', 'The company'],
    ['Design', undefined],
  ]);
  expect(people?.members.table).toBe(ids.members.id);
  // The next one does not get a number of before
  const [next] = await store.writeRows([{ table: ids.members.id, values: {} }], []);
  expect(next?.id).toBe('6');
  const partsOn = (id: string) => {
    const { [id]: board } = boards;
    return (board === undefined ? [] : formOf(board.form).fields).map(({ kind, data }) => [
      kind,
      data,
    ]);
  };
  // What was sent is in the table of the expenses now, with a column for who has it, and one for who asked
  const { fields = [] } = tablesOf(after).find(({ id }) => id === ids.expenses.id) ?? {};
  const [by = '', state = '', turn = ''] = fields.slice(-4).map(({ id }) => id);
  const { id: table } = ids.expenses;
  const [check = ''] =
    Object.entries(boards).find(([, { name }]) => name === 'Approve: expenses') ?? [];
  // The number of a row and what somebody says are only seen in the row itself
  const shut = [fields[0], fields.at(-1)].map((field) => field?.id).join(' ');
  expect(partsOn('you')).toEqual([
    ['cards', { table: '@boards', where: '@kind', is: 'Form', hides: '@kind' }],
    ['rows', { table, hides: shut, where: turn, is: '@me', opens: check }],
    ['rows', { table, hides: shut, where: by, is: '@me', opens: check }],
  ]);
  expect(rows[table]?.map(({ values }) => values[state])).toEqual(['Approved']);
  expect(partsOn('people').map(([kind]) => kind)).toEqual(['tree', 'rows', 'rows', 'rows']);
  expect(partsOn('people')[1]?.[1]).toMatchObject({ for: 'Director', edits: '*' });
  // The board that was only to add people is not needed any more
  expect(Object.values(boards).map(({ name }) => name)).toEqual([
    'For you',
    'Organization',
    'Claim',
    'Approve: expenses',
    'Progress: expenses',
  ]);
  expect(Object.values(flows).map(({ name }) => name)).toEqual([
    'expenses: from asking to approval',
  ]);
  expect(snapshots.map(({ database }) => database)).toEqual([design.database]);
  expect(applied).toEqual(migrations.map(({ id }) => id));
  expect(await load(store)).toMatchObject({ applied, people });
});

test('a board for new people that somebody changed stays', async () => {
  const { store, design, boardWith } = await keptBefore();
  const form = boardWith([{ id: 'name', kind: 'text', text: 'Full name' }]);
  await store.writeDesign({ ...design, boards: { members: { name: 'Mine', form } } });
  const { load } = await import('../src/loading');
  const { boards, flows } = await load(store);
  expect(Object.keys(boards)).toContain('members');
  expect(Object.keys(flows)).toContain('joining');
});

test('what was kept long before gets the boards that came since, once', async () => {
  const { store, design } = await keptBefore();
  const { people: _people, ...boards } = design.boards;
  await store.writeDesign({ ...design, version: 5, boards });
  const { load } = await import('../src/loading');
  const read = await load(store);
  expect(read.boards['people']?.name).toBe('Organization');
  // Whoever deletes it does not get it again
  const now = await store.readDesign();
  if (now === undefined) throw new Error('nothing was kept');
  const { people: _gone, ...left } = now.boards;
  await store.writeDesign({ ...now, boards: left });
  const after = await load(store);
  expect(after.boards['people']).toBeUndefined();
});

test('the menu at the side stays as wide as somebody made it', async () => {
  await start();
  const edge = one('[role="separator"]');
  const width = Number(edge.getAttribute('aria-valuenow'));
  edge.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await flush();
  const now = edge.getAttribute('aria-valuenow') ?? '';
  expect(Number(now)).toBeGreaterThan(width);
  expect(localStorage.getItem('meguri-sample-settings')).toContain(`"side":${now}`);
});
