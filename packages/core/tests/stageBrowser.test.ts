/** The stage alone on a page of a real Chrome: no Soroe UI, no framework and no CSS but its own. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { cells, fileOf, PAIR } from './samples';

warmChrome();

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-stage-'));
  const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../src', name));
  await Bun.write(
    join(dir, 'page.ts'),
    `import { createStage, readDiagram } from ${from('index.ts')};
    import ${from('stage.css')};
    const diagram = await readDiagram(${JSON.stringify(fileOf(cells(PAIR)))});
    let stage;
    window.changes = 0;
    window.show = (fixed) => {
      stage?.destroy();
      const host = document.querySelector('#plan');
      stage = createStage(host, { diagram, fixed, onChange: () => { window.changes += 1; } });
      stage.appear();
      stage.commands.fit();
    };`,
  );
  const built = await Bun.build({ entrypoints: [join(dir, 'page.ts')], target: 'browser' });
  const files = new Map(built.outputs.map((file) => [file.path.split('.').at(-1), file]));
  const sent = (kind: 'css' | 'js', type: string): Response =>
    new Response(files.get(kind), { headers: { 'content-type': type } });
  server = Bun.serve({
    port: 0,
    fetch: ({ url }) => {
      if (url.endsWith('.js')) return sent('js', 'text/javascript');
      if (url.endsWith('.css')) return sent('css', 'text/css');
      return new Response(
        '<!doctype html><link rel="stylesheet" href="/page.css"><div id="plan" style="width:600px;height:400px"></div><script type="module" src="/page.js"></script>',
        { headers: { 'content-type': 'text/html' } },
      );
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
  await rm(dir, { recursive: true, force: true });
});

const { seen, spotOf, drag } = handsOn(() => view);
const SHAPE = '.meguri-paper [data-thing="a"]';
/** Drags the shape `a` 60 to the right, and says how far it went and how many changes were told. */
async function dragged(fixed: boolean): Promise<{ by: number; changes: number }> {
  await seen('window.show', `(window.changes = 0, window.show(${String(fixed)}))`);
  const [x, y] = await spotOf(SHAPE);
  await drag([x, y], [x + 60, y]);
  const [after] = await spotOf(SHAPE);
  return { by: Math.round(after - x), changes: await view.evaluate<number>('window.changes') };
}

test('the drawing fills its place, and lies on white', async () => {
  await seen('window.show', 'window.show(true)');
  const paper = await seen<unknown[]>(
    "document.querySelector('.meguri-paper [data-thing]')",
    `(() => {
      const paper = document.querySelector('.meguri-paper');
      const { width, height } = paper.getBoundingClientRect();
      return [width, height, getComputedStyle(paper).backgroundColor, paper.querySelectorAll('[data-thing]').length];
    })()`,
  );
  expect(paper).toEqual([600, 400, 'rgb(255, 255, 255)', 3]);
});
test('a shape goes with the pointer, and the page is told', async () => {
  const { by, changes } = await dragged(false);
  expect(by).toBeGreaterThan(40);
  expect(changes).toBeGreaterThan(0);
});
test('nothing changes in a drawing that is only looked at', async () => {
  const { changes } = await dragged(true);
  expect(changes).toBe(0);
});
