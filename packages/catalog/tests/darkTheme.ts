/** What axe does not see in the dark theme: the focus. For a11yDark.test.ts and a11yDarkRest.test.ts. */
import { expect, test } from 'bun:test';

import { catalogPage, type Part } from './catalogPage';
import { tabThrough } from './tabKey';

export function darkTest(part: Part): void {
  const page = catalogPage(part);
  test('in the dark theme: a focus line of 2px on all that Tab reaches', async () => {
    expect(await page.onEach('Dark', () => tabThrough(page.view()))).toEqual([]);
  }, 240_000);
}
