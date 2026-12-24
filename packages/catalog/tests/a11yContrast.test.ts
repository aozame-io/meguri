/** What axe does not see, on every story in high contrast: the focus. */
import { expect, test } from 'bun:test';

import { catalogPage } from './catalogPage';
import { tabThrough } from './tabKey';

const page = catalogPage();

const contrast = (value: '' | 'active'): Promise<unknown> =>
  page.view().cdp('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value }] });

test('in high contrast: axe, and a focus line of 2px on all that Tab reaches', async () => {
  await contrast('active');
  const wrong = await page.onEach('Light', () => tabThrough(page.view()));
  await contrast('');
  expect(wrong).toEqual([]);
}, 120_000);
