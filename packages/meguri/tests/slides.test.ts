/** Slides in the editor: how one begins, the list on the left, and the show. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { newSlide } from '../../core/src/editor/slides';
import { newDiagram, type Diagram } from '../../core/src/model';
import { SLIDE_SIZES } from '../../core/src/slide';
import { readZip } from '../../core/src/visio/zip';
import { clear, click, key, open, pointer } from './editorStage';

setupDom();
beforeAll(() => {
  // happy-dom draws no windows
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
});
afterEach(clear);

const deck: Diagram = {
  ...newDiagram(),
  pages: ['One', 'Two', 'Three'].map((name) => newSlide(name, SLIDE_SIZES.wide, 'content')),
};
const names = ({ pages }: Diagram): string[] => pages.map(({ name }) => name);
const listed = (): (string | null)[] =>
  all('ol button').map((slide) => slide.getAttribute('aria-label'));
const shown = (): string | null => one('ol [aria-current]').getAttribute('aria-label');

test('a plain drawing has no list of slides, and the File menu begins one', async () => {
  const editor = await open();
  const tabs = (): string[] => all('[role="tab"]').map(({ textContent }) => textContent);
  expect(tabs()).toEqual(['Layers', 'Shapes', 'Assets']);
  await click('File');
  await click('Make slides');
  await waitFor(() => all('dialog[open] textarea').length > 0);
  await click('Begin with an empty slide');
  await waitFor(() => listed().length > 0);
  expect(tabs()).toEqual(['Slides', 'Layers', 'Shapes', 'Assets']);
  expect(editor.now().pages[0]?.slide).toEqual(SLIDE_SIZES.wide);
  expect(listed()).toEqual(['Slide 1: Slide 1']);
  expect(one('.meguri-over [data-part="slot"]').textContent).toBe('Add a title');
});

test('a talk is written as a text, and what cannot be made of it is told', async () => {
  const editor = await open();
  await click('Write a talk');
  await waitFor(() => all('dialog[open] textarea').length > 0);
  const field = one('dialog[open] textarea');
  if (!(field instanceof HTMLTextAreaElement)) throw new Error('the talk is typed into a field');
  const make = async (text: string): Promise<void> => {
    field.value = text;
    // The File menu has an item of this name too
    all('dialog[open] button').at(-1)?.click();
    await flush();
  };
  await make('## Plan\n\n![](#Nowhere)');
  await waitFor(() => document.body.textContent.includes('This drawing has no page “#Nowhere”.'));
  await make('# Shall we?\n\nOn Friday\n\n---\n\n## Why\n\n- It is slow');
  await waitFor(() => listed().length > 0);
  expect(names(editor.now())).toEqual(['Shall we?', 'Why']);
  expect(all('dialog[open]')).toHaveLength(0);
});

test('the keys go through the list, move a slide, and take it away', async () => {
  const editor = await open({ defaultDiagram: deck });
  expect(listed()).toHaveLength(3);
  one('ol [aria-current]').focus();
  await key('ArrowDown');
  expect(shown()).toBe('Slide 2: Two');
  await waitFor(() => document.activeElement?.hasAttribute('aria-current') === true);
  await key('ArrowDown', { altKey: true });
  expect(names(editor.now())).toEqual(['One', 'Three', 'Two']);
  await key('Delete');
  expect(names(editor.now())).toEqual(['One', 'Three']);
});

test('in the show, a press on the slide goes on, and nothing beside the slide is seen', async () => {
  await open({ defaultDiagram: deck });
  await click('File');
  await click('Present the pages');
  const host = 'dialog[open] [role="application"]';
  await waitFor(() => all(host).length > 0 && one(host).style.clipPath !== '');
  // 800 × 600 for a slide of 16 to 9
  expect(one(host).style.clipPath).toBe('inset(75.00px 0.00px 75.00px 0.00px)');
  const at = (): string => one('dialog[open] [role="group"] [role="status"]').textContent;
  expect(at()).toBe('1 of 3: One');
  pointer('pointerdown', one(host), [400, 300]);
  pointer('pointerup', one(host), [400, 300]);
  await flush();
  expect(at()).toBe('2 of 3: Two');
});

test('a button in the bar starts the show at the open slide, and is only there with slides', async () => {
  await open();
  const button = 'button[title="Present the pages"]';
  expect(all(button)).toHaveLength(0);
  clear();
  await open({ defaultDiagram: deck });
  await click('Slide 2: Two');
  one(button).click();
  await flush();
  const at = 'dialog[open] [role="group"] [role="status"]';
  await waitFor(() => one(at).textContent === '2 of 3: Two');
  await click('End');
  await waitFor(() => all(at).length === 0);
});

/** The names in the File menu. */
const offered = (): string[] =>
  all('button, [role="menuitem"]').map(({ textContent }) => textContent.trim());
test('only a drawing with slides can be downloaded for PowerPoint', async () => {
  await open();
  await click('File');
  expect(offered()).toContain('Download .drawio');
  expect(offered()).not.toContain('Download PowerPoint (.pptx)');
});
test.each([
  ['en', 'File', 'Download PowerPoint (.pptx)', 'Add a title'],
  ['ja', 'ファイル', 'PowerPoint（.pptx）', '見出しを入力'],
] as const)('downloads all slides for PowerPoint, in %s', async (locale, file, item, prompt) => {
  const saved = new Map<string, Blob>();
  URL.createObjectURL = (blob: Blob) => {
    saved.set('last', blob);
    return 'blob:last';
  };
  HTMLAnchorElement.prototype.click = function save(this: HTMLAnchorElement) {
    const blob = saved.get('last');
    if (blob !== undefined) saved.set(this.download, blob);
  };
  await open({ defaultDiagram: deck, name: 'talk', locale });
  await click(file);
  await click(item);
  await waitFor(() => saved.has('talk.pptx'));
  const zip = readZip(new Uint8Array((await saved.get('talk.pptx')?.arrayBuffer()) ?? []));
  const read = async (name: string): Promise<string> =>
    new TextDecoder().decode(await zip.read(name));
  expect(await zip.read('ppt/slides/slide3.xml')).toBeDefined();
  expect(await zip.read('ppt/slides/slide4.xml')).toBeUndefined();
  // What an empty place says is in the layout, not on the slide
  expect(await read('ppt/slideLayouts/slideLayout1.xml')).toContain(prompt);
  expect(await read('ppt/slides/slide1.xml')).not.toContain(prompt);
});
