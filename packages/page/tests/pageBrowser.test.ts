/** The page in a real Chrome: it marks what has changed, goes to it, and runs nothing that a drawing says. */
import { afterAll, beforeAll, expect, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { readDiagram } from '../../core/src/index';
import { buildPage } from '../build';
import { pageWith } from '../fill';

warmChrome();

const EVIL = '<img src=x onerror="ran=1"></script><script>ran=1</script>';
const drawing = (things: readonly object[], name = 'One') =>
  readDiagram(
    JSON.stringify({
      type: 'meguri',
      version: 1,
      pages: [
        { id: 'one', name, things: [{ id: 'a', text: 'Tea', box: [0, 0, 100, 50] }] },
        { id: 'two', name: 'Two', things },
      ],
    }),
  );

let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;
beforeAll(async () => {
  const [earlier, diagram, empty] = await Promise.all([
    drawing([{ id: 'b', text: 'Milk', box: [0, 0, 100, 50] }]),
    drawing(
      [
        { id: 'b', text: EVIL, box: [0, 0, 100, 50] },
        { id: 'c', text: 'New', box: [200, 0, 100, 50] },
      ],
      EVIL,
    ),
    buildPage(),
  ]);
  const page = await pageWith(empty, { diagram, name: EVIL, earlier });
  server = Bun.serve({
    port: 0,
    fetch: () => new Response(page, { headers: { 'content-type': 'text/html' } }),
  });
  const path = process.env['BUN_CHROME_PATH'];
  view = new Bun.WebView({
    width: 900,
    height: 700,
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
const { seen } = handsOn(() => view);

test('goes to what has changed, marks it until it is seen, and runs nothing of it', async () => {
  await view.navigate(server.url.href);
  const marks = `document.querySelectorAll('.frames :is(.new, .changed)').length`;
  const press = (nth: number): Promise<unknown> =>
    view.evaluate(
      `document.querySelectorAll('#page [role="status"] ~ button')[${String(nth)}].click()`,
    );
  await seen(`document.querySelector('#page [role="status"]') !== null`, 'true');
  expect(await view.evaluate<number>(marks)).toBe(0);
  await press(0);
  expect(await seen<number>(`${marks} === 2`, marks)).toBe(2);
  expect(await view.evaluate<string>(`document.querySelector('section:not([hidden])').id`)).toBe(
    'page-2',
  );
  await press(1);
  expect(await seen<number>(`${marks} === 0`, marks)).toBe(0);
  expect(await view.evaluate<string>('typeof ran')).toBe('undefined');
  expect(await view.evaluate<number>(`document.querySelectorAll('img, main script').length`)).toBe(
    0,
  );
}, 30_000);
