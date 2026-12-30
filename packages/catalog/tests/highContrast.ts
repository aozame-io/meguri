/** What axe does not see in high contrast: the focus. For a11yContrast*.test.ts. */
import { expect, test } from 'bun:test';

import { catalogPage, type Part } from './catalogPage';
import { tabThrough } from './tabKey';

export function contrastTest(part: Part): void {
  const page = catalogPage(part);
  const contrast = (value: '' | 'active'): Promise<unknown> =>
    page.view().cdp('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value }] });
  test('in high contrast: axe, and a focus line of 2px on all that Tab reaches', async () => {
    await contrast('active');
    const wrong = await page.onEach('Light', () => tabThrough(page.view()));
    await contrast('');
    expect(wrong).toEqual([]);
  }, 240_000);
}
