/** Parts of catalogs in the editor: opened by the app or the reader, put on the page, and given other props. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { openCatalog } from '../../core/src/catalog/catalog';
import { fromCatalog, partShape, type FromCatalog } from '../../core/src/catalog/placed';
import { newDiagram, type Diagram } from '../../core/src/model';
import { ADDRESS, serveCatalog } from '../../core/tests/catalogSamples';
import { clear, click, open, thingsOf, type Opened } from './editorStage';

setupDom();
beforeAll(() => {
  // happy-dom loads no page into a frame, and says so for each
  const addresses = new WeakMap<object, string>();
  Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
    configurable: true,
    get(this: object) {
      return addresses.get(this) ?? '';
    },
    set(this: object, address: string) {
      addresses.set(this, address);
    },
  });
});
let stop = (): void => undefined;
afterEach(() => {
  clear();
  stop();
});

const LIST = 'section[aria-label="Catalogs"]';
const PANEL = 'section[aria-label="Component of a catalog"]';
const serve = (): void => {
  ({ stop } = serveCatalog());
};
const type = async (field: Element, text: string): Promise<void> => {
  if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
  field.value = text;
  field.dispatchEvent(new InputEvent('input', { bubbles: true }));
  await flush();
};
const rowOf = (name: string): Element => {
  const row = all(`${PANEL} label`).find((label) => label.textContent.startsWith(name));
  const field = row?.querySelector('input, select');
  if (field === null || field === undefined) throw new Error(`no field ${name}`);
  return field;
};
const partsNow = ({ now }: Opened): (FromCatalog | undefined)[] =>
  thingsOf(now()).flatMap((thing) => (thing.kind === 'shape' ? [fromCatalog(thing)] : []));
const frames = (): string[] =>
  all('.meguri-screen iframe').map((frame) =>
    frame instanceof HTMLIFrameElement ? frame.src : '',
  );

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
  expect(one(PANEL).textContent).toContain('does not show these texts: label');
  await type(rowOf('label'), 'Add to cart');
  expect(partsNow(editor)).toMatchObject([{ props: { tone: 'danger' } }]);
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
