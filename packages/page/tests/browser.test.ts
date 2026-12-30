/** The page in a real Chrome: what it says to who opens it, and when a newer one takes its place. */
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { readDiagram, type Diagram } from '../../core/src/index';
import { buildPage } from '../build';
import { pageWith } from '../fill';

warmChrome();

const drawn = (...texts: string[]): Promise<Diagram> =>
  readDiagram(
    JSON.stringify({
      type: 'meguri',
      version: 1,
      pages: [
        {
          id: 'p',
          name: 'Shop',
          things: texts.map((text, i) => ({
            id: `t${i}`,
            kind: 'shape',
            shape: 'rectangle',
            text,
            box: [200 * i, 0, 120, 60],
          })),
        },
        { id: 'q', name: 'Later', things: [] },
      ],
    }),
  );

let empty: string;
let page = '';
let server: Bun.Server<undefined>;
let view: Bun.WebView;
const serve = async (now: Diagram, earlier?: Diagram): Promise<void> => {
  page = await pageWith(empty, { name: 'shop.megu', diagram: now, earlier });
};
beforeAll(async () => {
  empty = await buildPage();
  server = Bun.serve({
    port: 0,
    hostname: 'localhost',
    fetch: () => new Response(page, { headers: { 'content-type': 'text/html' } }),
  });
}, 60_000);
// A page loads itself again when there is a newer one, and that would meet with the next test in the same tab
beforeEach(() => {
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  view = new Bun.WebView({
    backend:
      path === undefined || path === ''
        ? { type: 'chrome', url: false, argv }
        : { type: 'chrome', url: false, path, argv },
    width: 1000,
    height: 700,
  });
});
afterEach(() => {
  view.close();
});
afterAll(async () => {
  await server.stop(true);
});

const { seen } = handsOn(() => view);
/** The button that copies has a line of its own for what it says, which is empty at first. */
const STATUS = `[...document.querySelectorAll('[role="status"]')].map((one) => one.textContent).find(Boolean)`;
const press = (name: string): Promise<unknown> => {
  const button = `[...document.querySelectorAll('button')].find((one) => one.textContent === '${name}')`;
  return seen(button, `(${button}.click(), 1)`);
};

test('says what has changed, until it is seen, and later only what is newer than that', async () => {
  await serve(await drawn('First', 'Two'), await drawn('One'));
  await view.navigate(server.url.href);
  expect(await seen<string>(STATUS, STATUS)).toBe('Added 1, changed 1, removed 0');
  expect(await view.evaluate<string>(`document.querySelector('h1').textContent`)).toBe('shop.megu');
  await press('Later');
  await press('Show next');
  // It leads back to the page with the change
  await seen(
    `document.querySelector('nav [aria-current="page"]').textContent.startsWith('Shop')`,
    '1',
  );
  await press('Got it');
  await seen(`${STATUS} === undefined`, '1');

  // The page looks by itself whether there is a newer one
  await serve(await drawn('First', 'Two', 'Three'), await drawn('One'));
  expect(await seen<string>(STATUS, STATUS)).toBe('Added 1, changed 0, removed 0');
}, 30_000);

test('a drawing that cannot be read is told', async () => {
  await serve(await drawn('One'));
  page = page.replace(/(?<=id="drawing">).*?(?=<\/script>)/su, '{');
  await view.navigate(server.url.href);
  await seen(`document.body.textContent.includes('This drawing could not be read.')`, '1');
});
