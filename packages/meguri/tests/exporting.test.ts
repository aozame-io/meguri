/** The window that makes a picture or a page of the drawing. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { patched } from '../../core/src/editor/edits';
import { readDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { shop } from '../../core/tests/siteSamples';
import { clear, click, open, press, textsOf, thing } from './editorStage';
import { catchFiles, check, exportAs, menu, pick, saved } from './fileSteps';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

test('a window makes a picture as it is asked for, and shows it first', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  await press(thing('a'), 10, 10);
  await menu('File', 'Export (PNG, SVG, HTML)…');
  const preview = (): string =>
    decodeURIComponent(one('img[alt="Preview"]').getAttribute('src') ?? '');
  expect(preview()).toContain('>Two<');
  await pick('What is chosen');
  expect(preview()).not.toContain('>Two<');
  await pick('The whole page');
  expect(preview()).toContain('>Two<');
  await pick('SVG');
  await pick('Transparent');
  await pick('A dark page');
  await click('Download');
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toBe(preview().replace('data:image/svg+xml,', ''));
  expect(saved.get('plan.svg')).toContain('fill="none"');
});

test('each kind of file has the fields that it can go by', async () => {
  catchFiles();
  const [page] = pair.pages;
  if (page === undefined) throw new Error('no page');
  const flowing = patched(page, ['l'], (one_) =>
    one_.kind === 'line' ? { ...one_, flow: { as: 'dash', reverse: false } } : one_,
  );
  await open({ diagram: { ...pair, pages: [flowing] }, name: 'plan' });
  await menu('File', 'Export (PNG, SVG, HTML)…');
  const shows = (text: string): boolean =>
    all('dialog label').some((label) => label.textContent.includes(text));
  const fields = async (kind: string): Promise<boolean[]> => {
    await pick(kind);
    return ['Size', 'Quality', 'Behind it', 'Can be opened'].map(shows);
  };
  expect(one('dialog:has(img) select').textContent).toBe('PNGJPEGWebPSVGGIFHTMLReact');
  expect(await fields('PNG')).toEqual([true, false, true, true]);
  expect(await fields('JPEG')).toEqual([true, true, false, false]);
  expect(await fields('WebP')).toEqual([true, true, true, false]);
  expect(await fields('GIF')).toEqual([true, false, false, false]);
  expect(await fields('SVG')).toEqual([false, false, true, true]);
  await check('grid');
  await click('Download');
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toContain('<pattern');
});

test('downloads all pages as HTML, which opens again when it is asked for', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  // What is chosen for a picture says nothing about a file with all pages
  await press(thing('a'), 10, 10);
  await exportAs('PNG', async () => {
    await pick('What is chosen');
    await pick('HTML');
    expect(one('dialog:has(img)').querySelectorAll('select')).toHaveLength(1);
    expect(one('dialog:has(img)').textContent).toContain('for those who only look');
  });
  await waitFor(() => saved.has('plan.html'));
  const html = saved.get('plan.html') ?? '';
  expect(html).toContain('<title>plan</title>');
  // Whoever is only shown it gets no file with all that was said about it
  await expect(readDiagram(html)).rejects.toThrow('without a drawing');
  saved.clear();
  await exportAs('HTML', () => check('Can be opened'));
  await waitFor(() => saved.has('plan.html'));
  expect(textsOf(await readDiagram(saved.get('plan.html') ?? ''))).toEqual(['One', 'Two', 'goes']);
});

test('an SVG goes by the screen of the reader, and React gets a component', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'order plan' });
  await exportAs('SVG', async () => {
    await pick('The screen of the reader');
    // Both that it can become
    expect(all('dialog figure[data-paper="both"] img')).toHaveLength(2);
  });
  await waitFor(() => saved.has('order plan.svg'));
  expect(saved.get('order plan.svg')).toContain('prefers-color-scheme:dark');
  await exportAs('React');
  await waitFor(() => saved.has('OrderPlan.tsx'));
  expect(saved.get('OrderPlan.tsx')).toContain('export function OrderPlan(');
});

test('screens are downloaded as a page of the web, which can be tried before', async () => {
  catchFiles();
  await open({ diagram: shop, name: 'shop' });
  await exportAs('HTML/CSS/JS', async () => {
    const page = `dialog iframe[srcdoc*="onPress('green-tea'"]`;
    await waitFor(() => all(page).length === 1);
  });
  await waitFor(() => saved.has('shop.zip'));
  expect(saved.get('shop.zip')).toMatch(/index\.html.*style\.css.*script\.js/su);
});
