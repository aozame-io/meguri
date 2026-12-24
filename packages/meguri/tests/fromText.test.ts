/** The window that makes a diagram of a text. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { one } from '../../../tests/stage';
import { drawSvg } from '../../core/src/draw/svg';
import { diagramFromText } from '../../core/src/written/written';
import { wordsOf } from '../src/words';
import { clear, click, open, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

function write(text: string): void {
  const field = one('dialog textarea');
  if (!(field instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  field.value = text;
}
const kinds = (things: ReturnType<typeof thingsOf>): string =>
  things.map((thing) => (thing.kind === 'shape' ? thing.shape : thing.kind)).join(' ');

test('puts the diagram on the page as one step, and says what it cannot read', async () => {
  const editor = await open();
  const dialog = one('dialog:has(textarea)');
  if (!(dialog instanceof HTMLDialogElement)) throw new TypeError('no dialog');
  const item = one(`[commandfor="${dialog.id}"]`);
  expect(item.textContent).toBe('Insert from text');
  dialog.showModal();

  write('graph TD\n  a --> b\n  c d');
  await click('Insert');
  expect(dialog.open).toBe(true);
  expect(dialog.textContent).toContain('Line 3 could not be read.');
  write('hello');
  await click('Insert');
  expect(dialog.textContent).toContain('none of these');
  expect(editor.edits()).toBe(0);

  write('graph TD\n  a --> b');
  await click('Insert');
  await flush();
  expect(dialog.open).toBe(false);
  expect(dialog.textContent).not.toContain('none of these');
  expect(kinds(thingsOf(editor.now()))).toBe('group rectangle rectangle line');
  expect(editor.edits()).toBe(1);
  // Another one finds a place below it
  write('graph TD\n  c');
  await click('Insert');
  const all = thingsOf(editor.now());
  const [a, c] = [all[0], all[4]];
  if (a?.kind !== 'shape' || c?.kind !== 'shape') throw new TypeError('no shapes');
  expect([c.box.x, c.box.y > a.box.y + 90]).toEqual([a.box.x, true]);
  await click('Undo');
  await click('Undo');
  expect(kinds(thingsOf(editor.now()))).toBe('');
});
test('the text can be edited later, and changes the diagram as one step', async () => {
  const editor = await open();
  const dialog = one('dialog:has(textarea)');
  if (!(dialog instanceof HTMLDialogElement)) throw new TypeError('no dialog');
  dialog.showModal();
  write('graph TD\n  a --> b');
  await click('Insert');
  await flush();
  const field = one('[aria-label="Made from a text"] textarea');
  if (!(field instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  expect(field.value).toBe('graph TD\n  a --> b');
  field.value = 'graph TD\n  a ->';
  await click('Apply');
  expect(field.closest('dialog')?.textContent).toContain('Line 2 could not be read.');
  field.value = 'graph TD\n  a --> b --> c';
  await click('Apply');
  await flush();
  expect(kinds(thingsOf(editor.now()))).toBe('group rectangle rectangle rectangle line line');
  await click('Undo');
  await flush();
  expect(kinds(thingsOf(editor.now()))).toBe('group rectangle rectangle line');
  const again = one('[aria-label="Made from a text"] textarea');
  expect(again instanceof HTMLTextAreaElement && again.value).toBe('graph TD\n  a --> b');
});
test('is not there to look at only', async () => {
  await open({ readOnly: true });
  expect(document.querySelector('dialog textarea')).toBeNull();
});

test('a picture is as large as its texts', () => {
  const width = (text: string): number =>
    Number(/width="(?<width>[\d.]+)"/u.exec(drawSvg(diagramFromText(text)))?.groups?.['width']);
  const long = 'a text that is far wider than both of the shapes it stands between';
  expect(width('graph TD\na --> b')).toBeLessThan(120);
  expect(width(`graph TD\na -->|${long}| b`)).toBeGreaterThan(300);
});

test('says which line in each language', () => {
  expect(['en', 'ja', 'zh'].map((locale) => wordsOf(locale, undefined).unreadLine(3))).toEqual([
    'Line 3 could not be read.',
    '3 行目を読み取れませんでした。',
    '无法读取第 3 行。',
  ]);
});
