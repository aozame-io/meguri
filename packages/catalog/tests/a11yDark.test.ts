/** What axe does not see, on every story in the dark theme: the focus. */
import { expect, test } from 'bun:test';

import { catalogPage } from './catalogPage';
import { tabThrough } from './tabKey';

const page = catalogPage();

test('in the dark theme: a focus line of 2px on all that Tab reaches', async () => {
  expect(await page.onEach('Dark', () => tabThrough(page.view()))).toEqual([]);
}, 240_000);
