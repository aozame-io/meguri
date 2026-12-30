/** Things that come up on a slide: how they are told to, and the show in which they do. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { PageId, sure } from '../../core/src/brands';
import type { Diagram } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { box, deck } from '../../core/tests/pptxDeck';
import { clear, click, key, open, pointer } from './editorStage';

setupDom();
beforeAll(() => {
  // happy-dom draws no windows
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
});
afterEach(clear);

const WINDOW = 'dialog[aria-label="Present the pages"]';
const HOST = `${WINDOW} [role="application"]`;
const first = deck((layer) => [
  box(thingId('a'), layer),
  box(thingId('b'), layer, { enters: { turn: 1, as: 'fade' }, text: [{ text: 'Bee' }] }),
  box(thingId('c'), layer, { enters: { turn: 2, as: 'rise' } }),
  box(thingId('go'), layer, { link: 'data:page/id,second' }),
]);
const second = deck(
  (layer) => [
    box(thingId('x'), layer),
    box(thingId('y'), layer, { enters: { turn: 1, as: 'once' } }),
  ],
  { id: sure(PageId, 'second'), name: 'Two' },
);
const talk: Diagram = { ...first, pages: [...first.pages, ...second.pages] };
const seen = (): string[] => all(`${WINDOW} [data-thing]`).map((el) => el.dataset['thing'] ?? '');
const at = (): string => one(`${WINDOW} [role="group"] [role="status"]`).textContent;
const shows = async (page: string, things: readonly string[]): Promise<void> => {
  await waitFor(() => at().startsWith(page) && seen().join(' ') === things.join(' '));
  expect(seen()).toEqual([...things]);
};
const present = async (): Promise<void> => {
  await click('File');
  await click('Present the pages');
  await waitFor(() => seen().length > 0);
};

test('each press brings the next, and then the next slide', async () => {
  const editor = await open({ defaultDiagram: talk });
  await present();
  await shows('1', ['a', 'go']);
  await key('ArrowRight');
  await shows('1', ['a', 'b', 'go']);
  // Quicker than it comes up: the press is not lost
  await key('ArrowRight');
  await shows('1', ['a', 'b', 'c', 'go']);
  await key('ArrowRight');
  await shows('2', ['x']);
  expect(one('[aria-label="Next page"]')).toHaveProperty('disabled', false);
  pointer('pointerdown', one(HOST), [400, 300]);
  pointer('pointerup', one(HOST), [400, 300]);
  await shows('2', ['x', 'y']);
  expect(one('[aria-label="Next page"]')).toHaveProperty('disabled', true);
  expect(editor.edits()).toBe(0);
});
test('back takes away one after the other, and the slide before is whole', async () => {
  await open({ defaultDiagram: talk });
  await present();
  expect(one('[aria-label="Previous page"]')).toHaveProperty('disabled', true);
  await key('End');
  await shows('2', ['x']);
  await key('ArrowLeft');
  await shows('1', ['a', 'b', 'c', 'go']);
  await key('ArrowLeft');
  await shows('1', ['a', 'b', 'go']);
  await key('ArrowLeft');
  await shows('1', ['a', 'go']);
  await key('ArrowLeft');
  await flush();
  await shows('1', ['a', 'go']);
});
test('a link leads to a slide on which nothing has come up, not even for a moment', async () => {
  await open({ defaultDiagram: talk });
  await present();
  let wasSeen = false;
  const watch = new MutationObserver(() => {
    wasSeen ||= seen().includes('y');
  });
  watch.observe(one(HOST), { childList: true, subtree: true });
  const link = one(`${WINDOW} [data-thing="go"]`);
  pointer('pointerdown', link, [400, 300]);
  pointer('pointerup', link, [400, 300]);
  await shows('2', ['x']);
  watch.disconnect();
  expect(wasSeen).toBe(false);
});
test('while it is edited all is there, and the panel says what comes when', async () => {
  const editor = await open({ defaultDiagram: talk });
  const drawn = (): string[] => all('[data-thing]').map((el) => el.dataset['thing'] ?? '');
  expect(drawn()).toEqual(['a', 'b', 'c', 'go']);
  const list = (): string[] =>
    all('section[aria-label="Coming up"] li').map(({ textContent }) => textContent);
  expect(list()).toEqual(['1. b', '2. c']);
  await click('2. c');
  expect(one('section[aria-label="Coming up"]').textContent).toContain('Turn 2 of 2');
  await click('Come earlier');
  const turns = (): Record<string, number | undefined> =>
    Object.fromEntries(
      editor.now().pages[0]?.things.map(({ id, enters }) => [id, enters?.turn]) ?? [],
    );
  expect(turns()).toMatchObject({ b: 2, c: 1 });
  expect(one('[aria-label="Come earlier"]')).toHaveProperty('disabled', true);
});
