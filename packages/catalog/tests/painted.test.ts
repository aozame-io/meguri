/** Everything in the drawings of the catalog can be told to the graphics card: a new kind of mark in core needs its part there. */
import { expect, test } from 'bun:test';

import { guessed } from '../../core/src/draw/text';
import { createEditor } from '../../core/src/editor/editor';
import { mathjax } from '../../core/src/math/mathjax';
import type { Diagram } from '../../core/src/model';
import { writeThing } from '../../core/src/painter/flat';

const STORIES = new URL('../stories/', import.meta.url).pathname;
const isDiagram = (one: unknown): one is Diagram =>
  typeof one === 'object' && one !== null && 'pages' in one && Array.isArray(one.pages);
/** Of every file with samples, so that none has to be named here. */
const files = await Promise.all(
  [...new Bun.Glob('sample*.ts').scanSync(STORIES)]
    .filter((file) => file !== 'samples.ts')
    .toSorted()
    .map(async (file): Promise<[string, unknown][]> => {
      const made: unknown = await import(STORIES + file);
      return typeof made === 'object' && made !== null ? Object.entries(made) : [];
    }),
);
const pages = files
  .flat()
  .flatMap(([name, sample]) =>
    isDiagram(sample)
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
