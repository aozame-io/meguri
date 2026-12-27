/** What the tables, the boards and the flows say, without a page. */
import { beforeAll, describe, expect, test } from 'bun:test';

import { diagramFromText, formOf, workflowOf, type Workflow } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import type { Row, Run, Values } from '../src/store';
import type { Table } from '../src/tables';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/tables'),
    import('../src/form'),
    import('../src/flow'),
    import('../src/run'),
    import('../src/design'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let tables: Loaded[0];
let form: Loaded[1];
let flow: Loaded[2];
let run: Loaded[3];
let design: Loaded[4];
const SHOP = `CREATE TABLE users (id int PRIMARY KEY, mail varchar(80) NOT NULL UNIQUE);
  CREATE TABLE orders (id uuid PRIMARY KEY, user_id int NOT NULL REFERENCES users (id), total decimal(8, 2),
    paid boolean DEFAULT true, state varchar(9) NOT NULL DEFAULT 'it''s new', note text, day date, sent timestamp);
  CREATE TABLE codes (code varchar(9) PRIMARY KEY);
  COMMENT ON TABLE users IS 'People';`;
let shop: Table[];
let users: Table;
let orders: Table;
beforeAll(async () => {
  [tables, form, flow, run, design] = await load();
  shop = tables.tablesOf(diagramFromText(SHOP));
  const [first, second] = shop;
  if (first === undefined || second === undefined) throw new Error('no tables');
  users = first;
  orders = second;
});
const rowOf = (id: string, values: Values): Row => ({ id, values });
const idOf = (table: Table, title: string): string =>
  table.fields.find((field) => field.title === title)?.id ?? '';

describe('a column', () => {
  test('asks for what its type says', () => {
    expect(users.title).toBe('People');
    expect(orders.fields.map(({ title, asks }) => [title, asks])).toEqual([
      ['id', 'text'],
      ['user_id', 'row'],
      ['total', 'number'],
      ['paid', 'yesNo'],
      ['state', 'text'],
      ['note', 'long'],
      ['day', 'date'],
      ['sent', 'time'],
    ]);
  });
  test('is numbered when it is a key that nobody types, and begins with its own value', () => {
    expect(orders.fields.filter(({ isNumbered }) => isNumbered)).toHaveLength(1);
    expect(shop[2]?.fields[0]).toMatchObject({
      isNumbered: false,
      isRequired: true,
      isUnique: true,
    });
    expect(orders.fields.map(({ first }) => first).slice(3, 5)).toEqual(['true', "it's new"]);
  });
});

test('rows are told by what they refer to, and cannot be the same where they must not be', () => {
  const [mail, user] = [idOf(users, 'mail'), idOf(orders, 'user_id')];
  const [ann, order] = [rowOf('1', { [mail]: 'ann@a.example' }), rowOf('1', { [user]: '1' })];
  const known = tables.library(shop, { [users.id]: [ann], [orders.id]: [order] });
  const field = orders.fields.find(({ id }) => id === user);
  if (field === undefined) throw new Error('no field');
  expect(known.choicesOf(field)).toEqual([{ value: '1', title: 'ann@a.example' }]);
  // A board names only the table
  expect(known.choicesOf({ ...field, refers: { table: users.id, field: '' } })).toHaveLength(1);
  expect(known.says(field, '1')).toBe('ann@a.example');
  expect(known.goneSays(users, [ann])).toContain('orders');
  expect(known.goneSays(orders, [order])).toBe('It cannot be undone.');
  expect(Object.keys(known.wrongIn(users, { [mail]: 'ann@a.example' }))).toEqual([mail]);
  expect(known.wrongIn(users, { [mail]: 'ann@a.example' }, '1')).toEqual({});
  expect(Object.keys(known.wrongIn(users, { [mail]: '' }))).toEqual([mail]);
  const total = idOf(orders, 'total');
  expect(Object.keys(known.wrongIn(orders, { [user]: '7', [total]: 'much' }))).toEqual([
    user,
    total,
    idOf(orders, 'state'),
  ]);
});

test('tables are made and changed without their drawing', () => {
  const start = diagramFromText(SHOP);
  const [people] = tables.tablesOf(start);
  const made = design.withTableFor(start, 'Trips', [
    { title: 'Where to', asks: 'text', refers: undefined },
    { title: 'Who', asks: 'row', refers: { table: people?.id ?? '', field: '' } },
  ]);
  const trips = tables.tablesOf(made.database).find(({ id }) => id === made.id);
  expect(trips?.title).toBe('Trips');
  expect(trips?.fields.map(({ title, asks }) => [title, asks])).toEqual([
    ['No.', 'number'],
    ['Where to', 'text'],
    ['Who', 'row'],
  ]);
  const place = trips?.fields[1]?.id ?? '';
  const next = design.withChange(made.database, place, {
    title: 'Cost',
    kind: 'number',
    isRequired: true,
  });
  const changed = tables.tablesOf(next).flatMap(({ fields }) => fields);
  expect(changed.find(({ id }) => id === place)).toMatchObject({
    title: 'Cost',
    asks: 'number',
    isRequired: true,
  });
  expect(tables.tablesOf(design.withoutTable(next, made.id))).toHaveLength(3);
  expect(design.freeTitle('Trips', [{ name: 'Trips' }, { title: 'Trips 2' }])).toBe('Trips 3');
});

describe('a board', () => {
  test('is empty, or has the fields of a table and a button', () => {
    expect(formOf(form.boardFor()).fields).toEqual([]);
    const board = { name: '', form: form.boardFor(tables.askedOf(orders), 'way') };
    expect(form.fieldsOn(board).map(({ title, asks }) => [title, asks])).toEqual(
      orders.fields.slice(1).map(({ title, asks }) => [title, asks]),
    );
    expect(form.begins(board, 'way')).toBe(true);
    expect(form.begins(board, 'other')).toBe(false);
    expect(form.choosesFrom(board, users.id)).toBe(true);
  });
  test('says what is not chosen yet, or is there twice', () => {
    const drawing = flow.flowFrom();
    const parts = workflowOf(form.boardFor(tables.askedOf(orders), 'way'));
    const { check } = form.rulesOfBoard(shop, { way: { name: 'Way', drawing } });
    expect(check?.(parts)).toEqual([]);
    expect(form.rulesOfBoard([], {}).check?.(parts)).toHaveLength(2);
    const [first] = parts.steps;
    if (first === undefined) throw new Error('no parts');
    expect(check?.({ steps: [first, { ...first, id: 'again' }], lines: [] })).toHaveLength(1);
  });
});

const drawingWith = (lines: readonly [string, string, string?][], table = '') =>
  flow.drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', data: { approver: 'Lead' } },
      { id: 'large', kind: 'condition', data: { field: 'total', over: '100' } },
      { id: 'boss', kind: 'approval', data: { approver: 'Boss' } },
      { id: 'save', kind: 'save', data: { table } },
      { id: 'done', kind: 'end' },
    ],
    lines: lines.map(([from, to, text], i) => ({ id: `line-${i}`, from, to, text })),
  });
const RIGHT: [string, string, string?][] = [
  ['start', 'lead'],
  ['lead', 'large'],
  ['large', 'boss', 'Yes'],
  ['large', 'save', 'No'],
  ['boss', 'save'],
  ['save', 'done'],
];

describe('a flow', () => {
  const wayWith = (lines: readonly [string, string, string?][]): Workflow =>
    workflowOf(drawingWith(lines, orders.id));
  test('is not taken while something is wrong in it', () => {
    const asked = tables.askedOf(orders);
    const { check } = flow.rulesOfFlow(asked, shop);
    expect(check?.(wayWith(RIGHT))).toEqual([]);
    expect(check?.(workflowOf(flow.flowFrom(orders.id)))).toEqual([]);
    // It has to be said where it is kept
    expect(check?.(workflowOf(flow.flowFrom()))).toHaveLength(1);
    // Back to the lead, instead of on
    expect(
      check?.(wayWith([...RIGHT.slice(0, 4), ['save', 'done'], ['boss', 'lead']])),
    ).toHaveLength(1);
    expect(check?.(wayWith([...RIGHT, ['boss', 'large']]))).toHaveLength(2);
    expect(check?.(wayWith(RIGHT.filter((line) => line[2] !== 'No')))).toHaveLength(1);
    // Without a board nobody knows what is asked. One that lacks the number and what has to be filled in is told
    expect(flow.rulesOfFlow([], shop).check?.(wayWith(RIGHT))).toEqual([]);
    expect(flow.rulesOfFlow(tables.askedOf(users), shop).check?.(wayWith(RIGHT))).toHaveLength(2);
  });
  test('knows what it needs when it is begun by itself', () => {
    const titles = flow.neededIn(wayWith(RIGHT), shop).map(({ title }) => title);
    expect(titles).toEqual(orders.fields.slice(1).map(({ title }) => title));
    expect(flow.neededIn(wayWith(RIGHT), []).map(({ title }) => title)).toEqual(['total']);
    expect(flow.neededIn(workflowOf(flow.flowFrom()), shop)).toEqual([]);
  });
});

describe('a press on a button', () => {
  const press = (values: Values, before?: Run) => {
    const ann = rowOf('1', { [idOf(users, 'mail')]: 'ann@a.example' });
    const known = { tables: shop, library: tables.library(shop, { [users.id]: [ann] }) };
    const board = { name: '', form: form.boardFor(tables.askedOf(orders), 'way') };
    const fields = form.fieldsOn(board);
    const filled = Object.fromEntries(fields.map(({ id, title }) => [id, values[title] ?? '']));
    const flows = { way: { name: 'Way', drawing: drawingWith(RIGHT, orders.id) } };
    const next = run.begun(
      { by: 'Ann', board: 'b', flow: 'way', fields, values: filled, before },
      flows,
      known,
    );
    return { next, known };
  };
  const begin = (values: Values) => {
    const { next, known } = press(values);
    if (!('run' in next)) throw new Error('refused');
    return { ...next, known };
  };
  const good = { user_id: '1', state: 'new' };
  test('waits for one after another, and is kept once all approved', () => {
    const { run: first, fresh, known } = begin({ ...good, total: '200' });
    expect([flow.waitsFor(first), fresh]).toEqual(['Lead', []]);
    const second = run.moved({ ...first, approvals: 1 }, known);
    expect([flow.waitsFor(second.run), second.fresh]).toEqual(['Boss', []]);
    const third = run.moved({ ...second.run, approvals: 2 }, known);
    expect(flow.progressOf(third.run).at).toBeUndefined();
    expect(third.fresh).toHaveLength(1);
    expect(third.fresh[0]).toMatchObject({
      table: orders.id,
      values: { [idOf(orders, 'total')]: '200', [idOf(orders, 'user_id')]: '1' },
    });
    // Never twice
    expect(run.moved(third.run, known).fresh).toEqual([]);
  });
  test('goes by what was filled in, and stops when it was sent back', () => {
    const { run: first, known } = begin({ ...good, total: '100' });
    expect(run.moved({ ...first, approvals: 1 }, known).fresh).toHaveLength(1);
    const back = { ...first, isReturned: true };
    expect(flow.waitsFor(back)).toBeUndefined();
    expect(run.moved(back, known).fresh).toEqual([]);
    const { next } = press(good, back);
    expect(next).toMatchObject({ run: { id: first.id, isReturned: false } });
  });
  test('is refused at once for what could not be kept later', () => {
    const { next } = press({ user_id: '9', total: 'much' });
    expect('wrong' in next && Object.keys(next.wrong)).toHaveLength(3);
  });
  test('stands still where it cannot be kept any more', () => {
    const { run: first } = begin({ ...good, total: '1' });
    const known = { tables: [users], library: tables.library([users], {}) };
    const next = run.moved({ ...first, approvals: 1 }, known);
    expect(next.fresh).toEqual([]);
    expect(run.stuckAt(next.run, known)).toContain('gone');
  });
});
