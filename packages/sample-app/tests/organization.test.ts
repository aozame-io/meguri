/** The names that an organization gives to flows and boards. */
import { beforeAll, expect, test } from 'bun:test';

import { formOf } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import type { Organization } from '../src/store';

setupDom();
/** They look for the language of the page, so they come after it. */
const load = () =>
  Promise.all([
    import('../src/organization'),
    import('../src/tables'),
    import('../src/form'),
    import('../src/design'),
  ]);
type Loaded = Awaited<ReturnType<typeof load>>;
let names: Loaded[0];
let tables: Loaded[1];
let form: Loaded[2];
let design: Loaded[3];
beforeAll(async () => {
  [names, tables, form, design] = await load();
});
const COMPANY: Organization = {
  units: [
    { id: 'all', name: 'Company' },
    { id: 'sales', name: 'Sales', parent: 'all' },
  ],
  members: [
    { id: 'a', name: 'Aya', unit: 'all', title: 'Lead' },
    { id: 'b', name: 'Ken', unit: 'gone', title: 'Lead' },
    { id: 'c', name: '' },
  ],
};

test('people, units and titles are told by their names, each once', () => {
  expect(names.namesIn(COMPANY, 'member')).toEqual([
    { value: 'Aya', title: 'Aya (Company Lead)' },
    { value: 'Ken', title: 'Ken (Lead)' },
  ]);
  const all = names.allNames(COMPANY).map(({ value }) => value);
  expect(all).toEqual(['Aya', 'Ken', 'Company', 'Sales', 'Lead']);
  expect(names.allNames(names.NOBODY)).toEqual([]);
});

test('a field of a board gives them to choose from, and a table keeps the name as a text', () => {
  const field = {
    id: 'who',
    title: 'Who',
    asks: 'name',
    group: 'unit',
    isWhole: false,
    isRequired: false,
    isUnique: false,
    isKey: false,
    isNumbered: false,
    refers: undefined,
    first: '',
  } as const;
  const [part] = formOf(form.boardFor([field])).fields;
  const again = part && form.fieldOf(part);
  expect(again).toMatchObject({ asks: 'name', group: 'unit' });
  const library = tables.library([], {}, COMPANY);
  expect(again && library.choicesOf(again).map(({ value }) => value)).toEqual(['Company', 'Sales']);
  expect(tables.library([], {}).choicesOf(field)).toEqual([]);
  expect(design.kindOf(field)).toBe('text');
});
