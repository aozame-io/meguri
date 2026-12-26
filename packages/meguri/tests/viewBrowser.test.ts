/** `DiagramView` as an app gets it from npm, in a real Chrome: its steps are pressed with the mouse and the keyboard. */
import { afterAll, beforeAll, describe, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { FRAMEWORKS, sampleApp, type SampleApp } from './sampleApp';

warmChrome();

let app: SampleApp;
let view: Bun.WebView;

beforeAll(async () => {
  app = await sampleApp('');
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

const { seen, spotOf, click } = handsOn(() => view);

describe.each(FRAMEWORKS)('%s', (framework) => {
  // The browser takes the focus away with the drawing before, each framework at another moment
  test('a step that is pressed in a view keeps the focus, and Tab goes on from there', async () => {
    await view.navigate(`${app.url}${framework}.html?pressed`);
    await spotOf('[role="button"]');
    const at = (name: string) =>
      seen(`document.activeElement.getAttribute('aria-label') === '${name}'`, '1');
    await view.press('Tab');
    await at('One');
    await view.press('Enter');
    await at('One pressed 1');
    await view.press('Space');
    await at('One pressed 2');
    await view.press('Tab');
    await at('Two');
    await click('[data-thing="two"]');
    await at('Two pressed 3');
  }, 30_000);
});
