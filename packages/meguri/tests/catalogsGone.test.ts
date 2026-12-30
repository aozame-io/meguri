/** Catalogs that have gone on without the drawing: a story, a prop or the whole catalog may be missing, and nothing in the drawing is lost. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { openCatalog } from '../../core/src/catalog/catalog';
import { partShape, withProps } from '../../core/src/catalog/placed';
import type { Props } from '../../core/src/catalog/values';
import { newDiagram, type Diagram } from '../../core/src/model';
import { ADDRESS, FILES, serveCatalog } from '../../core/tests/catalogSamples';
import { thingId } from '../../core/tests/ids';
import { frames, LIST, PANEL, partsNow, quietFrames, rowOf, type } from './catalogStage';
import { clear, click, key, open, press, thing, type Opened } from './editorStage';

setupDom();
quietFrames();
let stop = (): void => undefined;
afterEach(() => {
  clear();
  stop();
});
const serve = (files = FILES): string[] => {
  const served = serveCatalog(files);
  ({ stop } = served);
  return served.asked;
};

const ID = 'placed';
/** A drawing from before, with one part in it. */
function drawn(story: string, props: Props = {}): Diagram {
  const fresh = newDiagram();
  const part = partShape({
    catalog: ADDRESS,
    name: 'Button',
    group: 'Parts',
    story: { id: story, name: 'Primary' },
  });
  const [page] = fresh.pages;
  if (page === undefined) throw new Error('no page');
  const placed = { ...withProps(part, props), id: thingId(ID), parent: page.things[0]?.id };
  return { ...fresh, pages: [{ ...page, things: [...page.things, placed] }] };
}
async function chosen(diagram: Diagram): Promise<Opened> {
  const editor = await open({ defaultDiagram: diagram, catalogs: [await openCatalog(ADDRESS)] });
  await press(thing(ID), 0, 0);
  await waitFor(() => all(PANEL).length === 1);
  await flush();
  return editor;
}
async function choose(field: Element, value: string): Promise<void> {
  if (!(field instanceof HTMLSelectElement)) throw new TypeError('no choice');
  field.value = value;
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
}

test('a story that is gone can be replaced by another one, with the same props', async () => {
  serve();
  const editor = await chosen(drawn('parts-button--old', { label: 'Buy' }));
  expect(frames()).toEqual([]);
  expect(rowOf('Story')).toHaveProperty('value', 'parts-button--old');
  await choose(rowOf('Story'), 'parts-button--danger');
  expect(partsNow(editor)).toEqual([
    { catalog: ADDRESS, story: 'parts-button--danger', props: { label: 'Buy' } },
  ]);
  await waitFor(() => frames()[0]?.includes('parts-button--danger') === true);
  expect(frames()[0]).toContain('args=label:Buy');
});

test('a component that is gone leaves the shape as it was drawn', async () => {
  serve();
  const editor = await chosen(drawn('parts-gone--primary', { label: 'Buy' }));
  expect(frames()).toEqual([]);
  expect(one(PANEL).textContent).toContain('no longer');
  expect(all(`${PANEL} select`)).toEqual([]);
  expect(partsNow(editor)).toMatchObject([
    { story: 'parts-gone--primary', props: { label: 'Buy' } },
  ]);
});

test('a prop that is gone is named, and stays in the drawing while others change', async () => {
  serve();
  const editor = await chosen(drawn('parts-button--primary', { old: 'x', tone: 'loud' }));
  await waitFor(() => all(`${PANEL} label`).length > 3);
  expect(one(PANEL).textContent).toContain('old, tone');
  await type(rowOf('label'), 'Buy');
  expect(partsNow(editor)).toMatchObject([{ props: { old: 'x', tone: 'loud', label: 'Buy' } }]);
  await click('Undo all changes');
  expect(partsNow(editor)).toMatchObject([{ props: {} }]);
  expect(one(PANEL).textContent).not.toContain('old');
});

test('without the files about its parts a catalog still shows them', async () => {
  serve({ 'index.json': FILES['index.json'] });
  await chosen(drawn('parts-button--primary'));
  expect(frames()).toHaveLength(1);
  expect(all(`${PANEL} label`)).toHaveLength(1);
});

test('typing into one field is one step back, and the frame goes back, too', async () => {
  serve();
  const editor = await chosen(drawn('parts-button--primary'));
  await waitFor(() => all(`${PANEL} label`).length > 3);
  await type(rowOf('label'), 'B');
  await type(rowOf('label'), 'Bu');
  await type(rowOf('label'), 'Buy');
  await waitFor(() => frames()[0]?.endsWith('args=label:Buy') === true);
  one('[role="application"]').focus();
  await key('z', { ctrlKey: true });
  expect(partsNow(editor)).toMatchObject([{ props: {} }]);
  await waitFor(() => frames()[0]?.includes('args') === false);
});

test('a part that is deleted takes its frame along, and comes back with it', async () => {
  serve();
  const editor = await chosen(drawn('parts-button--primary', { label: 'Buy' }));
  expect(frames()).toHaveLength(1);
  one('[role="application"]').focus();
  await key('Delete');
  expect(partsNow(editor)).toEqual([]);
  await waitFor(() => frames().length === 0);
  await key('z', { ctrlKey: true });
  await waitFor(() => frames().length === 1);
  expect(frames()[0]).toContain('args=label:Buy');
});

test('the code is copied with the props that were set', async () => {
  serve();
  const copied: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText(text: string) {
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
  await chosen(drawn('parts-button--danger', { label: 'Buy' }));
  await waitFor(() => all(`${PANEL} label`).length > 3);
  await click('Copy the code');
  expect(copied).toEqual([
    `import { Button } from './Button';\n\n<Button label="Buy" tone="danger" />`,
  ]);
  expect(one(PANEL).textContent).toContain('Copied');
  await type(rowOf('label'), 'Sell');
  expect(one(PANEL).textContent).not.toContain('Copied');
});

test('a catalog that did not answer is asked again, when the reader opens it once more', async () => {
  serve({});
  await open({ defaultDiagram: newDiagram(), defaultCatalogUrls: [ADDRESS] });
  await waitFor(() => all(`${LIST} [role="alert"]`).length === 1);
  stop();
  serve();
  await type(one(`${LIST} input[type="url"]`), ADDRESS);
  await click('Open this address');
  await waitFor(() => all(`${LIST} button[aria-label="Button"]`).length === 1);
  expect(all(`${LIST} [role="alert"]`)).toEqual([]);
});

test('one catalog is listed once, though the app and the reader have both opened it', async () => {
  serve();
  await open({
    defaultDiagram: newDiagram(),
    catalogs: [await openCatalog(ADDRESS)],
    defaultCatalogUrls: [ADDRESS, `${ADDRESS}index.html`],
  });
  await flush();
  expect(all(`${LIST} button[aria-label="Button"]`)).toHaveLength(1);
});

test('an app that keeps the addresses itself decides which are open', async () => {
  serve();
  const seen: (readonly string[])[] = [];
  await open({
    defaultDiagram: newDiagram(),
    catalogUrls: [ADDRESS],
    onCatalogUrlsChange(urls: readonly string[]) {
      seen.push(urls);
    },
  });
  await waitFor(() => all(`${LIST} button[aria-label="Button"]`).length === 1);
  await click('Close the catalog “catalog”');
  expect(seen).toEqual([[]]);
  expect(all(`${LIST} button[aria-label="Button"]`)).toHaveLength(1);
});
