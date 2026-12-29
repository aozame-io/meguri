/** With version 12 nothing of the first tables is said twice. */
import { afterEach, expect, test } from 'bun:test';

import { formOf, readDiagram, workflowOf, type Diagram } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import { clear } from '../../../tests/stage';
import { keptWith11 } from './before11';

setupDom();
afterEach(clear);

const wayOf = (drawing: Diagram | undefined) => {
  if (drawing === undefined) throw new Error('no flow');
  return workflowOf(drawing);
};

test('what stood in the expenses with version 11 comes into tables of its own, and nothing is lost', async () => {
  const { store, tables, columns } = await keptWith11();
  const [{ load }, { tablesOf, library, titlesIn }, { waitOf }, { VERSION }, { organizationOf }] =
    await Promise.all([
      import('../src/loading'),
      import('../src/tables'),
      import('../src/waits'),
      import('../src/upgrade'),
      import('../src/organization'),
    ]);
  const kept = await load(store);
  const all = tablesOf(kept.database);
  const known = library(all, kept.rows);
  const saidIn = (title: string): string[][] => {
    const table = all.find((one) => one.title === title);
    if (table === undefined) throw new Error(`no table ${title}`);
    const { id, fields } = table;
    return (kept.rows[id] ?? []).map((row) =>
      fields.slice(1).map((field) => known.says(field, row.values[field.id] ?? '')),
    );
  };
  expect(saidIn('Titles')).toEqual([['Director'], ['Team lead'], ['The bank']]);
  expect(saidIn('State').flat()).toEqual([
    'Waits for approval',
    'Sent back',
    'Approved',
    'On hold',
  ]);
  expect(saidIn('Members').map((row) => row.at(-1))).toEqual(['Director', 'Team lead', '—']);
  expect(saidIn('Expenses').map((row) => [row[0], row.at(-2), row.at(-1)])).toEqual([
    ['Done', 'Approved', '—'],
    ['Waits', 'Waits for approval', 'Team lead'],
    ['Back', 'Sent back', '—'],
    ['Else', 'On hold', 'The bank'],
  ]);
  expect(saidIn('Approvals')).toEqual([
    ['Back', '—', 'Sent back', 'Which one?', '—'],
    ['Else', '—', 'On hold', 'Later', '—'],
  ]);
  const { members } = organizationOf(kept.people, kept.rows, titlesIn(kept.people, all, kept.rows));
  expect(members.map(({ title }) => title)).toEqual(['Director', 'Team lead', undefined]);
  // The flow goes on from where each of them was
  const way = wayOf(kept.flows['approvals']?.drawing);
  const expenses = all.find(({ id }) => id === tables.expenses.id);
  if (expenses === undefined) throw new Error('the expenses are gone');
  const waits = (kept.rows[expenses.id] ?? []).map(
    (row) => waitOf(way, { table: expenses, row }) !== undefined,
  );
  expect(waits).toEqual([false, true, true, false]);
  const partsOn = (id: string) => {
    const { [id]: board } = kept.boards;
    return board === undefined ? [] : formOf(board.form).fields;
  };
  expect(partsOn('you').map(({ id, data }) => [id, data['where'], data['is']])).toEqual([
    ['waiting', columns.turn, '@me'],
    ['back', columns.by, '@me'],
    ['sum', columns.state, '3'],
  ]);
  expect(partsOn('people').map(({ id }) => id)).toHaveLength(4);
  expect(partsOn('check').at(-1)?.data['is']).toBe('@open');
  expect(Object.keys(kept.views)).toEqual(['all-expenses', 'roster', 'decisions']);
  // It is one more step of the history, and the data of before can be had again
  expect(kept.migrations).toHaveLength(1);
  expect(kept.snapshots).toHaveLength(1);
  const design = await store.readDesign();
  expect(design?.version).toBe(VERSION);
  const again = await load(store);
  expect(again.rows).toEqual(kept.rows);
});

test('a flow for expenses that somebody has changed goes on as it is', async () => {
  const { store, design, tables } = await keptWith11();
  const { approvals } = design.flows;
  if (approvals === undefined) throw new Error('no flow');
  const [{ load }, { drawn }, meguri] = await Promise.all([
    import('../src/loading'),
    import('../src/flow'),
    import('meguri/preact'),
  ]);
  const way = workflowOf(await readDiagram(approvals.drawing));
  const steps = way.steps.map(({ id, kind, data }) => ({
    id,
    kind,
    data: kind === 'condition' ? { ...data, over: '7' } : data,
  }));
  const drawing = meguri.writeDiagram(drawn({ ...way, steps }));
  await store.writeDesign({ ...design, flows: { approvals: { ...approvals, drawing } } });
  const before = await store.rowsOf(tables.expenses.id);
  const kept = await load(store);
  expect(kept.rows[tables.expenses.id]).toEqual(before);
  const { steps: after } = wayOf(kept.flows['approvals']?.drawing);
  expect(after.find(({ kind }) => kind === 'condition')?.data['over']).toBe('7');
  expect(Object.keys(kept.views)).toEqual(['roster']);
});
