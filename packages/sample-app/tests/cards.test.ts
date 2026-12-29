/** The rows of a table on cards, and boards that are listed by their kind. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, named, one } from '../../../tests/stage';
import { button, press, start } from './appPage';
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

test('a board gets a kind, by which the page for each one lists it', async () => {
  const { again } = await start();
  await press('New', 'A board', 'Inquiry');
  const { boards } = await again();
  expect(Object.values(boards).filter(({ kind }) => kind === 'Form')).toHaveLength(2);
  await press('Boards');
  const index = all('tbody tr').findIndex(({ textContent }) =>
    textContent.includes('Expenses at a glance'),
  );
  const row = all('tbody tr')[index];
  [...(row?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    .find(({ textContent }) => textContent === 'Say its kind')
    ?.click();
  await flush();
  const field = one('dialog form input') as HTMLInputElement;
  field.value = 'Form';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
  button('Save').click();
  await flush();
  expect(all('tbody tr')[index]?.textContent).toContain('Form');
  await press('Open: For you');
  expect(all('.cards a').map(({ textContent }) => textContent)).toEqual([
    'Claim an expense',
    'Expenses at a glance',
    'Inquiry',
  ]);
});

test('what was kept with version 9 has the forms on that page, and somebody’s own list stays', async () => {
  const kept = memoryStore();
  await start(kept);
  const [{ readDiagram, writeDiagram }, { boardOf, partsOf }, { load }, { VERSION }] =
    await Promise.all([
      import('meguri/preact'),
      import('../src/form'),
      import('../src/loading'),
      import('../src/upgrade'),
    ]);
  const design = await kept.store.readDesign();
  const { you, claims, check: _check, ...others } = design?.boards ?? {};
  if (design === undefined || you === undefined || claims === undefined)
    throw new Error('nothing was kept');
  const list = (text: string) => ({ id: text, kind: 'rows', text, data: { table: '@boards' } });
  const form = writeDiagram(boardOf([list('Boards'), list('My own')]));
  const { kind: _kind, ...before } = claims;
  await kept.store.writeDesign({
    ...design,
    version: 9,
    boards: { ...others, claims: before, you: { ...you, form } },
  });
  const { boards } = await load(kept.store);
  expect(
    Object.entries(boards).flatMap(([id, { kind }]) => (kind === undefined ? [] : [[id, kind]])),
  ).toEqual([['claims', 'Form']]);
  const after = boards['you']?.form;
  if (after === undefined) throw new Error('the page is gone');
  expect(partsOf(after).map(({ kind, text }) => [kind, text])).toEqual([
    ['cards', 'Forms'],
    ['rows', 'My own'],
  ]);
  const { version } = (await kept.store.readDesign()) ?? {};
  expect(version).toBe(VERSION);
  expect(await readDiagram(writeDiagram(after))).toEqual(after);
});
