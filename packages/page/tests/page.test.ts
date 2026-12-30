/** The page with a drawing in it: one file, whatever the drawing says. */
import { expect, test } from 'bun:test';

import { buildPage } from '../build';
import { pageWith } from '../fill';

test('holds the drawing, and no text of it ends the script that it is in', async () => {
  const told = { text: '</script><b>$& <!--', name: 'a<b>.megu' };
  const page = pageWith(await buildPage(), told);
  expect(page).toContain('<title>a&lt;b&gt;.megu</title>');
  expect(page.match(/<\/script/giu)).toHaveLength(2);
  const [, inside = ''] = /id="drawing">(.*?)<\/script>/su.exec(page) ?? [];
  expect(JSON.parse(inside)).toEqual(told);
}, 30_000);

test('says so when the page is not ours', () => {
  expect(() => pageWith('<p>', { text: '', name: '' })).toThrow();
});
