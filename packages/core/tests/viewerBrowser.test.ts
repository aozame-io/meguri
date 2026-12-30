/** The HTML file for those who only look, in a real Chrome: it is moved, searched and turned, and nothing in a drawing runs. */
import { afterAll, beforeAll, expect, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { drawHtml } from '../src/draw/html';
import { guessed } from '../src/draw/text';
import { readDiagram } from '../src/file/open';

warmChrome();

const EVIL = '<img src=x onerror="ran=1"></text><script>ran=1</script>';
const box = (id: string, x: number, more: object = {}): object => ({
  id,
  text: id,
  box: [x, 0, 120, 60],
  ...more,
});
const looked = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'one',
        name: `One ${EVIL}`,
        things: [
          box('Alpha', 0, { link: 'data:page/id,two' }),
          box('Beta', 2000, { text: EVIL, tooltip: EVIL }),
          box('Bad', 200, { link: ['javascript', 'ran=1'].join(':') }),
        ],
      },
      { id: 'two', name: 'Two', things: [box('Gamma', 0)] },
    ],
  }),
);
const SLIDE = { width: 960, height: 540 };
const pageOf = (id: string) => ({ id, name: id, things: [box(id, 100)] });
const slideOf = (id: string) => ({ ...pageOf(id), slide: SLIDE });
const slides = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    // The diagram is only there to be shown on a slide
    pages: [...['s1', 's2', 's3'].map(slideOf), pageOf('plan')],
  }),
);
const FILES: Readonly<Record<string, string>> = {
  '/looked': drawHtml(looked, { measure: guessed }),
  // As if something had come through
  '/broken': drawHtml(looked, { measure: guessed }).replace('</main>', `${EVIL}</main>`),
  '/slides': drawHtml(slides, { measure: guessed }),
};

let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;
beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: ({ url }) =>
      new Response(FILES[new URL(url).pathname], { headers: { 'content-type': 'text/html' } }),
  });
  const path = process.env['BUN_CHROME_PATH'];
  view = new Bun.WebView({
    width: 900,
    height: 600,
    backend: {
      type: 'chrome',
      url: false,
      argv: process.getuid?.() === 0 ? ['--no-sandbox'] : [],
      ...(path === undefined || path === '' ? {} : { path }),
    },
  });
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
});
const { seen, click, drag } = handsOn(() => view);
const open = (path: string): Promise<void> => view.navigate(new URL(path, server.url).href);
const PAGE = `document.querySelector('section:not([hidden])').id`;
const sight = (): Promise<number[]> =>
  view.evaluate<number[]>(
    `document.querySelector('section:not([hidden]) svg').getAttribute('viewBox').split(' ').map(Number)`,
  );

test('is moved with a drag, and zoomed', async () => {
  await open('/looked');
  const whole = await sight();
  await click('.tools button[title="Zoom in"]');
  const before = await sight();
  expect(before[2]).toBeLessThan(whole[2] ?? 0);
  await drag([500, 300], [400, 300]);
  const [after = 0] = await sight();
  expect(after).toBeGreaterThan(before[0] ?? 0);
  await click('.tools button:last-child');
  const again = await sight();
  expect(again[0]).toBeCloseTo(whole[0] ?? 0, 3);
}, 30_000);

test('finds a text on another page, and a link leads back and forth', async () => {
  await open('/looked');
  await view.evaluate(`(() => {
    const field = document.querySelector('.tools input');
    field.value = 'GAMMA';
    field.dispatchEvent(new Event('input'));
  })()`);
  expect(await view.evaluate<string>(PAGE)).toBe('page-2');
  expect(await view.evaluate<string>(`document.querySelector('output').textContent`)).toBe('1/1');
  expect(await view.evaluate<number>(`document.querySelectorAll('.frames .chosen').length`)).toBe(
    1,
  );
  await click('nav a');
  expect(await view.evaluate<string>(PAGE)).toBe('page-1');
  await click('section:not([hidden]) a[href="#page-2"]');
  expect(await seen<string>(`${PAGE} === 'page-2'`, 'location.hash')).toBe('#page-2');
}, 30_000);

test('nothing in a drawing runs, not even what would get past the letters', async () => {
  await open('/looked');
  expect(await view.evaluate<number>(`document.querySelectorAll('script').length`)).toBe(1);
  expect(await view.evaluate<number>(`document.querySelectorAll('img').length`)).toBe(0);
  expect(
    await view.evaluate<string>(
      `document.documentElement.outerHTML.includes('href="javascript') + ''`,
    ),
  ).toBe('false');
  await open('/broken');
  expect(await view.evaluate<number>(`document.querySelectorAll('script').length`)).toBe(2);
  await Bun.sleep(200);
  expect(await view.evaluate<string>('typeof ran')).toBe('undefined');
}, 30_000);

test('a slide fills the window, and keys and clicks go on to the next', async () => {
  await open('/slides');
  const seenWhole = await sight();
  const [wide = 0, high = 0] = seenWhole.slice(2);
  expect(Math.min(wide - 960, high - 540)).toBeCloseTo(0, 3);
  await view.press('ArrowRight');
  expect(await view.evaluate<string>(PAGE)).toBe('page-2');
  await click('main');
  expect(await view.evaluate<string>(PAGE)).toBe('page-3');
  await view.press('ArrowRight');
  expect(await view.evaluate<string>(PAGE)).toBe('page-3');
  await view.press('ArrowLeft');
  expect(await view.evaluate<string>(PAGE)).toBe('page-2');
}, 30_000);
