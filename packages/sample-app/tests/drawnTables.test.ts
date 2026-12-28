/** The ER diagram in the words of the app, and what a move in it keeps. */
import { beforeAll, expect, test } from 'bun:test';

import type { Diagram } from 'meguri/preact';

import { setupDom } from '../../../tests/dom';
import { memoryStore } from './memoryStore';

setupDom();
const opened = async () => {
  const [{ load }, drawn, { isSameDatabase }] = await Promise.all([
    import('../src/loading'),
    import('../src/drawnTables'),
    import('../src/draft'),
  ]);
  const { database } = await load(memoryStore().store);
  return { ...drawn, isSameDatabase, database };
};
let app: Awaited<ReturnType<typeof opened>>;
beforeAll(async () => {
  app = await opened();
});
const textsOf = ({ pages }: Diagram): string[] =>
  pages.flatMap(({ things }) =>
    things.map(({ text }) => text.map((run) => run.text).join('')).filter((text) => text !== ''),
  );

test('it has no words of a database', () => {
  const { shownOf, database } = app;
  const texts = textsOf(shownOf(database));
  expect(texts).toContain('Expenses');
  expect(texts).toContain('Amount: Number *required');
  expect(texts.join(' ')).not.toMatch(/PK|FK|NN|varchar|int\b/v);
});

test('what is moved there is moved in the drawing that is kept, and nothing else changes', () => {
  const { shownOf, placedAs, isSameDatabase, database } = app;
  const shown = shownOf(database);
  const [page] = shown.pages;
  const table = page?.things.find(({ kind }) => kind === 'shape');
  if (page === undefined || table?.kind !== 'shape') throw new Error('no table');
  const moved = { ...table, box: { ...table.box, x: table.box.x + 80 } };
  const other: Diagram = {
    ...shown,
    pages: [{ ...page, things: page.things.map((one) => (one === table ? moved : one)) }],
  };
  const next = placedAs(database, other);
  expect(isSameDatabase(database, next)).toBe(true);
  expect(textsOf(next)).toEqual(textsOf(database));
  const now = next.pages[0]?.things.find(({ id }) => id === table.id);
  expect(now?.kind === 'shape' && now.box.x).toBe(table.box.x + 80);
  // The canvas goes on with its own one, and with what can be undone there
  expect(shownOf(next)).toBe(other);
});
