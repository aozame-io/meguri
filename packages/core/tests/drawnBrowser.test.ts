/** The drawing as the graphics card paints it, on a page of a real Chrome. On the machines of the tests, a program does what the card would. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { cells, fileOf, vertex } from './samples';

warmChrome();

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

const RED = 'fillColor=#ff0000;strokeColor=none;';
const box = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="40" height="20"`;
/** So many that only those around the pointer are there for the browser. The first is red, and one has a link. */
const MANY = Array.from({ length: 400 }, (_, i) =>
  vertex(
    `m${String(i)}`,
    '',
    i === 0 ? RED : 'fillColor=#0000ff;strokeColor=none;',
    box((i % 20) * 60, Math.floor(i / 20) * 40),
  ),
).join('');
const DRAWINGS = {
  few: vertex('a', 'One', RED, box(0, 0)) + vertex('b', '', RED, box(100, 60)),
  many: MANY,
};

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-drawn-'));
  const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../src', name));
  const files = Object.fromEntries(
    Object.entries(DRAWINGS).map(([name, inside]) => [name, fileOf(cells(inside))]),
  );
  await Bun.write(
    join(dir, 'page.ts'),
    `import { createStage, readDiagram } from ${from('index.ts')};
    import ${from('stage.css')};
    const files = ${JSON.stringify(files)};
    let stage;
    window.show = async (name, paints = 'gpu') => {
      stage?.destroy();
      const diagram = await readDiagram(files[name]);
      stage = createStage(document.querySelector('#plan'), { diagram, paints });
      stage.editor.set({ view: { x: -20, y: -20, scale: 1 } });
      stage.appear();
      window.stage = stage;
    };
    window.canvas = () => document.querySelector('.meguri-drawn');
    window.isPainted = () => window.canvas()?.hidden === false;
    window.isUnseen = () => document.querySelector('.meguri-paper [data-unseen]') !== null;
    // Right after a frame of it, the picture is still there to be read
    window.colorAt = (x, y) => new Promise((resolve) => {
      const { view } = stage.editor.state();
      stage.editor.set({ view: { ...view, x: view.x + 1 } });
      requestAnimationFrame(() => {
        const pen = new OffscreenCanvas(1, 1).getContext('2d');
        pen.drawImage(window.canvas(), -(x - 1) * devicePixelRatio, -y * devicePixelRatio);
        resolve([...pen.getImageData(0, 0, 1, 1).data].join(' '));
      });
    });
    window.ready = true;`,
  );
  const built = await Bun.build({ entrypoints: [join(dir, 'page.ts')], target: 'browser' });
  const made = new Map(built.outputs.map((file) => [file.path.split('.').at(-1), file]));
  const sent = (kind: 'css' | 'js', type: string): Response =>
    new Response(made.get(kind), { headers: { 'content-type': type } });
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
  view = new Bun.WebView({
    backend: {
      type: 'chrome',
      url: false,
      argv: ['--enable-unsafe-swiftshader', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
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

const { seen, drag } = handsOn(() => view);
const show = async (name: keyof typeof DRAWINGS, paints = 'gpu'): Promise<void> => {
  await seen('window.ready', `window.show('${name}', '${paints}').then(() => 1)`);
};
const painted = (): Promise<unknown> => seen('window.isPainted() && window.isUnseen()', '1');
/** The page begins 8 from the corner of the window, and the drawing 20 from the corner of its place. */
const onPage = (x: number, y: number): [number, number] => [x + 28, y + 28];
const xOf = (id: string): Promise<number> =>
  view.evaluate<number>(`window.stage.editor.scene().placed.get('${id}').box.x`);

test('the things are painted on the canvas, and the same ones in the SVG are unseen', async () => {
  await show('few');
  await painted();
  expect(await view.evaluate<string>('window.colorAt(24, 24)')).toBe('255 0 0 255');
  expect(await view.evaluate<string>('window.colorAt(80, 24)')).toBe('0 0 0 0');
  expect(
    await view.evaluate<number>(
      `document.querySelectorAll('.meguri-paper [data-unseen] [data-thing]').length`,
    ),
  ).toBe(2);
});
test('a shape goes with the pointer as ever', async () => {
  await show('few');
  await painted();
  const from = onPage(20, 10);
  await drag(from, [from[0] + 60, from[1]]);
  expect(await xOf('a')).toBeGreaterThan(40);
});
test('of a large drawing, only the things around the pointer are there, and take it', async () => {
  await show('many');
  await painted();
  const count = `document.querySelectorAll('.meguri-paper [data-thing]').length`;
  const from = onPage(20, 10);
  await drag(from, [from[0], from[1] - 60]);
  expect(await view.evaluate<number>(count)).toBeLessThan(30);
  expect(
    await view.evaluate<number>(`window.stage.editor.scene().placed.get('m0').box.y`),
  ).toBeLessThan(-40);
  expect(await view.evaluate<string[]>('window.stage.editor.selection()')).toEqual(['m0']);
});
test('without WebGL, the browser draws it', async () => {
  await view.evaluate(`(() => {
    const { prototype } = HTMLCanvasElement;
    window.getContext = prototype.getContext;
    prototype.getContext = function (kind, ...others) {
      return kind === 'webgl2' ? null : window.getContext.call(this, kind, ...others);
    };
  })()`);
  await show('few');
  await seen('window.canvas()', 'new Promise((next) => setTimeout(next, 500))');
  expect(await view.evaluate<boolean>('window.isPainted() || window.isUnseen()')).toBe(false);
  await view.evaluate(`HTMLCanvasElement.prototype.getContext = window.getContext, 1`);
});
test('the browser draws it for a printer, and when the card is lost', async () => {
  await show('few');
  await painted();
  await view.evaluate(`dispatchEvent(new Event('beforeprint'))`);
  await seen('!window.isPainted() && !window.isUnseen()', '1');
  await view.evaluate(`dispatchEvent(new Event('afterprint'))`);
  await painted();
  await view.evaluate(
    `window.canvas().getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`,
  );
  await seen('!window.isPainted() && !window.isUnseen()', '1');
});
test('left to itself, it takes the card only if there is one, or for a large drawing', async () => {
  await show('few', 'auto');
  await seen('window.canvas()', 'new Promise((next) => setTimeout(next, 500))');
  const isReal = await view.evaluate<boolean>(`(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    return !/swiftshader|llvmpipe/i.test(name);
  })()`);
  expect(await view.evaluate<boolean>('window.isPainted()')).toBe(isReal);
});
