/** Tables that are put together out of others, without a page. */
import { beforeAll, describe, expect, test } from 'bun:test';

import { diagramFromText } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import type { Row, Values, View } from '../src/store';
import type { Table } from '../src/tables';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([import('../src/tables'), import('../src/views'), import('../src/summary')]);
type Loaded = Awaited<ReturnType<typeof load>>;
let tables: Loaded[0];
let views: Loaded[1];
let summary: Loaded[2];
const UNITS = 'CREATE TABLE units (id bigint PRIMARY KEY, unit text);';
const MEMBERS =
  'CREATE TABLE members (id bigint PRIMARY KEY, name text, unit_id bigint REFERENCES units (id));';
const COSTS = `CREATE TABLE costs (id bigint PRIMARY KEY, total decimal(8, 2),
  member_id bigint REFERENCES members (id), approver_id bigint REFERENCES members (id));`;
let all: readonly Table[];
beforeAll(async () => {
  [tables, views, summary] = await load();
  all = tables.tablesOf(diagramFromText([UNITS, MEMBERS, COSTS].join('\n')));
});
const tableOf = (title: string): Table => {
  const table = all.find((one) => one.title === title);
  if (table === undefined) throw new Error(`no ${title}`);
  return table;
};
const idOf = (table: string, title: string): string =>
  tableOf(table).fields.find((field) => field.title === title)?.id ?? '';
/** The number of a row is its id. */
const rowIn = (table: string, id: string, said: Values): Row => ({
  id,
  values: Object.fromEntries(
    Object.entries(said).map(([title, value]) => [idOf(table, title), value]),
  ),
});
const ways = () => {
  const [member, approver] = [idOf('costs', 'member_id'), idOf('costs', 'approver_id')];
  return {
    total: idOf('costs', 'total'),
    member: `${member}/${idOf('members', 'name')}`,
    unit: `${member}/${idOf('members', 'unit_id')}/${idOf('units', 'unit')}`,
    approver: `${approver}/${idOf('members', 'name')}`,
  };
};
const viewed = (): View => ({
  name: 'All',
  table: tableOf('costs').id,
  fields: Object.values(ways()),
});
const rows = () => ({
  [tableOf('units').id]: [rowIn('units', '1', { unit: 'Sales' })],
  [tableOf('members').id]: [
    rowIn('members', '1', { name: 'Ann', unit_id: '1' }),
    rowIn('members', '2', { name: 'Bo', unit_id: '' }),
  ],
  [tableOf('costs').id]: [
    rowIn('costs', '1', { total: '5', member_id: '1', approver_id: '2' }),
    rowIn('costs', '2', { total: '7', member_id: '2', approver_id: '9' }),
    rowIn('costs', '3', { total: '1', member_id: '', approver_id: '' }),
  ],
});

describe('a view', () => {
  test('keeps each row of its table once, and leaves empty what is not referred to', () => {
    const [seen] = views.viewsAs({ v: viewed() }, all, rows());
    const { total, member, unit, approver } = ways();
    expect(
      seen?.rows.map(({ id, values }) =>
        [id, values[total], values[member], values[unit], values[approver]].join('|'),
      ),
    ).toEqual(['1|5|Ann|Sales|Bo', '2|7|Bo||', '3|1|||']);
  });
  test('says by which column each field comes, also when a table is there twice', () => {
    const [seen] = views.viewsAs({ v: viewed() }, all, rows());
    expect(seen?.table.fields.map(({ title }) => title)).toEqual([
      'total',
      'member_id: name',
      'member_id: unit_id: unit',
      'approver_id: name',
    ]);
  });
  test('is counted like a table', () => {
    const library = tables.library(
      all,
      rows(),
      undefined,
      undefined,
      views.viewsAs({ v: viewed() }, all, rows()),
    );
    const { total, unit } = ways();
    const asked = summary.askedBy({ table: 'v', way: 'sum', of: total, by: unit }, library.sources);
    expect(summary.totalOf(asked, library)).toBe(13);
    expect(
      summary
        .chartOf(asked, 'column', library)
        ?.rows.map(({ values }) => values[0])
        .toSorted(),
    ).toEqual([5, 8]);
  });
  test('tells what it loses', () => {
    const { id } = tableOf('members');
    const name = idOf('members', 'name');
    const after = all.map((table) =>
      table.id === id
        ? { ...table, fields: table.fields.filter((field) => field.id !== name) }
        : table,
    );
    const view = { v: viewed() };
    expect(views.lostIn(view, all, all)).toEqual([]);
    expect(views.lostIn(view, all, after)).toEqual([
      'The view “All” loses: member_id: name, approver_id: name.',
    ]);
    const costs = tableOf('costs').id;
    expect(
      views.lostIn(
        view,
        all,
        all.filter((table) => table.id !== costs),
      ),
    ).toEqual(['The view “All” has no table any more.']);
    expect(views.viewsOf(view, all, tableOf('units').id)).toEqual(['All']);
  });
  test('begins with what the table refers to, but not with the names that are seen already', () => {
    const { id } = tableOf('costs');
    const fields = views.firstFields(all, id);
    const [seen] = views.viewsAs({ v: { name: 'New', table: id, fields } }, all, rows());
    expect(seen?.table.fields.map(({ title }) => title)).toEqual([
      'id',
      'total',
      'member_id',
      'approver_id',
      'member_id: unit_id',
      'approver_id: unit_id',
    ]);
  });
  test('comes to an end where a table refers to itself', () => {
    const own = tables.tablesOf(
      diagramFromText(
        'CREATE TABLE units (id bigint PRIMARY KEY, title text, above bigint REFERENCES units (id));',
      ),
    );
    expect(views.groupsAt(own, own[0]?.id ?? '')).toHaveLength(4);
  });
});
