/** Parts of catalogs in the editor: opened by the app or the reader, put on the page, and given other props. */
import { afterEach, expect, jest, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { openCatalog } from '../../core/src/catalog/catalog';
import { partShape } from '../../core/src/catalog/placed';
import { newDiagram, type Diagram } from '../../core/src/model';
import { ADDRESS, serveCatalog } from '../../core/tests/catalogSamples';
import { frames, LIST, PANEL, partsNow, quietFrames, rowOf, type } from './catalogStage';
import { clear, click, open, thingsOf } from './editorStage';

setupDom();
quietFrames();
let stop = (): void => undefined;
afterEach(() => {
  clear();
  stop();
});

const serve = (): void => {
  ({ stop } = serveCatalog());
};

test('a part of a catalog of the app is put on the page, and takes other props', async () => {
  serve();
  const editor = await open({
    defaultDiagram: newDiagram(),
    catalogs: [await openCatalog(ADDRESS, { name: 'Our parts' })],
  });
  expect(all(`${LIST} input[type="url"]`)).toEqual([]);
  one(`${LIST} button[aria-label="Button"]`).click();
  await waitFor(() => all(`${PANEL} label`).length > 3);
  expect(rowOf('label')).toHaveProperty('value', 'Add to cart');
  const [frame] = all('.meguri-screen iframe');
  await type(rowOf('label'), 'Buy');
  const tone = rowOf('tone');
  if (!(tone instanceof HTMLSelectElement)) throw new TypeError('no choice');
  tone.value = 'danger';
  tone.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  const props = { label: 'Buy', tone: 'danger' };
  expect(partsNow(editor)).toEqual([{ catalog: ADDRESS, story: 'parts-button--primary', props }]);
  await waitFor(() => frames()[0]?.includes('tone:danger') === true);
  // The same frame goes on: a new one would be empty for a moment
  expect(all('.meguri-screen iframe')[0]).toBe(frame);
  await type(rowOf('label'), 'カート');
  await waitFor(() => frames()[0]?.includes(`label:${encodeURIComponent('カート')}`) === true);
  expect(one(PANEL).textContent).not.toContain('does not show');
  await type(rowOf('label'), 'カート & more');
  expect(one(PANEL).textContent).toContain('does not show these texts: label. It takes letters');
  await type(rowOf('label'), 'Add to cart');
  expect(partsNow(editor)).toMatchObject([{ props: { tone: 'danger' } }]);
});

test('a part takes the size that it says, and an older catalog is known by saying none', async () => {
  serve();
  const editor = await open({
    defaultDiagram: newDiagram(),
    catalogs: [await openCatalog(ADDRESS)],
  });
  one(`${LIST} button[aria-label="Button"]`).click();
  await waitFor(() => all(`${PANEL} label`).length > 3);
  const [frame] = all('.meguri-screen iframe');
  if (!(frame instanceof HTMLIFrameElement)) throw new TypeError('no frame');
  const boxNow = () =>
    thingsOf(editor.now()).flatMap((thing) => (thing.kind === 'shape' ? [thing.box] : []))[0];
  const says = (source: unknown, origin: string): void => {
    const data = { type: 'soroe/story-size', id: 'x', width: 120, height: 48 };
    const event = new MessageEvent('message', { origin, data });
    Object.defineProperty(event, 'source', { value: source });
    dispatchEvent(event);
  };
  jest.useFakeTimers();
  frame.dispatchEvent(new Event('load'));
  jest.advanceTimersByTime(4000);
  jest.useRealTimers();
  await type(rowOf('label'), 'カート');
  expect(one(PANEL).textContent).toContain('made with an older Soroe');

  // Another frame on the page has nothing to say about it
  says({}, 'https://elsewhere.example');
  await flush();
  expect(boxNow()).toMatchObject({ width: 320, height: 160 });
  says(frame.contentWindow, new URL(ADDRESS).origin);
  await waitFor(() => boxNow()?.width === 120);
  expect(boxNow()).toMatchObject({ width: 120, height: 48 });
  await type(rowOf('label'), 'カートへ');
  expect(one(PANEL).textContent).not.toContain('older Soroe');
});

/** With a screen that only the app knows. */
const withApp = (diagram: Diagram): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({
    ...page,
    things: [
      ...page.things,
      partShape({ catalog: '', name: 'App', group: '', story: { id: 'app', name: 'App' } }),
    ],
  })),
});
test('screens without an address belong to the catalog around the editor, and the others to the app', async () => {
  serve();
  const home = { ...(await openCatalog(ADDRESS, { name: 'Here' })), address: '' };
  const asked: string[] = [];
  const editor = await open({
    defaultDiagram: withApp(newDiagram()),
    catalogs: [home],
    screens(name) {
      asked.push(name);
      return document.createElement('div');
    },
    screenList: [
      { name: 'parts-button--primary', title: 'Primary' },
      { name: 'app', title: 'App' },
    ],
  });
  one(`${LIST} button[aria-label="Button"]`).click();
  await waitFor(() => all(`${PANEL} label`).length > 3);
  // The story is chosen among all screens, in the field above
  expect(all(`${PANEL} label`).map((label) => label.textContent)).not.toContain('Story');
  await type(rowOf('label'), 'Buy');
  const shown = { catalog: '', story: 'parts-button--primary', props: { label: 'Buy' } };
  expect(partsNow(editor)).toEqual([{ ...shown, story: 'app', props: {} }, shown]);
  expect(thingsOf(editor.now()).flatMap(({ data }) => data?.map(({ name }) => name) ?? [])).toEqual(
    ['screen', 'screen', 'props'],
  );
  expect(asked).toEqual(['app']);
  expect(all('section[aria-label="Screen"]')).toHaveLength(1);
});

test('the reader opens and closes a catalog by its address', async () => {
  serve();
  const seen: (readonly string[])[] = [];
  await open({
    defaultCatalogUrls: [],
    onCatalogUrlsChange(urls: readonly string[]) {
      seen.push(urls);
    },
  });
  await type(one(`${LIST} input[type="url"]`), 'ftp://x');
  await click('Open this address');
  expect(one(LIST).textContent).toContain('This is no web address.');
  await type(one(`${LIST} input[type="url"]`), `${ADDRESS}index.html?path=/docs/x`);
  await click('Open this address');
  await waitFor(() => all(`${LIST} button[aria-label="Button"]`).length === 1);
  await type(one(`${LIST} input[type="search"]`), 'dang');
  expect(all(`${LIST} li button`).map((item) => item.getAttribute('aria-label'))).toEqual([
    'Button: Danger',
  ]);
  await click('Close the catalog “catalog”');
  expect(seen).toEqual([[ADDRESS], []]);
  expect(all(`${LIST} li`)).toEqual([]);
});

test('says why a catalog could not be read', async () => {
  serve();
  await open({ defaultCatalogUrls: ['https://elsewhere.example/'] });
  await waitFor(() => all(`${LIST} [role="alert"]`).length === 1);
  expect(one(`${LIST} [role="alert"]`).textContent).toContain('There was no answer.');
});

test('a catalog that only the file names is not loaded until the reader opens it', async () => {
  serve();
  const editor = await open({
    defaultDiagram: newDiagram(),
    catalogs: [await openCatalog(ADDRESS)],
  });
  one(`${LIST} button[aria-label="Button"]`).click();
  await flush();
  const saved = editor.now();
  clear();
  stop();
  const served = serveCatalog();
  ({ stop } = served);
  await open({ defaultDiagram: saved, defaultCatalogUrls: [] });
  expect(served.asked).toEqual([]);
  expect(frames()).toEqual([]);
  expect(one(LIST).textContent).toContain(`components of ${ADDRESS}`);
  all(`${LIST} button`)
    .find((button) => button.textContent === 'Open the catalog')
    ?.click();
  await waitFor(() => frames().length === 1);
  expect(frames()[0]).toStartWith(ADDRESS);
});
