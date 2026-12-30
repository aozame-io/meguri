/** The page with a drawing in it: one file, whatever the drawing says. */
import { expect, test } from 'bun:test';

import { readDiagram } from '../../core/src/index';
import { buildPage } from '../build';
import { pageWith } from '../fill';

const drawing = (text: string) =>
  readDiagram(
    JSON.stringify({
      type: 'meguri',
      version: 1,
      pages: [{ id: 'one', name: 'One', things: [{ id: 'a', text, box: [0, 0, 100, 50] }] }],
    }),
  );

test('holds the drawing, and no text of it ends the script that it is in', async () => {
  const diagram = await drawing('</script><b>$& <!--');
  const page = await pageWith(await buildPage(), { diagram, name: 'a<b>.megu' });
  expect(page).toContain('<title>a&lt;b&gt;.megu</title>');
  expect(page.match(/<\/script/giu)).toHaveLength(2);
  expect(page).toContain('data-thing="a"');
  const [, inside = ''] = /id="drawing">(.*?)<\/script>/su.exec(page) ?? [];
  expect(JSON.parse(inside)).toMatchObject({ name: 'a<b>.megu' });
  // It was 1,400,000: the page only looks at what is drawn already
  expect(page.length).toBeLessThan(160_000);
}, 30_000);

test('says so when the page is not ours', async () => {
  const diagram = await drawing('');
  await expect(pageWith('<p>', { diagram, name: '' })).rejects.toThrow();
});
