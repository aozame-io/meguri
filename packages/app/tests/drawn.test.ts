/** The app in a window that draws, on a page of a real Chrome. In the place of the window is a list of what it is told. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { buildApp } from '../build';

warmChrome();

let out: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

const WINDOW = `<script>
  window.said = [];
  window.drawingLayer = { say: (words) => window.said.push(...JSON.parse(words)) };
  /** The number of the first element whose attribute was given that value, or any. */
  window.numberOf = (name, value) =>
    window.said.findLast(([word, , key, is]) => word === 'set' && key === name && (value === undefined || is === value))?.[1];
  window.press = (on, button) => {
    const held = { shift: false, ctrl: false, meta: false, alt: false };
    const spot = { x: 300, y: 200, on, button, clicks: 1, ...held };
    for (const type of ['move', 'down', 'up']) window.drawingLayer.tell({ type, ...spot });
  };
</script>`;

beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), 'meguri-drawn-'));
  await buildApp(out);
  const page = await Bun.file(join(out, 'index.html')).text();
  server = Bun.serve({
    port: 0,
    fetch({ url }) {
      const { pathname } = new URL(url);
      return pathname === '/'
        ? new Response(page.replace('<head>', `<head>${WINDOW}`), {
            headers: { 'content-type': 'text/html' },
          })
        : new Response(Bun.file(join(out, pathname)));
    },
  });
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  view = new Bun.WebView({
    backend: {
      type: 'chrome',
      url: false,
      argv,
      ...(path === undefined || path === '' ? {} : { path }),
    },
  });
  await view.navigate(server.url.href);
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
  await rm(out, { recursive: true, force: true });
});

async function until(script: string): Promise<void> {
  const end = performance.now() + 10_000;
  // oxlint-disable-next-line no-restricted-syntax, no-await-in-loop -- ポーリングなので順番に待つ
  while (!(await view.evaluate<boolean>(script))) {
    if (performance.now() > end) throw new Error(`not in time: ${script}`);
    // oxlint-disable-next-line no-await-in-loop -- 同上
    await Bun.sleep(20);
  }
}

test('the drawing is said to the window, and nothing of it is on the page', async () => {
  await until(
    "said.some(([word]) => word === 'place') && document.querySelector('.meguri-canvas') !== null",
  );
  expect(await view.evaluate("document.querySelectorAll('.meguri-canvas svg').length")).toBe(0);
  const rules = await view.evaluate<unknown[]>("said.find(([word]) => word === 'rules')[1]");
  expect(rules.length).toBeGreaterThan(10);
  await view.evaluate(
    "[...document.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === 'Rectangle' || one.title === 'Rectangle').click()",
  );
  await until("numberOf('data-thing') !== undefined");
});

test('a press that the window tells of chooses the shape, and the menu is cut out of the drawing', async () => {
  // Beside it first, so that nothing is chosen
  await view.evaluate('press(0, 0)');
  const thing = await view.evaluate<number>("numberOf('data-thing')");
  await view.evaluate(`press(${String(thing)}, 2)`);
  await until("document.querySelector('[popover]:popover-open') !== null");
  await until("said.findLast(([word]) => word === 'over')?.[1].length > 0");
  const [cut, menu] = await view.evaluate<[number[], number[]]>(`[
    said.findLast(([word]) => word === 'over')[1][0].slice(0, 2),
    (({ left, top }) => [left, top])(document.querySelector('[popover]:popover-open').getBoundingClientRect()),
  ]`);
  expect(cut[0]).toBeCloseTo(menu[0] ?? 0, 0);
  expect(cut[1]).toBeCloseTo(menu[1] ?? 0, 0);
});
