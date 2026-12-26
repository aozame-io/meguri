/** Everything in the drawings of the catalog can be told to the graphics card: a new kind of mark in core needs its part there. */
import { expect, test } from 'bun:test';

import { guessed } from '../../core/src/draw/text';
import { createEditor } from '../../core/src/editor/editor';
import { mathjax } from '../../core/src/math/mathjax';
import { writeThing } from '../../core/src/painter/flat';
import { samples } from '../stories/samples';

const pages = Object.entries(samples).flatMap(([name, sample]) =>
  'pages' in sample
    ? sample.pages.map((page) => ({ name: `${name}: ${page.name}`, sample, page }))
    : [],
);

test('there are drawings to look at', () => {
  expect(pages.length).toBeGreaterThan(35);
});
test.each(pages)('$name', async ({ sample, page }) => {
  const editor = createEditor(
    { ...sample, pages: [page] },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  editor.setFormulas(await mathjax());
  const { marks } = editor.scene();
  const to = { numbers: [], texts: [] };
  marks.forEach((of, i) => {
    writeThing(to, i, of, { isDark: false, stamp: () => 1 });
  });
  expect(to.numbers.length).toBeGreaterThanOrEqual(2 * marks.length);
});
