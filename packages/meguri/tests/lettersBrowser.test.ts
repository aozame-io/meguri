/** Letters with a look of their own, typed in a real Chrome: with keys, with the buttons beside the field, and with an input method. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { FRAMEWORKS, sampleApp, type SampleApp } from './sampleApp';

warmChrome();

let app: SampleApp;
let view: Bun.WebView;

beforeAll(async () => {
  app = await sampleApp(fileOf(cells(PAIR)));
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  view = new Bun.WebView({
    backend:
      path === undefined || path === ''
        ? { type: 'chrome', url: false, argv }
        : { type: 'chrome', url: false, path, argv },
    width: 1100,
    height: 700,
  });
}, 180_000);
afterAll(async () => {
  view.close();
  await app.stop();
});

const { seen, click } = handsOn(() => view);

/** What an input method does: the letters it works on, one after another, and then the word. */
const compose = async (...steps: string[]): Promise<void> => {
  // oxlint-disable-next-line no-restricted-syntax -- one after another, as a hand types
  for (const text of steps)
    // oxlint-disable-next-line no-await-in-loop -- as above
    await view.cdp('Input.imeSetComposition', {
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
    });
  await view.cdp('Input.insertText', { text: steps.at(-1) ?? '' });
};

describe.each(FRAMEWORKS)('%s', (framework) => {
  test('letters of a text get a look of their own while it is typed', async () => {
    await view.navigate(`${app.url}${framework}.html`);
    const field = `document.querySelector('.meguri-field')`;
    const inside = (text: string): Promise<unknown> =>
      seen(
        `${field}?.innerHTML.replace(/ data-letters="\\d+"/g, '') === ${JSON.stringify(text)}`,
        '1',
      );
    const span = (text: string, style = ''): string =>
      style === '' ? `<span>${text}</span>` : `<span style="${style}">${text}</span>`;
    const bold = 'font-weight: bold;';
    await click('[data-thing="a"]');
    await view.press('Enter');
    await seen(`document.activeElement.matches('.meguri-field')`, '1');
    await inside(span('One'));
    await view.press('End');
    await view.type(' two');
    await view.press('ArrowLeft', { modifiers: ['Shift'] });
    await view.press('ArrowLeft', { modifiers: ['Shift'] });
    await view.press('b', { modifiers: ['Control'] });
    await inside(span('One t') + span('wo', bold));
    // The button knows it, and a press on another one leaves the letters chosen
    const pressed = (name: string): string =>
      `document.querySelector('[role="toolbar"] [aria-label="${name}"]')?.getAttribute('aria-pressed') === 'true'`;
    await seen(pressed('Bold'), '1');
    await click('[role="toolbar"] [aria-label="Underline"]');
    await seen(pressed('Underline'), '1');
    await click('[role="toolbar"] [aria-label="Underline"]');
    await inside(span('One t') + span('wo', bold));

    await click('[role="toolbar"] [aria-label="Red"]');
    await seen(
      `document.querySelector('[role="toolbar"] [aria-label="Red"]')?.getAttribute('aria-checked') === 'true'`,
      '1',
    );
    await click('[role="toolbar"] [aria-label="As the rest of the text"]');
    await inside(span('One two'));
    await view.press('b', { modifiers: ['Control'] });
    await inside(span('One t') + span('wo', bold));

    // An input method writes on with the look before the caret, and then with one that was asked for
    await view.press('End');
    await compose('ず', 'ずけ', '図形');
    await inside(span('One t') + span('wo図形', bold));
    await view.press('b', { modifiers: ['Control'] });
    await view.press('i', { modifiers: ['Control'] });
    await compose('せ', '線');
    await seen(`${field}?.textContent === 'One two図形線'`, '1');
    await view.press('Enter');
    await view.type('end');
    await seen(`${field}?.textContent === 'One two図形線\\nend'`, '1');
    await view.press('z', { modifiers: ['Control'] });
    await seen(`${field}?.textContent === 'One two図形線\\n'`, '1');
    await view.press('z', { modifiers: ['Control'] });
    await seen(`${field}?.textContent === 'One two図形線'`, '1');
    await view.press('Escape');
    expect(await seen<string>('window.edits === 1', 'window.file')).toContain(
      'value="One t&lt;b&gt;wo図形&lt;/b&gt;&lt;i&gt;線&lt;/i&gt;"',
    );
  }, 30_000);
  test('lists are typed with keys, with a button and with an input method', async () => {
    await view.navigate(`${app.url}${framework}.html`);
    /** Each line with the sign before it. */
    const lines = (...wanted: string[]): Promise<unknown> =>
      seen(
        `JSON.stringify(Array.from(document.querySelectorAll('.meguri-field > div'), (one) => (one.dataset.sign ?? '') + one.textContent)) === ${JSON.stringify(JSON.stringify(wanted))}`,
        '1',
      );
    await click('[data-thing="a"]');
    await seen(`document.activeElement.className === 'meguri-waiting'`, '1');
    await view.type('-');
    await view.type(' ');
    await view.type('one');
    await lines('•one');
    await view.press('Enter');
    await compose('ふ', 'ふた', '二つ');
    await view.press('Enter');
    await view.press('Tab');
    await view.type('in');
    await lines('•one', '•二つ', '◦in');
    await view.press('Enter');
    await view.press('Enter');
    await click('[role="toolbar"] [aria-label="List with numbers"]');
    await view.type('last');
    await lines('•one', '•二つ', '◦in', '1.last');
    await view.press('Enter');
    await view.press('Backspace');
    await view.type('end');
    await lines('•one', '•二つ', '◦in', '1.last', 'end');
    await view.press('Escape');
    // The lists say that they have no room around them: diagrams.net would leave some
    const file = await seen<string>('window.edits === 1', 'window.file');
    const room = / style=&quot;margin-top: 0px; margin-bottom: 0px;&quot;/gu;
    expect(file.match(room)).toHaveLength(3);
    expect(file.replaceAll(room, '')).toContain(
      'value="&lt;ul&gt;&lt;li&gt;one&lt;/li&gt;&lt;li&gt;二つ&lt;ul&gt;&lt;li&gt;in&lt;/li&gt;&lt;/ul&gt;&lt;/li&gt;&lt;/ul&gt;&lt;ol&gt;&lt;li&gt;last&lt;/li&gt;&lt;/ol&gt;&lt;div&gt;end&lt;/div&gt;"',
    );
  }, 30_000);
  test('an input method has the first letter too, when it begins on a chosen shape', async () => {
    await view.navigate(`${app.url}${framework}.html`);
    await click('[data-thing="a"]');
    await seen(`document.activeElement.className === 'meguri-waiting'`, '1');
    await compose('ｋ', 'か', 'かく', '確認');
    await seen(`document.querySelector('.meguri-field')?.textContent === '確認'`, '1');
    await view.press('Escape');
    // The word stands for all that was there
    expect(await seen<string>('window.edits === 1', 'window.file')).toContain('value="確認"');
    // The keys of the drawing go to the drawing
    await seen(`document.activeElement.className === 'meguri-waiting'`, '1');
    await view.press('Delete');
    await seen(`document.querySelector('[data-thing="a"]') === null`, '1');
  }, 30_000);
});
