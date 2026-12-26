/** The File menu: what it opens and downloads. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import { newDiagram, type Diagram } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { clear, click, open, press, textsOf, thing, thingsOf } from './editorStage';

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
  const found = all('button, [role="menuitem"]').find((el) => el.textContent.trim() === item);
  if (found === undefined) throw new Error(`no item ${item}`);
  found.click();
  await flush();
};

test('downloads the drawing and the picture of the page', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  await menu('File', 'Download .drawio');
  await menu('File', 'Download SVG');
  await menu('File', 'Download .megu');
  await menu('File', 'Download SVG that can be edited (.drawio.svg)');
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
  await menu('File', 'Download PNG');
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
  expect(all('[role="menuitem"]').map((item) => item.textContent)).not.toContain(
    'Download Markdown (.md)',
  );
});
test('downloads a picture of what is chosen only', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  await menu('File', 'Download SVG');
  expect(all('[role="menuitem"]').map((item) => item.textContent)).not.toContain(
    'Download what is chosen as SVG',
  );
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toContain('>Two<');
  await press(thing('a'), 10, 10);
  saved.clear();
  await menu('File', 'Download what is chosen as SVG');
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toContain('>One<');
  expect(saved.get('plan.svg')).not.toContain('>Two<');
});

test('a window makes a picture as it is asked for, and shows it first', async () => {
  catchFiles();
  await open({ diagram: pair, name: 'plan' });
  await press(thing('a'), 10, 10);
  await menu('File', 'Picture with settings…');
  const rows = (): HTMLSelectElement[] =>
    all('dialog select').filter((row) => row instanceof HTMLSelectElement);
  const choose = async (title: string): Promise<void> => {
    const row = rows().find(({ options }) => [...options].some((o) => o.textContent === title));
    if (row === undefined) throw new Error(`no ${title}`);
    row.value = [...row.options].find((o) => o.textContent === title)?.value ?? '';
    row.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
  };
  const preview = (): string =>
    decodeURIComponent(one('img[alt="Preview"]').getAttribute('src') ?? '');
  // What is chosen, as something is
  expect(preview()).not.toContain('>Two<');
  await choose('The whole page');
  expect(preview()).toContain('>Two<');
  await choose('SVG');
  await choose('Transparent');
  await choose('A dark page');
  await click('Download');
  await waitFor(() => saved.has('plan.svg'));
  expect(saved.get('plan.svg')).toBe(preview().replace('data:image/svg+xml,', ''));
  expect(saved.get('plan.svg')).toContain('fill="none"');
});
test('the form that a drawing came in is the first in the menu', async () => {
  const items = (): string[] =>
    all('[role="menuitem"]')
      .map((el) => el.textContent.trim())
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
  const input = one('input[type="file"]');
  const choose = async (text: string): Promise<void> => {
    Object.defineProperty(input, 'files', {
      value: [new File([text], 'a.drawio')],
      configurable: true,
    });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
  };
  await choose('hello');
  expect(one('[role="alert"]').textContent).toStartWith('This file could not be opened');
  expect(editor.edits()).toBe(0);
  await choose('{"type":"meguri","version":99}');
  expect(one('[role="alert"]').textContent).toStartWith('This file was made by a later version');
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
