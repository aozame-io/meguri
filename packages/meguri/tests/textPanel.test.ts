/** The text beside the drawing, where either changes the other. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram } from '../../core/src/file/open';
import { newDiagram, type Diagram } from '../../core/src/model';
import { diagramFromText } from '../../core/src/written/fromText';
import { canvas, clear, click, open, textsOf } from './editorStage';

setupDom();
afterEach(clear);

const FLOW = 'graph TD\n  a --> b';
const SQL = 'CREATE TABLE users (id bigint PRIMARY KEY);';
const field = (): HTMLTextAreaElement => {
  const found = one('aside[aria-label="Edit as text"] textarea');
  if (!(found instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  return found;
};
function type(text: string): void {
  field().focus();
  field().value = text;
  field().dispatchEvent(new Event('input', { bubbles: true }));
}
const send = (name: string): boolean => field().dispatchEvent(new Event(name, { bubbles: true }));
const panel = (): string => one('aside[aria-label="Edit as text"]').textContent;

test('the drawing follows what is typed, and says which line it cannot read', async () => {
  const editor = await open({ defaultDiagram: await readDiagram(FLOW) });
  await click('Edit as text');
  expect(field().value).toBe(FLOW);
  expect(document.activeElement).not.toBe(field());

  type('graph TD\n  a --> b --> c');
  expect(editor.edits()).toBe(0);
  await waitFor(() => editor.edits() === 1);
  expect(textsOf(editor.now()).join('')).toBe('abc');
  type('graph TD\n  a --> b --> c\n  c -');
  await waitFor(() => panel().includes('Line 3 could not be read.'));
  expect(editor.edits()).toBe(1);
  // What cannot be read is still there to be mended
  field().blur();
  await flush();
  expect(field().value).toEndWith('c -');
  type('graph TD\n  a --> b --> c --> d');
  field().blur();
  await flush();
  expect(textsOf(editor.now())).toContain('d');
  expect(panel()).not.toContain('could not be read');
});
test('the text follows the drawing', async () => {
  await open({ defaultDiagram: await readDiagram(FLOW) });
  await click('Edit as text');
  type('graph TD\n  a --> b --> c');
  field().blur();
  await flush();
  canvas().focus();
  await click('Undo');
  await waitFor(() => field().value === FLOW);
  expect(panel()).toContain('The drawing follows what you type, and the text what you draw.');
});
test('half a word of an input method is not read yet', async () => {
  const editor = await open({ defaultDiagram: await readDiagram(FLOW) });
  await click('Edit as text');
  field().focus();
  send('compositionstart');
  type(`${FLOW}\n  b --> と`);
  await Bun.sleep(500);
  expect(editor.edits()).toBe(0);
  field().value = `${FLOW}\n  b --> 戸`;
  send('compositionend');
  await waitFor(() => editor.edits() === 1);
  expect(textsOf(editor.now())).toContain('戸');
});
test('a text in a file of Markdown says that only it is saved', async () => {
  const text = '# So\n\n```mermaid\ngraph TD\n  a --> b\n```\n';
  await open({ defaultDiagram: await readDiagram(text) });
  // The page of the text is loaded when it is first shown
  await waitFor(() => all('button').some((button) => button.textContent === 'Edit the diagram'));
  await click('Edit the diagram');
  await click('Edit as text');
  expect(panel()).toContain('Only this text is saved in the Markdown file');
});
test('a text that only goes one way says so', async () => {
  await open({ defaultDiagram: await readDiagram('@startuml\nA -> B: hi\n@enduml') });
  await click('Edit as text');
  expect(panel()).toContain('does not come into this text');
});
/** Shapes and a line of a text that is not kept. */
const drawn = (): Diagram => diagramFromText(FLOW);
test('a page that no text made gets one', async () => {
  await open({ defaultDiagram: drawn() });
  expect(all('button').some((button) => button.getAttribute('aria-label') === 'Edit as text')).toBe(
    false,
  );
  await click('File');
  await click('Edit as text');
  await click('Make a text of this page');
  expect(field().value).toBe('flowchart TD\n  a --> b');
});
const labels = (): string[] => all('aside button').map((button) => button.textContent);
test('tables have SQL or an ER diagram, and a flowchart only with more beside them', async () => {
  const tables = diagramFromText(SQL);
  await open({ defaultDiagram: tables });
  await click('File');
  await click('Edit as text');
  expect(labels()).not.toContain('Make a text of this page');
  await click('Make a Mermaid ER diagram of the tables');
  expect(field().value).toBe('erDiagram\n  users {\n    bigint id PK\n  }');
});
test('a page with nothing on it is begun with a text', async () => {
  await open({ defaultDiagram: newDiagram('One') });
  await click('File');
  await click('Edit as text');
  expect(panel()).toContain('There is nothing on this page yet.');
  const starts = all('aside button').find((el) => el.textContent === 'Insert from text');
  const dialog = document.querySelector(`#${CSS.escape(starts?.getAttribute('commandfor') ?? '')}`);
  const area = dialog?.querySelector('textarea');
  if (!area) throw new Error('no window for the text');
  area.value = SQL;
  [...(dialog?.querySelectorAll('button') ?? [])]
    .find((el) => el.textContent === 'Insert')
    ?.click();
  await waitFor(() => field().value === SQL);
});
test('what is typed as soon as the field is there is not lost', async () => {
  const editor = await open({ defaultDiagram: await readDiagram(SQL) });
  const seen = new MutationObserver(() => {
    if (document.querySelector('aside[aria-label="Edit as text"] textarea') === null) return;
    seen.disconnect();
    type('CREATE TABLE people (id bigint PRIMARY KEY);');
  });
  seen.observe(document.body, { childList: true, subtree: true });
  await click('Edit as text');
  await waitFor(() => textsOf(editor.now()).includes('people'));
  expect(field().value).toBe('CREATE TABLE people (id bigint PRIMARY KEY);');
});
test('half a word is not read either when it is begun as soon as the field is there', async () => {
  const editor = await open({ defaultDiagram: await readDiagram(FLOW) });
  const seen = new MutationObserver(() => {
    if (document.querySelector('aside[aria-label="Edit as text"] textarea') === null) return;
    seen.disconnect();
    send('compositionstart');
    type(`${FLOW}\n  b --> と`);
  });
  seen.observe(document.body, { childList: true, subtree: true });
  await click('Edit as text');
  await Bun.sleep(500);
  expect(editor.edits()).toBe(0);
  send('compositionend');
  await waitFor(() => editor.edits() === 1);
});
test('SQL that is only half typed is no mistake', async () => {
  const editor = await open({ defaultDiagram: await readDiagram(SQL) });
  await click('Edit as text');
  type(`${SQL}\nCREATE TABLE orders (\n  id bigint`);
  await waitFor(() => panel().includes('Line 2 is not finished yet.'));
  expect(panel()).not.toContain('could not be read');
  expect(field().getAttribute('aria-invalid')).not.toBe('true');
  type(`${SQL}\nCREATE TABLE orders (\n  id bigint\n);`);
  await waitFor(() => textsOf(editor.now()).includes('orders'));
  expect(panel()).not.toContain('not finished yet');
});
test('tables that no text made get SQL', async () => {
  await open({ defaultDiagram: diagramFromText(SQL) });
  await click('File');
  await click('Edit as text');
  await click('Make SQL of the tables');
  expect(field().value).toBe('CREATE TABLE users (\n  id bigint PRIMARY KEY\n);');
});
test('the format panel leads to the text', async () => {
  await open({ defaultDiagram: await readDiagram(FLOW) });
  canvas().focus();
  canvas().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await flush();
  await click('Edit the text');
  expect(field().value).toBe(FLOW);
});
