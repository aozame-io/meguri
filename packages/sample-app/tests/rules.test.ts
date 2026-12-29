/** What the tables, the boards and the flows say, without a page. */
import { beforeAll, describe, expect, test } from 'bun:test';

import { diagramFromText, formOf, workflowOf, type Workflow } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import type { Row, Values } from '../src/store';
import type { Table } from '../src/tables';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/tables'),
    import('../src/form'),
    import('../src/flow'),
    import('../src/press'),
    import('../src/design'),
    import('../src/sets'),
    import('../src/boardRules'),
    import('../src/flowRules'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let tables: Loaded[0];
let form: Loaded[1];
let flow: Loaded[2];
let press: Loaded[3];
let design: Loaded[4];
let sets: Loaded[5];
let boardRules: Loaded[6];
let flowRules: Loaded[7];
const SHOP = `CREATE TABLE users (id int PRIMARY KEY, mail varchar(80) NOT NULL UNIQUE);
  CREATE TABLE orders (id uuid PRIMARY KEY, user_id int NOT NULL REFERENCES users (id), total decimal(8, 2),
    paid boolean DEFAULT true, state varchar(9) NOT NULL DEFAULT 'it''s new', note text, day date, sent timestamp);
  CREATE TABLE codes (code varchar(9) PRIMARY KEY);
  COMMENT ON TABLE users IS 'People';`;
let shop: Table[];
let users: Table;
let orders: Table;
beforeAll(async () => {
  [tables, form, flow, press, design, sets, boardRules, flowRules] = await load();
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
    const { check } = boardRules.rulesOfBoard(shop, { way: { name: 'Way', drawing } });
    expect(check?.(parts)).toEqual([]);
    expect(boardRules.rulesOfBoard([], {}).check?.(parts)).toHaveLength(2);
    const [first] = parts.steps;
    if (first === undefined) throw new Error('no parts');
    expect(check?.({ steps: [first, { ...first, id: 'again' }], lines: [] })).toHaveLength(1);
  });
});

const drawingWith = (lines: readonly [string, string, string?][], table = '') =>
  flow.drawn({
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'large', kind: 'condition', data: { field: 'total', over: '100' } },
      { id: 'save', kind: 'save', data: { table } },
      {
        id: 'much',
        kind: 'save',
        data: {
          table,
          ...sets.withSets({ [idOf(orders, 'state')]: 'much', [idOf(orders, 'note')]: '@me' }),
        },
      },
      { id: 'done', kind: 'end' },
    ],
    lines: lines.map(([from, to, text], i) => ({ id: `line-${i}`, from, to, text })),
  });
const RIGHT: [string, string, string?][] = [
  ['start', 'large'],
  ['large', 'much', 'Yes'],
  ['large', 'save', 'No'],
  ['much', 'done'],
  ['save', 'done'],
];

describe('a flow', () => {
  const wayWith = (lines: readonly [string, string, string?][]): Workflow =>
    workflowOf(drawingWith(lines, orders.id));
  test('is not taken while something is wrong in it', () => {
    const asked = tables.askedOf(orders);
    const { check } = flowRules.rulesOfFlow(asked, shop);
    expect(check?.(wayWith(RIGHT))).toEqual([]);
    expect(check?.(workflowOf(flow.flowFrom(orders.id)))).toEqual([]);
    // It has to be said where it is kept
    expect(check?.(workflowOf(flow.flowFrom()))).toHaveLength(1);
    // Back to the beginning, instead of on
    expect(
      check?.(wayWith([...RIGHT.filter(([from]) => from !== 'save'), ['save', 'large']])),
    ).toHaveLength(1);
    expect(check?.(wayWith([...RIGHT, ['save', 'much']]))).toHaveLength(1);
    expect(check?.(wayWith(RIGHT.filter((line) => line[2] !== 'No')))).toHaveLength(1);
    // Without a board nobody knows what is asked. One that lacks the number and what has to be filled in is told
    expect(flowRules.rulesOfFlow([], shop).check?.(wayWith(RIGHT))).toEqual([]);
    expect(flowRules.rulesOfFlow(tables.askedOf(users), shop).check?.(wayWith(RIGHT))).toHaveLength(
      3,
    );
  });
  test('knows what it needs when it is begun by itself', () => {
    const titles = flow.neededIn(wayWith(RIGHT), shop).map(({ title }) => title);
    expect(titles).toEqual(orders.fields.slice(1).map(({ title }) => title));
    expect(flow.neededIn(wayWith(RIGHT), []).map(({ title }) => title)).toEqual(['total']);
    expect(flow.neededIn(workflowOf(flow.flowFrom()), shop)).toEqual([]);
  });
});

describe('a press on a button', () => {
  const pressWith = (
    drawing: ReturnType<typeof drawingWith>,
    values: Values,
    { open, isBlank = false }: { open?: Row; isBlank?: boolean } = {},
  ) => {
    const ann = rowOf('1', { [idOf(users, 'mail')]: 'ann@a.example' });
    const known = { tables: shop, library: tables.library(shop, { [users.id]: [ann] }) };
    const board = { name: '', form: form.boardFor(tables.askedOf(orders), 'way') };
    const fields = isBlank ? [] : form.fieldsOn(board);
    const filled = Object.fromEntries(fields.map(({ id, title }) => [id, values[title] ?? '']));
    return press.pressed(
      {
        by: 'Ann',
        flow: 'way',
        fields,
        values: filled,
        open: open && { table: orders, row: open },
      },
      { way: { name: 'Way', drawing } },
      known,
    );
  };
  const good = { user_id: '1', state: 'new' };
  test('goes by what was filled in, and writes what the flow says', () => {
    const drawing = drawingWith(RIGHT, orders.id);
    const [state, note] = [idOf(orders, 'state'), idOf(orders, 'note')];
    expect(pressWith(drawing, { ...good, total: '100', note: 'so' })).toMatchObject({
      fresh: [{ table: orders.id, by: 'Ann', values: { [state]: 'new', [note]: 'so' } }],
      put: [],
    });
    expect(pressWith(drawing, { ...good, total: '101', note: 'so' })).toMatchObject({
      fresh: [{ values: { [state]: 'much', [note]: 'Ann', [idOf(orders, 'user_id')]: '1' } }],
    });
  });
  test('is refused for what cannot be kept', () => {
    const next = pressWith(drawingWith(RIGHT, orders.id), { user_id: '9', total: 'much' });
    expect('wrong' in next && Object.keys(next.wrong)).toHaveLength(3);
  });
  test('changes the row that is open, and nothing else in it', () => {
    const [state, note, day] = ['state', 'note', 'day'].map((title) => idOf(orders, title));
    const { steps, lines } = workflowOf(flow.flowFrom(orders.id));
    const said = { [state ?? '']: 'seen', [note ?? '']: '@field:user_id', [day ?? '']: '@empty' };
    const drawing = flow.drawn({
      steps: steps.map(({ id, kind }) =>
        kind === 'save'
          ? { id, kind: 'update', data: { table: orders.id, ...sets.withSets(said) } }
          : { id, kind },
      ),
      lines,
    });
    const open = rowOf('a', {
      [idOf(orders, 'user_id')]: '1',
      [idOf(orders, 'total')]: '5',
      [day ?? '']: '2026-01-01',
      [state ?? '']: 'new',
    });
    expect(pressWith(drawing, {}, { open, isBlank: true })).toEqual({
      fresh: [],
      put: [
        {
          table: orders.id,
          row: {
            id: 'a',
            by: 'Ann',
            values: {
              ...open.values,
              [idOf(orders, 'paid')]: '',
              [idOf(orders, 'sent')]: '',
              [state ?? '']: 'seen',
              // The name of the row that it refers to, and not its number
              [note ?? '']: 'ann@a.example',
              [day ?? '']: '',
            },
          },
        },
      ],
    });
    // Without a row there is nothing to change
    const refused = pressWith(drawing, good);
    expect('text' in refused && refused.text).toContain('Open one of them');
  });
});
