/** The history of the tables, as somebody who uses the app sees it. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, clear } from '../../../tests/stage';
import { heading, press, start } from './appPage';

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
  await press('New');
  await goTo('#/database//migrations');
  expect(names()).toHaveLength(2);
  expect(names()[0]).toStartWith('0002 The table “');
  const link = all('tbody th a')[0];
  link?.click();
  await goTo(link?.getAttribute('href') ?? '');
  expect(heading()).toStartWith('0002');
  expect(all('.changes li')).toHaveLength(1);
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
