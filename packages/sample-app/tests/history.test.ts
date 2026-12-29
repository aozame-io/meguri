/** The history of the tables, as somebody who uses the app sees it. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, one } from '../../../tests/stage';
import { button, heading, press, start } from './appPage';

setupDom();
afterEach(clear);

const names = (): string[] => all('tbody th').map(({ textContent }) => textContent);
const goTo = async (hash: string): Promise<void> => {
  location.hash = hash;
  await Bun.sleep(0);
  await flush();
};

test('it begins with the tables that are there, and each change comes on top', async () => {
  const { again } = await start();
  await goTo('#/database//migrations');
  expect(names()).toEqual(['0001 How it began']);
  await goTo('#/database');
  await press('New', 'A table');
  await goTo('#/database//migrations');
  expect(names()).toHaveLength(2);
  expect(names()[0]).toStartWith('0002 The table “');
  const link = all('tbody th a')[0];
  link?.click();
  await goTo(link?.getAttribute('href') ?? '');
  expect(heading()).toStartWith('0002');
  await waitFor(() => all('details').length > 0);
  expect(all('.changes li')).toHaveLength(1);
  // For any DB first, and as SQL for one that has it
  expect(one('details').textContent).toContain('export default {');
  const form = one('details select') as HTMLSelectElement;
  form.value = 'sql';
  form.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(one('details').textContent).not.toContain('export default');
  expect(one('details').textContent).toContain('CREATE TABLE');
  expect(one('details').textContent).toContain('DROP TABLE');
  const { migrations, applied } = await again();
  expect(migrations.map(({ id }) => id)).toEqual([...applied]);
  expect(migrations[1]?.from).toBe(migrations[0]?.to ?? '');
});

test('what somebody keeps from before the history has its first one too', async () => {
  const { store, again } = await start();
  const design = await store.readDesign();
  if (design === undefined) throw new Error('nothing was kept');
  const { applied: _applied, ...older } = design;
  await store.writeDesign(older);
  const { applied } = await again();
  expect(applied).toEqual(['first']);
});

test('the newest is taken back and applied again, and what was filled in stays', async () => {
  const { store, again } = await start();
  const before = await store.readDesign();
  await goTo('#/database');
  await press('New', 'A table');
  await goTo('#/database//migrations');
  await press('Open: 0001 How it began');
  expect(one('.page, main').textContent).toContain('The history begins with it.');
  await goTo('#/database//migrations');
  all('tbody th a')[0]?.click();
  await waitFor(() => all('.does a').length > 0);
  await press('Take it back');
  expect(heading()).toBe('Take back 0002');
  expect(one('.changes').textContent).toContain('is deleted, with 0 rows');
  await waitFor(() => !button('Take it back').hasAttribute('disabled'));
  await press('Take it back');
  await waitFor(() => heading() === 'DB');
  const back = await again();
  expect(back.applied).toEqual(['first']);
  expect(back.migrations).toHaveLength(2);
  expect(back.snapshots.at(-1)?.why).toBe('back');
  expect(Object.values(back.rows).map(({ length }) => length)).toEqual([3, 2, 3, 3, 3, 11, 13]);
  const design = await store.readDesign();
  expect(design?.database).toBe(before?.database ?? '');
  expect(all('tbody tr')[0]?.textContent).toContain('Taken back');
  all('tbody th a')[0]?.click();
  await waitFor(() => all('.does a').length > 0);
  await press('Apply it again');
  await waitFor(() => !button('Apply').hasAttribute('disabled'));
  await press('Apply');
  await waitFor(() => heading() === 'DB');
  const { applied, migrations } = await again();
  expect(applied).toEqual(migrations.map(({ id }) => id));
});
