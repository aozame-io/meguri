/** What axe does not see in high contrast: the focus. For a11yContrast.test.ts and a11yContrastRest.test.ts. */
import { expect, test } from 'bun:test';

import { catalogPage } from './catalogPage';
import { tabThrough } from './tabKey';

export function contrastTest(half: 0 | 1): void {
  const page = catalogPage(half);
  const contrast = (value: '' | 'active'): Promise<unknown> =>
    page.view().cdp('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value }] });
  test('in high contrast: axe, and a focus line of 2px on all that Tab reaches', async () => {
    await contrast('active');
    const wrong = await page.onEach('Light', () => tabThrough(page.view()));
    await contrast('');
    expect(wrong).toEqual([]);
  }, 240_000);
}
