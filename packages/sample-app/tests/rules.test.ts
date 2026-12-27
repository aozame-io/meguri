/** What the tables, the forms and the flows say, without a page. */
import { beforeAll, describe, expect, test } from 'bun:test';

import { diagramFromText, workflowOf, type Workflow } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import type { Row } from '../src/store';
import type { Table } from '../src/tables';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([import('../src/tables'), import('../src/form'), import('../src/flow')]);
type Loaded = Awaited<ReturnType<typeof load>>;
let tables: Loaded[0];
let form: Loaded[1];
let flow: Loaded[2];
let shop: Table[];
let users: Table;
let orders: Table;
beforeAll(async () => {
  [tables, form, flow] = await load();
  shop = tables.tablesOf(
    diagramFromText(`CREATE TABLE users (id int PRIMARY KEY, mail varchar(80) NOT NULL UNIQUE);
      CREATE TABLE orders (id uuid PRIMARY KEY, user_id int NOT NULL REFERENCES users (id), total decimal(8, 2),
        paid boolean DEFAULT true, state varchar(9) NOT NULL DEFAULT 'it''s new', note text, day date, sent timestamp);
      CREATE TABLE codes (code varchar(9) PRIMARY KEY);
      COMMENT ON TABLE users IS 'People';`),
  );
  const [first, second] = shop;
  if (first === undefined || second === undefined) throw new Error('no tables');
  users = first;
  orders = second;
});
const rowOf = (id: string, values: Row['values']): Row => ({
  id,
  values,
  way: { steps: [], lines: [] },
  approvals: 0,
  isReturned: false,
});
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
  expect(known.says(field, '1')).toBe('ann@a.example');
  expect(known.holdersOf(users, ann)).toEqual(['orders']);
  expect(known.holdersOf(orders, order)).toEqual([]);
  expect(Object.keys(known.wrongIn(users, { [mail]: 'ann@a.example' }))).toEqual([mail]);
  expect(known.wrongIn(users, { [mail]: 'ann@a.example' }, '1')).toEqual({});
  expect(Object.keys(known.wrongIn(users, { [mail]: '' }))).toEqual([mail]);
});

test('a form has all columns that are asked for, and says which are missing or gone', () => {
  const made = form.formFrom(orders);
  expect(form.askedIn(made, orders).fields.map(({ text }) => text)).toEqual(
    orders.fields.slice(1).map(({ title }) => title),
  );
  const { check } = form.rulesOfForm(orders);
  const asked = workflowOf(made);
  expect(check?.(asked)).toEqual([]);
  const left = asked.steps.filter(({ text }) => text === 'note');
  // The state has a value of its own
  expect(check?.({ steps: left, lines: [] })).toHaveLength(1);
  const fewer = { ...orders, fields: orders.fields.filter(({ title }) => title !== 'note') };
  expect(form.rulesOfForm(fewer).check?.(asked)).toHaveLength(1);
  expect(form.askedIn(made, fewer).fields).toHaveLength(6);
});

describe('a flow', () => {
  const wayWith = (lines: readonly [string, string, string?][]): Workflow =>
    workflowOf(
      flow.drawn({
        steps: [
          { id: 'start', kind: 'request' },
          { id: 'lead', kind: 'approval', data: { approver: 'Lead' } },
          {
            id: 'large',
            kind: 'condition',
            data: { field: idOf(orders, 'total'), over: '100' },
          },
          { id: 'boss', kind: 'approval', data: { approver: 'Boss' } },
          { id: 'done', kind: 'end' },
        ],
        lines: lines.map(([from, to, text], i) => ({ id: `line-${i}`, from, to, text })),
      }),
    );
  const RIGHT: [string, string, string?][] = [
    ['start', 'lead'],
    ['lead', 'large'],
    ['large', 'boss', 'Yes'],
    ['large', 'done', 'No'],
    ['boss', 'done'],
  ];
  test('waits for one after another, by what was filled in', () => {
    const way = wayWith(RIGHT);
    const waits = (total: string, approvals: number, isReturned = false): string | undefined =>
      flow.progressOf({ way, values: { [idOf(orders, 'total')]: total }, approvals, isReturned })
        .waitsFor;
    expect([waits('200', 0), waits('200', 1), waits('200', 2)]).toEqual([
      'Lead',
      'Boss',
      undefined,
    ]);
    expect([waits('100', 1), waits('', 1), waits('200', 0, true)]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(flow.approversIn(way)).toEqual(['Lead', 'Boss']);
  });
  test('is not taken while something is wrong in it', () => {
    const { check } = flow.rulesOfFlow(flow.numbersIn(orders));
    expect(check?.(wayWith(RIGHT))).toEqual([]);
    expect(check?.(workflowOf(flow.flowFrom()))).toEqual([]);
    // Back to the lead, instead of on
    expect(check?.(wayWith([...RIGHT.slice(0, 4), ['boss', 'lead']]))).toHaveLength(1);
    expect(check?.(wayWith([...RIGHT, ['boss', 'large']]))).toHaveLength(2);
    expect(check?.(wayWith(RIGHT.filter((line) => line[2] !== 'No')))).toHaveLength(1);
    // The condition asks for a column that another table does not have
    expect(flow.rulesOfFlow(flow.numbersIn(users)).check?.(wayWith(RIGHT))).toHaveLength(1);
  });
});
