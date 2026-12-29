/** The rows of a table on cards, and lists of boards that somebody has chosen. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, named, one } from '../../../tests/stage';
import type { Design } from '../src/store';
import { press, start } from './appPage';
import { memoryStore } from './memoryStore';

setupDom();
afterEach(clear);

type Part = { id: string; kind: string; text: string; data: Record<string, string> };
/** A board with only those parts, beside what a store begins with. */
async function startWith(make: (table: string, columns: readonly string[]) => readonly Part[]) {
  const kept = memoryStore();
  await start(kept);
  const [{ readDiagram, writeDiagram }, { boardOf }, { tablesOf }] = await Promise.all([
    import('meguri/preact'),
    import('../src/form'),
    import('../src/tables'),
  ]);
  const design = await kept.store.readDesign();
  if (design === undefined) throw new Error('nothing was kept');
  const table = tablesOf(await readDiagram(design.database)).find(
    ({ title }) => title === 'Categories',
  );
  if (table === undefined) throw new Error('there is no such table');
  const parts = make(
    table.id,
    table.fields.map(({ id }) => id),
  );
  const mine = { name: 'Mine', form: writeDiagram(boardOf(parts)) };
  await kept.store.writeDesign({ ...design, boards: { ...design.boards, mine } });
  clear();
  return start(kept);
}
const names = (): string[] => all('.cards strong, .cards a').map(({ textContent }) => textContent);
const cards = (): number => all('.cards > li').length;

test('each row is on a card, which opens, and can be added, changed and deleted there', async () => {
  await startWith((table, [number = '']) => [
    {
      id: 'all',
      kind: 'cards',
      text: 'All of them',
      data: { table, edits: '*', hides: number, opens: 'check' },
    },
  ]);
  await press('Open: Mine');
  expect(named('All of them').tagName).toBe('UL');
  expect(all('.cards a').map(({ textContent }) => textContent)).toEqual([
    'Equipment',
    'Books',
    'Travel',
  ]);
  await press('Add a row');
  (one('dialog input') as HTMLInputElement).value = 'Food';
  await press('Save');
  await waitFor(() => cards() === 4);
  expect(all('.cards a')[0]?.textContent).toBe('Food');
  one('.cards > li [role="menuitem"]').click();
  await flush();
  (one('dialog input') as HTMLInputElement).value = 'Meals';
  await press('Save');
  await waitFor(() => names().includes('Meals'));
  await press('Open: Meals');
  expect(location.hash).toContain('/row/');
});

test('a table becomes cards and back in the settings, and keeps what is set', async () => {
  const { again } = await startWith((table) => [
    { id: 'all', kind: 'rows', text: 'All of them', data: { table, down: 'true' } },
  ]);
  await press('Open: Mine', 'Edit', 'Settings: All of them');
  expect(cards()).toBe(0);
  const look = all('.settings select').find((el) =>
    [...el.children].some(({ textContent }) => textContent === 'Cards'),
  ) as HTMLSelectElement;
  look.value = 'cards';
  look.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(cards()).toBe(3);
  await Bun.sleep(400);
  const [{ formOf }, { boards }] = await Promise.all([import('meguri/preact'), again()]);
  const form = boards['mine']?.form;
  if (form === undefined) throw new Error('the board is gone');
  expect(formOf(form).fields.map(({ kind, data }) => [kind, data['down']])).toEqual([
    ['cards', 'true'],
  ]);
});

/** The first box or choice of the settings with that name. */
const choiceOf = (name: string): HTMLInputElement => {
  const found = all('.settings label').find(({ textContent }) => textContent === name);
  const box = found?.querySelector('input');
  if (!box) throw new Error(`no choice ${name}`);
  return box;
};
const choose = async (option: string): Promise<void> => {
  const field = all('.settings select').find((el) =>
    [...el.children].some(({ textContent }) => textContent === option),
  ) as HTMLSelectElement;
  const to = [...field.options].find(({ text }) => text === option);
  field.value = to?.value ?? '';
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};

test('a list has only the rows that somebody chooses, of any table', async () => {
  await startWith((table, [number = '']) => [
    { id: 'all', kind: 'cards', text: 'All of them', data: { table, hides: number } },
  ]);
  await press('Open: Mine', 'Edit', 'Settings: All of them');
  await choose('Only those chosen here');
  expect(cards()).toBe(3);
  choiceOf('Books').click();
  await flush();
  expect(names()).toEqual(['Equipment', 'Travel']);
  choiceOf('Books').click();
  await flush();
  choiceOf('Travel').click();
  await flush();
  expect(names()).toEqual(['Equipment', 'Books']);
  await choose('All, also those to come');
  expect(cards()).toBe(3);
});

test('boards, flows and tables are in a list or on cards, whichever was chosen last', async () => {
  await start();
  const look = async (name: string): Promise<void> => {
    named('Shown as').querySelectorAll<HTMLInputElement>('input')[name === 'List' ? 0 : 1]?.click();
    await flush();
  };
  const listed = () => all('tbody th a').map(({ textContent }) => textContent);
  await press('Boards');
  const boards = listed();
  expect([boards.length > 3, cards()]).toEqual([true, 0]);
  await look('Cards');
  const linked = all('.cards a[aria-label]').map(({ textContent }) => textContent);
  expect([linked, listed()]).toEqual([boards, []]);
  // Each has its menu there too
  expect(all('.cards [role="menu"]')).toHaveLength(boards.length);
  await press('Flows');
  expect([cards() > 0, listed()]).toEqual([true, []]);
  await press('DB');
  expect(listed()).toEqual([]);
  expect(one('.cards > li').textContent).toContain('Rows');
  await look('List');
  expect([listed().length > 3, cards()]).toEqual([true, 0]);
  await press('Open: Expenses', 'Back', 'Boards');
  expect(listed()).toEqual(boards);
});

/** Opens what was kept with that version. */
const opened = async (
  version: number,
  change: (boards: Design['boards'], write: (parts: readonly Part[]) => string) => Design['boards'],
) => {
  const kept = memoryStore();
  await start(kept);
  const [{ writeDiagram }, { boardOf, partsOf }, { load }] = await Promise.all([
    import('meguri/preact'),
    import('../src/form'),
    import('../src/loading'),
  ]);
  const design = await kept.store.readDesign();
  if (design === undefined) throw new Error('nothing was kept');
  const boards = change(design.boards, (parts) => writeDiagram(boardOf(parts)));
  await kept.store.writeDesign({ ...design, version, boards });
  const { boards: after } = await load(kept.store);
  const { you } = after;
  if (you === undefined) throw new Error('the page is gone');
  return { after, parts: partsOf(you.form).map(({ kind, text, data }) => [kind, text, data]) };
};

test('what was kept with version 9 has the forms on that page, and somebody’s own list stays', async () => {
  const list = (text: string) => ({ id: text, kind: 'rows', text, data: { table: '@boards' } });
  const { parts } = await opened(9, ({ you, claims, summary }, write) => ({
    ...(claims && { claims }),
    ...(summary && { summary }),
    ...(you && { you: { ...you, form: write([list('Boards'), list('My own')]) } }),
  }));
  expect(parts).toEqual([
    ['cards', 'Forms', { table: '@boards', only: 'claims' }],
    ['rows', 'My own', { table: '@boards' }],
  ]);
});

test('lists that went by the kind of the boards show the same ones after version 12', async () => {
  const data = { table: '@boards' };
  const by = { ...data, where: '@kind', is: 'Form', hides: '@kind' };
  const { after, parts } = await opened(12, ({ you, claims, summary }, write) => ({
    ...(claims && { claims: { ...claims, kind: 'Form' } }),
    ...(summary && { summary, mine: { ...summary, name: 'Mine', kind: 'Form' } }),
    ...(you && {
      you: {
        ...you,
        form: write([
          { id: 'a', kind: 'cards', text: 'Forms', data: by },
          { id: 'b', kind: 'rows', text: 'Mine', data: { ...by, also: '@name', alsoIs: 'Mine' } },
          { id: 'c', kind: 'rows', text: 'Others', data: { ...by, is: '', sort: '@kind' } },
          { id: 'd', kind: 'rows', text: 'All', data: { ...data, sort: '@name', down: 'true' } },
        ]),
      },
    }),
  }));
  expect(parts).toEqual([
    ['cards', 'Forms', { ...data, only: 'claims mine' }],
    ['rows', 'Mine', { ...data, only: 'claims mine', where: '@name', is: 'Mine' }],
    ['rows', 'Others', { ...data, only: 'summary you' }],
    ['rows', 'All', { ...data, sort: '@name', down: 'true' }],
  ]);
  expect(Object.values(after).some((board) => 'kind' in board)).toBe(false);
});
