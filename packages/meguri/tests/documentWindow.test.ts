/** The window with the whole text of a file of Markdown. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { newDiagram, type Diagram } from '../../core/src/model';
import { canvas, clear, click, open, textsOf } from './editorStage';

setupDom();
afterEach(clear);

const NOTE = `---
title: Plan
---
# A *plan*

Go to [this](https://example.com/), not [that](javascript:alert(1)). ![A cat](cat.png) &amp; <b id="raw">bold</b>

\`\`\`mermaid
flowchart LR
  a[Door] --> b
\`\`\`

- [x] one

| k | v |
|---|---|
| 1 | 2 |

\`\`\`mermaid
notYetKnown
a,b,1
\`\`\`
`;
const ITEM = 'Edit the whole document';
const field = (): HTMLTextAreaElement => {
  const found = one('dialog[open] textarea');
  if (!(found instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  return found;
};
function type(text: string): void {
  field().value = text;
  field().dispatchEvent(new Event('input', { bubbles: true }));
}
const seen = (): Element => one('dialog[open] section');
async function begin(diagram?: Diagram): ReturnType<typeof open> {
  const editor = await open({
    defaultDiagram: diagram ?? (await readDiagram(NOTE, { name: 'a.md' })),
  });
  await click('File');
  await click(ITEM);
  await waitFor(() => all('dialog[open] section h1').length > 0);
  // The second time it is there at once, before it listens
  await flush();
  return editor;
}

test('shows the text as it is written and as it is read', async () => {
  await begin();
  expect(field().value).toBe(NOTE);
  expect(seen().querySelector('h1')?.innerHTML).toBe('A <em>plan</em>');
  expect(seen().querySelector('pre')?.textContent).toBe('---\ntitle: Plan\n---');
  expect(seen().querySelectorAll('td')).toHaveLength(2);
  expect(seen().querySelector('li')?.textContent).toBe('☑ one');
  const picture = seen().querySelector('img');
  expect(picture?.getAttribute('alt')).toBe('A plan');
  expect(decodeURIComponent(picture?.getAttribute('src') ?? '')).toContain('Door');
  // A diagram that cannot be drawn is still there to be read
  expect(seen().textContent).toContain('a,b,1');
});
test('nothing of a file runs or is fetched', async () => {
  await begin();
  const links = [...seen().querySelectorAll('a')].map((link) => link.getAttribute('href'));
  expect(links).toEqual(['https://example.com/']);
  expect(seen().querySelectorAll('img')).toHaveLength(1);
  expect(seen().textContent).toContain('A cat');
  expect(seen().querySelector('#raw')).toBeNull();
  expect(seen().textContent).toContain('& <b id="raw">bold</b>');
});
test('what is typed goes into the drawing, as one step', async () => {
  const editor = await begin();
  type(NOTE.replace('*plan*', 'thought'));
  await waitFor(() => seen().querySelector('h1')?.textContent === 'A thought');
  const text = NOTE.replace('*plan*', 'thought').replace('a[Door]', 'a[Gate]');
  type(text);
  await waitFor(() => textsOf(editor.now()).includes('Gate'));
  expect(writeDiagram(editor.now())).toBe(text);
  await click('Close');
  await flush();
  canvas().focus();
  await click('Undo');
  expect(writeDiagram(editor.now())).toBe(NOTE);
});
test('what was typed last is kept when the window closes at once', async () => {
  const editor = await begin();
  type(`${NOTE}More\n`);
  await click('Close');
  await waitFor(() => writeDiagram(editor.now()) === `${NOTE}More\n`);
});
test('only a file of Markdown has it', async () => {
  await open({ defaultDiagram: newDiagram('One') });
  await click('File');
  expect(all('[role="menuitem"]').some((item) => item.textContent === ITEM)).toBe(false);
});
