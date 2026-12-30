/** The File menu: what it opens and downloads. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { patched } from '../../core/src/editor/edits';
import { readDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import { newDiagram, type Diagram } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { shop } from '../../core/tests/siteSamples';
import { clear, click, give, open, press, textsOf, thing, thingsOf, titleOf } from './editorStage';

setupDom();
let pair: Diagram;
let saved: Map<string, string>;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

const keep = async (name: string, file: Blob | undefined): Promise<void> => {
  saved.set(name, (await file?.text()) ?? '');
};
/** Catches the files that are handed to the reader. */
const catchFiles = (): void => {
  saved = new Map();
  const urls = new Map<string, Blob>();
  URL.createObjectURL = (blob: Blob) => {
    const url = `blob:${String(urls.size)}`;
    urls.set(url, blob);
    return url;
  };
  HTMLAnchorElement.prototype.click = function save(this: HTMLAnchorElement) {
    void keep(this.download, urls.get(this.getAttribute('href') ?? ''));
  };
};
const menu = async (name: string, item: string): Promise<void> => {
  await click(name);
  const found = all('button, [role="menuitem"]').find((el) => titleOf(el) === item);
  if (found === undefined) throw new Error(`no item ${item}`);
  found.click();
  await (item.startsWith('Export') ? waitFor(() => all('dialog img').length > 0) : flush());
};
/** Gives a list of the window the choice with that title. */
const pick = async (title: string): Promise<void> => {
  const row = all('dialog:has(img) select')
    .filter((found) => found instanceof HTMLSelectElement)
    .find(({ options }) => [...options].some((option) => option.textContent === title));
  if (row === undefined) throw new Error(`no ${title}`);
  row.value = [...row.options].find((option) => option.textContent === title)?.value ?? '';
  row.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const check = async (title: string): Promise<void> => {
  const label = all('dialog:has(img) label').find((found) => found.textContent.includes(title));
  label?.querySelector('input')?.click();
  await flush();
};
/** Opens the window for it, and takes the file as it is offered there. */
const exportAs = async (kind: string, more?: () => Promise<void>): Promise<void> => {
  await menu('File', 'Export (PNG, SVG, HTML)…');
  await pick(kind);
  await more?.();
  await click('Download');
};

test('downloads the drawing and the picture of the page', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  await menu('File', 'Download .drawio');
  await exportAs('SVG');
  await menu('File', 'Download .megu');
  await exportAs('SVG', () => check('Can be opened'));
  await waitFor(() => saved.size === 4);
  const again = await Promise.all(
    ['plan.megu', 'plan.drawio.svg'].map((name) => readDiagram(saved.get(name) ?? '')),
  );
  again.forEach((drawing) => {
    expect(textsOf(drawing)).toEqual(['One', 'Two', 'goes']);
  });
  const back = await readDrawio(saved.get('plan.drawio') ?? '');
  expect(textsOf(back)).toEqual(['One', 'Two', 'goes']);
  expect(saved.get('plan.svg')).toStartWith('<svg');
  // There is no canvas here to make a picture on
  await exportAs('PNG');
  await waitFor(() => all('[role="alert"]').length > 0);
  expect(one('[role="alert"]').textContent).toStartWith('The picture could not be made');
});
test('downloads a page as Mermaid, and says when there is nothing to write', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  await menu('File', 'Download Mermaid (.mmd)');
  await waitFor(() => saved.has('plan.mmd'));
  expect(saved.get('plan.mmd')).toBe(
    'flowchart LR\n  One(One) -->|goes| Two((Two))\n  style Two fill:#d6e8fb\n',
  );
  clear();
  saved.clear();
  await open({ defaultDiagram: newDiagram('One') });
  await menu('File', 'Download Mermaid (.mmd)');
  await waitFor(() => all('[role="alert"]').length > 0);
  expect(one('[role="alert"]').textContent).toContain('that Mermaid has words for');
  expect(saved.size).toBe(0);
});
test('downloads a file of Markdown only for a drawing that came in one', async () => {
  catchFiles();
  const text = 'Words \n\n```mermaid\ngraph TD\n  a --> b\n```\n';
  await open({ defaultDiagram: await readDiagram(text), name: 'plan' });
  await menu('File', 'Download Markdown (.md)');
  await waitFor(() => saved.has('plan.md'));
  expect(saved.get('plan.md')).toBe(text);
  clear();
  await open({ diagram: pair, name: 'plan' });
  await click('File');
  expect(all('[role="menuitem"]').map(titleOf)).not.toContain('Download Markdown (.md)');
});
test('downloads a picture of what is chosen only', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  await exportAs('SVG');
  expect(one('dialog').textContent).not.toContain('What is chosen');
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toContain('>Two<');
  await press(thing('a'), 10, 10);
  saved.clear();
  // The page is what most want, also with something still chosen from drawing
  await exportAs('SVG');
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toContain('>Two<');
  saved.clear();
  await exportAs('SVG', () => pick('What is chosen'));
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toContain('>One<');
  expect(saved.get('plan.svg')).not.toContain('>Two<');
});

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
  expect(one('dialog:has(img) select').textContent).toBe('PNGJPEGWebPSVGGIFHTML');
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
test('downloads all pages as HTML, which opens again', async () => {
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
  expect(textsOf(await readDiagram(html))).toEqual(['One', 'Two', 'goes']);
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
test('the drawing is changed as XML in one step, and stays as it is when that cannot be read', async () => {
  const editor = await open({ diagram: pair });
  await menu('File', 'Edit as XML…');
  const field = (): HTMLTextAreaElement => {
    const area = one('dialog textarea');
    if (!(area instanceof HTMLTextAreaElement)) throw new Error('no field');
    return area;
  };
  const written = field().value;
  expect(written).toStartWith('<mxfile');
  await click('Take the changes');
  expect(editor.edits()).toBe(0);
  await menu('File', 'Edit as XML…');
  field().value = written.replace('</mxfile>', '');
  await click('Take the changes');
  await waitFor(() => one('dialog').textContent.includes('cannot be read'));
  expect(editor.edits()).toBe(0);
  field().value = written.replace('"One"', '"Uno"');
  await click('Take the changes');
  await waitFor(() => editor.edits() === 1);
  expect(textsOf(editor.now())).toEqual(['Uno', 'Two', 'goes']);
  // What is there now is in the field the next time
  await menu('File', 'Edit as XML…');
  expect(field().value).toContain('"Uno"');
  await click('Undo');
  expect(textsOf(editor.now())).toEqual(['One', 'Two', 'goes']);
});
test('the form that a drawing came in is the first in the menu', async () => {
  const items = (): string[] =>
    all('[role="menuitem"]')
      .map(titleOf)
      .filter((title) => title.startsWith('Download .'));
  await open({ diagram: pair });
  await click('File');
  expect(items()).toEqual(['Download .drawio', 'Download .megu']);
  clear();
  await open({ defaultDiagram: newDiagram('One') });
  await click('File');
  expect(items()).toEqual(['Download .megu', 'Download .drawio']);
});
test('an app with a way of its own to open files is asked', async () => {
  let asked = 0;
  await open({
    diagram: pair,
    onOpen: () => {
      asked += 1;
    },
  });
  await menu('File', 'Open…');
  expect(asked).toBe(1);
});
test('opens a file, and says so when it is none', async () => {
  const editor = await open({ diagram: pair });
  const choose = async (text: BlobPart, file = 'a.drawio'): Promise<void> => {
    await menu('File', 'Open…');
    await give([new File([text], file)]);
  };
  await choose('hello');
  expect(one('[role="alert"]').textContent).toStartWith('This file could not be opened');
  expect(editor.edits()).toBe(0);
  // Its name alone does not say what it is, and an iPhone lets any be chosen
  await choose('hello', 'a.txt');
  expect(one('[role="alert"]').textContent).toStartWith('This file could not be opened');
  await choose('{"type":"meguri","version":99}');
  expect(one('[role="alert"]').textContent).toStartWith('This file was made by a later version');
  await choose(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]));
  expect(one('[role="alert"]').textContent).toContain('.vsdx in Visio or as .pptx');
  await choose(fileOf(cells('')));
  expect(all('[role="alert"]')).toEqual([]);
  expect(thingsOf(editor.now())).toEqual([]);
});

test('gives a shape a picture to be exported as, and downloads what there is', async () => {
  catchFiles();
  const editor = await open({ defaultDiagram: pair, name: 'plan' });
  await press(thing('a'), 20, 20);
  await click('Add an export');
  const field = one('aside section[aria-label="Export"] select');
  if (!(field instanceof HTMLSelectElement)) throw new TypeError('no field');
  field.value = 'svg 1';
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(
    thingsOf(editor.now()).flatMap((found) => ('exports' in found ? found.exports : [])),
  ).toEqual([{ kind: 'svg', scale: 1 }]);
  await menu('File', 'Download all exports');
  await waitFor(() => saved.size === 1);
  expect(saved.get('One.svg')).toStartWith('<svg');
});
