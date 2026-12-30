/** The window that makes a diagram of a text. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { drawSvg } from '../../core/src/draw/svg';
import { diagramFromText } from '../../core/src/written/fromText';
import { wordsOf } from '../src/words';
import { clear, click, open, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

/** The window that an item of the menu opens. */
function dialogOf(title: string): HTMLDialogElement {
  const item = all('[role="menuitem"]').find((el) => el.textContent.trim() === title);
  const dialog = document.querySelector(`#${CSS.escape(item?.getAttribute('commandfor') ?? '-')}`);
  if (!(dialog instanceof HTMLDialogElement)) throw new TypeError('no dialog');
  return dialog;
}
function write(text: string): void {
  const field = dialogOf('Insert from text').querySelector('textarea');
  if (!(field instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  field.value = text;
}
const kinds = (things: ReturnType<typeof thingsOf>): string =>
  things.map((thing) => (thing.kind === 'shape' ? thing.shape : thing.kind)).join(' ');

test('says what of a dump did not come into the drawing', async () => {
  const editor = await open();
  dialogOf('Insert from text').showModal();
  write(
    'CREATE TABLE a (b int CHECK (b > 0)); CREATE VIEW v AS SELECT 1; CREATE VIEW w AS SELECT 2',
  );
  await click('Insert');
  await flush();
  expect(editor.edits()).toBe(1);
  const [said, ...others] = all('dialog').filter((el) => el.hasAttribute('open'));
  expect(others).toEqual([]);
  expect(said?.textContent).toContain('CHECK (1), VIEW (2)');
  // It stays to be read beside the button for the text
  expect(all('aside section').some((el) => el.textContent.includes('VIEW (2)'))).toBe(true);
});

test('puts the diagram on the page as one step, and says what it cannot read', async () => {
  const editor = await open();
  const dialog = dialogOf('Insert from text');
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
  const things = thingsOf(editor.now());
  const [a, c] = [things[0], things[4]];
  if (a?.kind !== 'shape' || c?.kind !== 'shape') throw new TypeError('no shapes');
  expect([c.box.x, c.box.y > a.box.y + 90]).toEqual([a.box.x, true]);
  await click('Undo');
  await click('Undo');
  expect(kinds(thingsOf(editor.now()))).toBe('');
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
