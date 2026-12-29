/** What a dashboard counts, without a page. */
import { beforeAll, describe, expect, test } from 'bun:test';

import { diagramFromText, workflowOf } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import type { Row, Values } from '../src/store';
import type { Table } from '../src/tables';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/tables'),
    import('../src/form'),
    import('../src/summary'),
    import('../src/boardRules'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let tables: Loaded[0];
let form: Loaded[1];
let summary: Loaded[2];
let boardRules: Loaded[3];
const SHOP = 'CREATE TABLE orders (total decimal(8, 2), state varchar(9), day date);';
let shop: Table[];
let orders: Table;
beforeAll(async () => {
  [tables, form, summary, boardRules] = await load();
  shop = tables.tablesOf(diagramFromText(SHOP));
  const [first] = shop;
  if (first === undefined) throw new Error('no table');
  orders = first;
});
const rowOf = (id: string, values: Values): Row => ({ id, values });
const idOf = (table: Table, title: string): string =>
  table.fields.find((field) => field.title === title)?.id ?? '';

describe('what is shown of the database', () => {
  const known = (rows: readonly (readonly [day: string, total: string, state: string])[]) => {
    const [day, total, state] = ['day', 'total', 'state'].map((title) => idOf(orders, title));
    const all = rows.map((row, i) =>
      rowOf(String(i), { [day ?? '']: row[0], [total ?? '']: row[1], [state ?? '']: row[2] }),
    );
    return tables.library(shop, { [orders.id]: all });
  };
  const ask = (by: string, way = 'sum') =>
    summary.askedBy(
      { table: orders.id, way, of: idOf(orders, 'total'), by: idOf(orders, by) },
      shop,
    );
  const labels = (chart: ReturnType<Loaded[2]['chartOf']>) =>
    chart?.rows.map(({ label, values }) => [label, values[0]]);
  const rows = [
    ['2025-11-03', '0.1', 'open'],
    ['2026-02-01', '5', 'sent'],
    ['2025-11-30', '0.2', 'open'],
    ['', '', 'open'],
  ] as const;
  test('is a number', () => {
    const library = known(rows);
    expect(summary.totalOf(ask('day'), library)).toBe(5.3);
    expect(summary.totalOf(ask('day', 'count'), library)).toBe(4);
    expect(summary.totalOf(ask('day', 'average'), library)).toBe(1.77);
    // No number is not 0
    expect(summary.totalOf(ask('day', 'average'), known([]))).toBeUndefined();
  });
  test('is a chart by month, also of those with nothing, or by a value, the largest first', () => {
    const library = known(rows);
    expect(labels(summary.chartOf(ask('day'), 'line', library))).toEqual([
      ['2025-11', 0.3],
      ['2025-12', 0],
      ['2026-01', 0],
      ['2026-02', 5],
      ['—', 0],
    ]);
    expect(labels(summary.chartOf(ask('state', 'count'), 'pie', library))).toEqual([
      ['open', 3],
      ['sent', 1],
    ]);
    const many = Array.from({ length: 10 }, (_, i) => ['', '1', `state ${i}`] as const);
    const chart = labels(summary.chartOf(ask('state'), undefined, known(many)));
    expect(chart).toHaveLength(8);
    expect(chart?.at(-1)).toEqual(['Others', 3]);
    expect(summary.chartOf(ask('nothing'), 'bar', library)).toBeUndefined();
    expect(summary.chartOf(ask('day'), 'bar', known([]))).toBeUndefined();
  });
  test('is only of the rows with a value, by the month for a day', () => {
    const library = known(rows);
    const only = (where: string, is: string) =>
      summary.askedBy(
        { table: orders.id, way: 'sum', of: idOf(orders, 'total'), where: idOf(orders, where), is },
        shop,
      );
    expect(summary.totalOf(only('state', 'open'), library)).toBe(0.3);
    expect(summary.totalOf(only('day', '2026-02'), library)).toBe(5);
    const day = orders.fields.find(({ title }) => title === 'day');
    expect(day && summary.groupsIn(orders, day, library).map(([key]) => key)).toEqual([
      '',
      '2025-11',
      '2026-02',
    ]);
  });
  test('is sorted, with what is empty at the end, and hides columns', () => {
    const library = known(rows);
    const sorted = (data: Record<string, string>) =>
      summary
        .sortedBy(summary.askedBy({ table: orders.id, ...data }, shop), library)
        .map(({ id }) => id);
    const sort = idOf(orders, 'total');
    expect(sorted({})).toEqual(['3', '2', '1', '0']);
    expect(sorted({ sort })).toEqual(['0', '2', '1', '3']);
    expect(sorted({ sort, down: 'true' })).toEqual(['1', '2', '0', '3']);
    const { shows } = summary.askedBy({ table: orders.id, hides: sort }, shop);
    expect(shows.map(({ title }) => title)).toEqual(['state', 'day']);
  });
  test('makes a board that is complete', () => {
    const state = idOf(orders, 'state');
    const twice = ['1', '2'].map((id) => rowOf(id, { [state]: 'open' }));
    const board = workflowOf(form.dashboardFor(orders, twice));
    expect(board.steps.map(({ kind }) => kind)).toEqual(['stat', 'stat', 'chart', 'chart', 'rows']);
    expect(boardRules.rulesOfBoard(shop, {}).check?.(board)).toEqual([]);
    // Nothing to put together by
    expect(workflowOf(form.dashboardFor(orders, twice.slice(0, 1))).steps).toHaveLength(4);
    const empty = board.steps.map(({ id, kind, text, box }) => ({ id, kind, text, box, data: {} }));
    expect(boardRules.rulesOfBoard(shop, {}).check?.({ steps: empty, lines: [] })).toHaveLength(5);
  });
});
