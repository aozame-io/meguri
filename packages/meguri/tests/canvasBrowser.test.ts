/** `DiagramCanvas` as an app gets it from npm, in a real Chrome: a form that is made with buttons and fields of the app. */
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

const { seen, spotOf, click, drag } = handsOn(() => view);

describe.each(FRAMEWORKS)('%s', (framework) => {
  test('a field is dragged in, drawn by the app, set, and taken back', async () => {
    const isNow = (fields: readonly string[]) =>
      seen(`window.fields?.() === '${JSON.stringify(fields)}'`, '1');
    // What the app draws in the places of the fields, from the top to the bottom
    const shows = (texts: readonly string[]) =>
      seen(
        `JSON.stringify([...document.querySelectorAll('.meguri-screen')]
          .toSorted((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y)
          .map((place) => place.querySelector('[data-own]')?.textContent)) === '${JSON.stringify(texts)}'`,
        '1',
      );
    await view.navigate(`${app.url}${framework}.html?form`);
    await shows(['One (none)']);
    // Its kind says 60, and what is drawn in it is as high as its lines are
    const isAsHigh = (lines: number) =>
      seen(
        `(() => {
          const [places, own] = ['.meguri-screen', '[data-own]'].map((name) => [...document.querySelectorAll(name)].map((one) => one.offsetHeight));
          return String(places) === String(own) && Math.max(...own) === ${String(lines * 20)};
        })()`,
        '1',
      );
    await isAsHigh(1);
    // With other room, such as on a tablet that is turned, all of it is seen again
    const isSeen = `(() => {
      const [paper, field] = ['.meguri-canvas', '.meguri-screen'].map((name) => document.querySelector(name).getBoundingClientRect());
      return field.left > paper.left && field.right < paper.right ? 1 : 0;
    })()`;
    const columns = (all: string) =>
      view.evaluate(
        `document.querySelector('[style*="grid"]').style.gridTemplateColumns = '${all}'`,
      );
    await columns('150px 0px 200px');
    await columns('150px 200px 200px');
    await seen(isSeen, '1');
    await columns('150px 600px 200px');
    await seen(isSeen, '1');
    const [x, y] = await spotOf('.meguri-screen');
    // Above the middle of the one that is there
    await drag(await spotOf('button'), [x, y - 20]);
    await isNow(['Text:none', 'One:none']);
    await shows(['Text (none)', 'One (none)']);
    // What was dropped is chosen, and the app around the drawing knows it
    await click('#hint');
    await isNow(['Two:new', 'One:none']);
    await shows(['Two (new)', 'One (none)']);
    await isAsHigh(2);
    // Its height belongs to that change, and is no step of its own
    await click('#undo');
    await click('#undo');
    await isNow(['One:none']);
    await shows(['One (none)']);
    // With a press it comes last, and a copy after it
    await click('button');
    await shows(['One (none)', 'Text (none)']);
    await view.press('d', { modifiers: ['Control'] });
    await shows(['One (none)', 'Text (none)', 'Text (none)']);
  }, 30_000);

  test('a form to fill in has fewer columns where there is less room', async () => {
    const widths = (all: readonly number[]) =>
      seen(
        `JSON.stringify([...document.querySelectorAll('input')].map((field) => Math.round(field.getBoundingClientRect().width))) === '${JSON.stringify(all)}'`,
        '1',
      );
    await view.navigate(`${app.url}${framework}.html?fill`);
    await widths([300, 300, 300]);
    await view.evaluate('window.wide(616)');
    await widths([616, 300, 300]);
    await view.evaluate('window.wide(932)');
    await widths([932, 300, 300]);
  }, 30_000);
});
