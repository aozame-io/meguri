/** The File menu: what it opens and downloads. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import { newDiagram, type Diagram } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { clear, click, give, open, press, textsOf, thing, thingsOf, titleOf } from './editorStage';
import { catchFiles, check, exportAs, menu, pick, saved } from './fileSteps';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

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
