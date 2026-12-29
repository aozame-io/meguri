/** An approval is made of a table, flows and boards like any others. */
import { afterEach, expect, test } from 'bun:test';

import { formOf, readDiagram, workflowOf } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import { clear } from '../../../tests/stage';
import type { Flow } from '../src/loading';
import type { OldRun } from '../src/oldRuns';
import type { Row } from '../src/store';
import { keptBefore } from './before';
import { memoryStore } from './memoryStore';

setupDom();
afterEach(clear);

const wayOf = (flow: Flow | undefined) => {
  if (flow === undefined) throw new Error('no flow');
  return workflowOf(flow.drawing);
};
const seeded = async () => {
  const [{ load }, { tablesOf, library }, { pressed }] = await Promise.all([
    import('../src/loading'),
    import('../src/tables'),
    import('../src/press'),
  ]);
  const kept = await load(memoryStore().store);
  const tables = tablesOf(kept.database);
  const table = tables.find(({ title }) => title === 'Expenses');
  if (table === undefined) throw new Error('no table');
  const [state = '', turn = ''] = table.fields.slice(-3).map(({ id }) => id);
  const known = { tables, library: library(tables, kept.rows) };
  /** The row after that button, and how it stands then. */
  const after = (answer: string, row: Row): { row: Row; says: string[] } => {
    const next = pressed(
      { by: 'Ann', flow: 'approvals', answer, fields: [], values: {}, open: { table, row } },
      kept.flows,
      known,
    );
    const [put] = 'put' in next ? next.put : [];
    if (put === undefined) throw new Error('refused');
    const { values } = put.row;
    return { row: put.row, says: [values[state] ?? '', values[turn] ?? ''] };
  };
  const rowWith = (title: string): Row => {
    const found = kept.rows[table.id]?.find(({ values }) => Object.values(values).includes(title));
    if (found === undefined) throw new Error(`no row ${title}`);
    return found;
  };
  return { kept, table, after, rowWith, amount: table.fields[4]?.id ?? '' };
};

test('it goes from one to the next, by what stands in the row', async () => {
  const { after, rowWith, amount } = await seeded();
  const book = rowWith('Book on type');
  expect(after('Approve', book).says).toEqual(['Approved', '']);
  const first = after('Approve', { ...book, values: { ...book.values, [amount]: '500' } });
  expect(first.says).toEqual(['Waits for approval', 'Director']);
  expect(after('Approve', first.row).says).toEqual(['Approved', '']);
  // Who asked for it gets it back, and it begins anew
  const back = after('Send back', first.row);
  expect(back.says).toEqual(['Sent back', 'Ken Ito']);
  expect(after('Ask again', back.row).says).toEqual(['Waits for approval', 'Team lead']);
});

test('all of its flows are right, and nothing in them is of a kind of its own', async () => {
  const { kept, table } = await seeded();
  const [{ STEPS }, { rulesOfFlow }] = await Promise.all([
    import('../src/flow'),
    import('../src/flowRules'),
  ]);
  Object.values(kept.flows).forEach(({ drawing }) => {
    const way = workflowOf(drawing);
    expect(rulesOfFlow(table.fields, [table]).check?.(way)).toEqual([]);
    expect(way.steps.filter(({ kind }) => !STEPS.some(({ name }) => name === kind))).toEqual([]);
  });
});

test('it is one flow, and the row says where it waits', async () => {
  const { kept, table, rowWith } = await seeded();
  const { waitOf, awaitedIn, startsIn } = await import('../src/waits');
  expect(Object.keys(kept.flows)).toEqual(['approvals']);
  const way = wayOf(kept.flows['approvals']);
  expect(startsIn(way)).toEqual(['Claim it', 'Claim it urgently']);
  expect(awaitedIn(way)).toEqual(['Approve', 'Send back', 'Ask again']);
  const at = (title: string) => waitOf(way, { table, row: rowWith(title) })?.id;
  const ids = ['Book on type', 'Train to Osaka', 'Monitor'].map(at);
  expect(ids).not.toContain(undefined);
  expect(new Set(ids).size).toBe(3);
  // What is through waits nowhere
  expect(at('Desk lamp')).toBeUndefined();
});

test('flows of version 10, one for each button, become one that does the same', async () => {
  const { store } = memoryStore();
  const [{ load }, { splitFor }, { longWay, urgentWay }, { asDrawings, asForms }, meguri, form] =
    await Promise.all([
      import('../src/loading'),
      import('../src/splitFlows'),
      import('../src/seedFlows'),
      import('../src/written'),
      import('meguri/preact'),
      import('../src/form'),
    ]);
  const { database } = await load(store);
  const { tablesOf } = await import('../src/tables');
  const table = tablesOf(database).find(({ title }) => title === 'Expenses');
  const design = await store.readDesign();
  if (design === undefined || table === undefined) throw new Error('nothing was kept');
  const [state = '', turn = '', comment = ''] = table.fields.slice(-3).map(({ id }) => id);
  const split = splitFor(table, {
    columns: { state, turn, comment, by: table.fields[2]?.id ?? '', isAsked: true },
    ways: [longWay(table.id), urgentWay(table.id)],
    ids: { approve: 'yes', back: 'back', again: 'again', check: 'check', progress: 'progress' },
  });
  const [ask, urgent] = split.asks;
  if (ask === undefined || urgent === undefined) throw new Error('no flows');
  const parts = [
    { id: 'go', kind: 'button', text: 'Claim it', data: { flow: 'ask' } },
    { id: 'now', kind: 'button', text: 'Now', data: { flow: 'urgent' } },
  ];
  const { flowFrom } = await import('../src/flow');
  const note = meguri.writeDiagram(flowFrom(table.id));
  await store.writeDesign({
    ...design,
    version: 10,
    boards: {
      claims: { name: 'Claim', form: meguri.writeDiagram(form.boardOf(parts)) },
      ...asForms(split.boards),
    },
    flows: {
      ...asDrawings({
        ask: { name: 'Expenses: ask', drawing: ask },
        urgent: { name: 'Mine', drawing: urgent },
        ...split.flows,
      }),
      // No button begins that one
      other: { name: 'Other', drawing: note },
    },
  });
  const { flows, boards } = await load(store);
  expect(Object.values(flows).map(({ name }) => name)).toEqual([
    'Expenses: from asking to approval',
    'Other',
  ]);
  const buttonsOn = (id: string) => {
    const board = boards[id];
    return board === undefined
      ? []
      : formOf(board.form)
          .fields.filter(({ kind }) => kind === 'button')
          .map(({ data }) => data);
  };
  expect(buttonsOn('claims')).toEqual([
    { flow: 'ask', answer: 'Claim it' },
    { flow: 'ask', answer: 'Now' },
  ]);
  expect(buttonsOn('check')).toEqual(
    ['Approve', 'Send back', 'Ask again'].map((answer) => ({
      flow: 'ask',
      answer,
      when: 'Assigned to',
      whenIs: '@me',
    })),
  );
  // It has the same steps as one that is made anew
  const kept = await load(memoryStore().store);
  const shapeOf = (drawing: Parameters<typeof workflowOf>[0] | undefined) => {
    if (drawing === undefined) return [];
    const { steps, lines } = workflowOf(drawing);
    return [...steps.map(({ kind }) => kind), String(lines.length)].toSorted();
  };
  expect(shapeOf(flows['ask']?.drawing)).toEqual(shapeOf(kept.flows['approvals']?.drawing));
});

test('what was on its way with an older version is a row, and stands as it did', async () => {
  // They come once it is known which table they are for
  const runs: OldRun[] = [];
  const { store, ids, design: before, boardWith } = await keptBefore({}, runs);
  const count = { id: 'sum', kind: 'stat', text: 'Spent', data: { table: ids.expenses.id } };
  const sums = { name: 'Sums', form: boardWith([count]) };
  await store.writeDesign({ ...before, boards: { ...before.boards, sums } });
  const [{ longWay }, { drawn }] = await Promise.all([
    import('../src/seedFlows'),
    import('../src/flow'),
  ]);
  const runWith = (id: string, more: Partial<OldRun>): OldRun => ({
    id,
    at: `2026-12-0${id}`,
    by: 'Mika Sato',
    board: 'claims',
    flow: 'approvals',
    said: [
      { id: 'a', title: 'title', value: `Trip ${id}`, text: `Trip ${id}` },
      { id: 'b', title: 'category_id', value: '1', text: 'Travel' },
      { id: 'c', title: 'Amount', value: '900', text: '900' },
    ],
    way: workflowOf(drawn(longWay(ids.expenses.id))),
    approvals: 0,
    saved: [],
    isReturned: false,
    ...more,
  });
  runs.push(
    runWith('1', {}),
    runWith('2', { approvals: 1 }),
    runWith('3', { isReturned: true }),
    // That one is a row already
    runWith('4', { approvals: 2, saved: ['save'] }),
  );
  const { load } = await import('../src/loading');
  const { rows, boards } = await load(store);
  const { tablesOf } = await import('../src/tables');
  const design = await store.readDesign();
  const table = tablesOf(await readDiagram(design?.database ?? '')).find(
    ({ id }) => id === ids.expenses.id,
  );
  const columns = ['title', 'category_id', 'State', 'Assigned to', 'Requested by'].map(
    (title) => table?.fields.find((field) => field.title === title)?.id ?? '',
  );
  expect(
    rows[ids.expenses.id]?.map(({ id, values }) => [
      id,
      ...columns.map((one) => values[one] ?? ''),
    ]),
  ).toEqual([
    ['1', 'Train', '1', 'Approved', '', ''],
    ['2', 'Trip 1', '1', 'Waits for approval', 'Team lead', 'Mika Sato'],
    ['3', 'Trip 2', '1', 'Waits for approval', 'Director', 'Mika Sato'],
    ['4', 'Trip 3', '1', 'Sent back', 'Mika Sato', 'Mika Sato'],
  ]);
  const check = Object.values(boards).find(({ name }) => name === 'Approve: expenses');
  if (check === undefined) throw new Error('no board');
  expect(
    formOf(check.form)
      .fields.filter(({ kind }) => kind === 'button')
      .map(({ text }) => text),
  ).toEqual(['Approve', 'Send back', 'Ask again']);
  // What was counted before is still only what is approved
  const { sums: after = check } = boards;
  const [sum] = formOf(after.form).fields;
  expect(sum?.data).toEqual({ table: ids.expenses.id, where: columns[2] ?? '', is: 'Approved' });
  // Only once
  const again = await load(store);
  expect(again.rows).toEqual(rows);
  expect(again.migrations).toHaveLength(2);
});

test('a button is there for whom and while the open row says so', async () => {
  const { isMeant } = await import('../src/meant');
  const kept = {
    organization: { units: [], members: [{ id: '1', name: 'Ann', title: 'Boss' }] },
  };
  const user = kept.organization.members[0];
  const saidWith = (state: string, who: string) =>
    [
      ['State', state],
      ['Who', who],
    ].map(([title = '', text = '']) => ({
      title,
      text,
      value: text,
      table: undefined,
      isAsked: false,
    }));
  const data = { when: 'State', whenIs: 'new', whenAlso: 'Who', whenAlsoIs: '@me' };
  const isThere = (state: string, who: string) =>
    isMeant({ data }, saidWith(state, who), { user, kept });
  expect(isThere('new', 'Boss')).toBe(true);
  expect(isThere('new', 'Ann')).toBe(true);
  expect(isThere('old', 'Ann')).toBe(false);
  expect(isThere('new', '')).toBe(false);
  // Nobody has that name, so somebody else has to be able to do it
  expect(isThere('new', 'Someone')).toBe(true);
  expect(isMeant({ data: {} }, [], { user, kept })).toBe(true);
});
