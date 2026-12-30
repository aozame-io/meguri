/** A file of Markdown as it is read, in place of the drawing, and each block written in where it stands. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { newDiagram, type Diagram } from '../../core/src/model';
import type { DiagramEditorProps } from '../src/diagramEditorProps';
import { clear, click, key, open, textsOf } from './editorStage';

setupDom();
beforeAll(() => {
  // The browser of the tests has none: the text is set at once then
  Object.assign(document, { execCommand: () => false });
});
afterEach(clear);

const NOTE = `# A plan

First *words*.

- one
- two

\`\`\`mermaid
flowchart LR
  a[Door] --> b
\`\`\`

The end
`;
const page = (): Element => one('article');
const field = (): HTMLTextAreaElement => {
  const found = one('article textarea');
  if (!(found instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  return found;
};
const isWriting = (): boolean => all('article textarea').length > 0;
async function begin(text = NOTE, props: Partial<DiagramEditorProps> = {}) {
  const editor = await open({
    defaultDiagram: await readDiagram(text, { name: 'a.md' }),
    ...props,
  });
  await waitFor(() => all('article h1, article p').length > 0);
  return editor;
}
async function type(text: string): Promise<void> {
  field().setRangeText(text, field().selectionStart, field().selectionEnd, 'end');
  field().dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
}

test('shows the text with its diagrams, and the drawing behind it takes nothing', async () => {
  await begin();
  expect(page().querySelector('h1')?.textContent).toBe('A plan');
  expect(page().querySelector('img')?.getAttribute('alt')).toBe('A plan');
  expect(one('[role="application"]').closest('[inert]')).not.toBeNull();
  expect(all('nav')).toHaveLength(0);
});
test('a block that is pressed is written in, and only it changes', async () => {
  const editor = await begin();
  page().querySelector('p')?.click();
  await waitFor(isWriting);
  expect(field().value).toBe('First *words*.');
  field().setSelectionRange(14, 14);
  await type(' More');
  await key('s', { ctrlKey: true });
  expect(writeDiagram(editor.now())).toBe(NOTE.replace('*words*.', '*words*. More'));
  await key('Escape');
  await waitFor(() => !isWriting());
  expect(page().querySelector('p')?.innerHTML).toBe('First <em>words</em>. More');
});
test('Enter goes on in a new paragraph, and an arrow in the next block', async () => {
  const editor = await begin();
  await click('Edit: The end');
  await key('Enter');
  expect(field().value).toBe('');
  expect(editor.edits()).toBe(0);
  await type('And more');
  await key('ArrowUp');
  expect(field().value).toBe('The end');
  expect(writeDiagram(editor.now())).toBe(`${NOTE}\nAnd more\n`);
  field().setSelectionRange(0, 0);
  await key('ArrowDown');
  await key('Backspace');
  expect(field().value).toBe('The endAnd more');
  expect(writeDiagram(editor.now())).toBe(NOTE.replace('The end', 'The endAnd more'));
});
test('whoever types faster than the drawing follows keeps the field and every letter', async () => {
  const editor = await begin();
  await click('Edit: The end');
  const press = (more: string): void => {
    field().setRangeText(more, field().value.length, field().value.length, 'end');
    field().dispatchEvent(new Event('input', { bubbles: true }));
    field().dispatchEvent(
      new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }),
    );
  };
  const letters = ' of all that is planned'.split('');
  // So short a rest that the page is often in the middle of drawing the letter before
  await letters.reduce<Promise<void>>(async (before, letter) => {
    await before;
    press(letter);
    await Bun.sleep(1);
  }, Promise.resolve());
  await flush();
  expect(isWriting()).toBe(true);
  expect(field().value).toBe('The end of all that is planned');
  expect(writeDiagram(editor.now())).toBe(
    NOTE.replace('The end', 'The end of all that is planned'),
  );
});
test('what is changed can be undone, step by step', async () => {
  const editor = await begin();
  await click('Edit: The end');
  await type('!');
  await key('Enter');
  await type('Next');
  await click('Undo');
  await waitFor(() => !isWriting());
  expect(writeDiagram(editor.now())).toBe(`${NOTE.trimEnd()}!\n`);
  await click('Undo');
  expect(writeDiagram(editor.now())).toBe(NOTE);
});
test('the buttons change the kind of a block, and add others', async () => {
  const editor = await begin();
  await click('Edit: The end');
  await click('Kind of paragraph');
  await click('Heading 2');
  expect(field().value).toBe('## The end');
  await click('Add');
  await click('Table');
  await key('Escape');
  await waitFor(() => page().querySelector('table') !== null);
  expect(writeDiagram(editor.now())).toContain('## The end\n\n|  |  |\n| --- | --- |');
});
test('a diagram is drawn on its page, and what is drawn is in the text', async () => {
  const editor = await begin();
  await click('Edit the diagram');
  expect(all('article')).toHaveLength(0);
  expect(one('[role="application"]').closest('[inert]')).toBeNull();
  expect(textsOf(editor.now())).toContain('Door');
  one('input[type="radio"][value="text"]').click();
  await waitFor(() => all('article h1').length > 0);
});
test('a file with nothing in it is begun', async () => {
  const editor = await open({ defaultDiagram: await readDiagram('', { name: 'a.md' }) });
  await waitFor(isWriting);
  await type('# New');
  await key('Escape');
  expect(writeDiagram(editor.now())).toBe('# New\n');
});
test('one that is only looked at has no fields', async () => {
  await begin(NOTE, { readOnly: true });
  page().querySelector('p')?.click();
  await flush();
  expect(isWriting()).toBe(false);
  expect(all('article button').map(({ textContent }) => textContent)).toEqual(['Open the diagram']);
});
test('a drawing that is in no text has no such page', async () => {
  await open({ defaultDiagram: newDiagram('One') });
  expect(all('article')).toHaveLength(0);
  expect(all('input[type="radio"][value="text"]')).toHaveLength(0);
});
test('an empty drawing becomes a text, and the first letter needs no press before it', async () => {
  const seen: Diagram[] = [];
  await open({ defaultDiagram: newDiagram('One'), onChange: (next) => void seen.push(next) });
  await click('Write a document (Markdown)');
  await waitFor(() => document.activeElement?.tagName === 'TEXTAREA');
  expect(seen.at(-1)?.format).toBe('md');
});
test('what has changed stands in the text, and one change is put back', async () => {
  const later = NOTE.replace('First *words*.', 'First *new* words.').replace(
    'The end',
    'More\n\nThe end',
  );
  const editor = await open({
    defaultDiagram: await readDiagram(later, { name: 'a.md' }),
    earlier: await readDiagram(NOTE, { name: 'a.md' }),
  });
  const kinds = (): (string | undefined)[] =>
    all('article [data-kind]').map((part) => part.dataset['kind']);
  await waitFor(() => kinds().length === 2);
  expect(kinds()).toEqual(['changed', 'new']);
  await click('Put this back');
  await waitFor(() => kinds().length === 1);
  expect(writeDiagram(editor.now())).toBe(NOTE.replace('The end', 'More\n\nThe end'));
});
test('marks of what was made of a drawing are not seen, and a press on what is asked writes below it', async () => {
  const text =
    '# A\n\n<!-- meguri:page a 00000000 -->\n\n## B\n\n<!-- /meguri -->\n\n<!-- ✎ Say why -->\n';
  const { now } = await begin(text);
  expect(page().textContent).not.toContain('meguri');
  const asked = all('article p').find((found) => found.textContent === 'Say why');
  asked?.click();
  await flush();
  await type('Because.');
  await key('Escape');
  await waitFor(() => writeDiagram(now()).includes('Because.'));
  expect(writeDiagram(now())).toBe(`${text}\nBecause.\n`);
  await waitFor(() => !isWriting());
  expect(page().textContent).not.toContain('Say why');
});
