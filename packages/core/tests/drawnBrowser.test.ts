/** The drawing as the graphics card paints it, on a page of a real Chrome. On the machines of the tests, a program does what the card would. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { DRAWINGS } from './drawnSamples';
import { colorOn, farthest, pictureOf } from './pictures';
import { cells, fileOf } from './samples';

warmChrome();

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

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
    // The program that does what a card would is taken for one, so that it paints a small drawing too
    if (location.search === '?card') {
      const { prototype } = WebGL2RenderingContext;
      const { getParameter } = prototype;
      prototype.getParameter = function (name) {
        return name === 0x9246 ? 'A card' : getParameter.call(this, name);
      };
    }
    window.show = async (name) => {
      stage?.destroy();
      const diagram = await readDiagram(files[name]);
      stage = createStage(document.querySelector('#plan'), { diagram });
      stage.editor.set({ view: { x: -20, y: -20, scale: 1 } });
      stage.appear();
      window.stage = stage;
    };
    // How many dots there are on all canvases that were made for letters and pictures
    const made = [];
    const { createElement } = Document.prototype;
    Document.prototype.createElement = function (...asked) {
      const element = createElement.apply(this, asked);
      if (asked[0] === 'canvas') made.push(element);
      return element;
    };
    window.dots = () => made.filter((one) => one.className === '')
      .reduce((sum, { width, height }) => sum + width * height, 0);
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
  await view.navigate(`${server.url.href}?card`);
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
  await rm(dir, { recursive: true, force: true });
});

const { seen, drag } = handsOn(() => view);
const show = async (name: keyof typeof DRAWINGS): Promise<void> => {
  await seen('window.ready', `window.show('${name}').then(() => 1)`);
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
test('after a push and a drag, it looks as if all of it were painted anew, though only parts were', async () => {
  await show('many');
  await painted();
  await view.evaluate(`(() => {
    const { prototype } = WebGL2RenderingContext;
    const { blitFramebuffer } = prototype;
    window.copies = 0;
    prototype.blitFramebuffer = function (...asked) {
      window.copies += 1;
      return blitFramebuffer.apply(this, asked);
    };
  })()`);
  const push = `(() => {
    const { view } = window.stage.editor.state();
    window.stage.editor.set({ view: { ...view, x: view.x + 7, y: view.y - 5 } });
  })()`;
  await view.evaluate(push);
  await view.evaluate(`new Promise((next) => requestAnimationFrame(() => next(1)))`);
  await view.evaluate(push);
  const from = onPage(6, 20);
  await drag(from, [from[0] + 90, from[1] + 50]);
  await view.evaluate(`window.stage.editor.select([]), 1`);
  await Bun.sleep(300);
  // A picture as a whole takes one
  expect(await view.evaluate<number>('window.copies')).toBeGreaterThan(6);
  const parts = await pictureOf(view);
  await view.evaluate(`(async () => {
    const { editor } = window.stage;
    const { view } = editor.state();
    editor.set({ view: { ...view, scale: 1.5 } });
    await new Promise((next) => requestAnimationFrame(next));
    editor.set({ view });
  })()`);
  await Bun.sleep(300);
  const whole = await pictureOf(view);
  expect(await farthest(view, parts, whole)).toBeLessThan(4);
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
const seenAt = (x: number, y: number): Promise<string> => colorOn(view, x, y);
test('what a scenario does not pass is painted faintly, and as ever without one', async () => {
  await show('flow');
  await painted();
  const color = (x: number): Promise<string> =>
    view.evaluate<string>(`window.colorAt(${String(x)}, 30)`);
  const choose = (scenario: string): Promise<unknown> =>
    view.evaluate(`window.stage.editor.set({ scenario: ${scenario} }), 1`);
  await choose(`'buy'`);
  expect([await color(40), await color(140)]).toEqual(['255 0 0 255', '255 0 0 51']);
  await choose(`'look'`);
  expect([await color(40), await color(140)]).toEqual(['255 0 0 51', '255 0 0 255']);
  await choose('undefined');
  expect([await color(40), await color(140)]).toEqual(['255 0 0 255', '255 0 0 255']);
});
test('it takes the colors of the theme when that changes', async () => {
  await show('white');
  await painted();
  const inside = onPage(10, 5);
  expect(await seenAt(...inside)).toBe('255 255 255 255');
  await view.evaluate(`document.documentElement.style.colorScheme = 'light dark', 1`);
  const theme = async (value: string): Promise<void> => {
    const features = [{ name: 'prefers-color-scheme', value }];
    await view.cdp('Emulation.setEmulatedMedia', { features });
    await Bun.sleep(300);
  };
  await theme('dark');
  expect(await seenAt(...inside)).not.toBe('255 255 255 255');
  await theme('light');
  expect(await seenAt(...inside)).toBe('255 255 255 255');
});
test('what it knows the theme by is the new one at once, also while a transition tells of it', async () => {
  await show('few');
  await painted();
  const colors = await view.evaluate<string[]>(`(() => {
    const { style } = document.documentElement;
    return ['light', 'dark'].map((scheme) => {
      style.colorScheme = scheme;
      return getComputedStyle(window.canvas()).color;
    });
  })()`);
  await view.evaluate(`document.documentElement.style.colorScheme = '', 1`);
  expect(colors).toEqual(['rgb(0, 0, 0)', 'rgb(255, 255, 255)']);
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
test('when the card comes back, it paints again', async () => {
  await show('few');
  await painted();
  await view.evaluate(`(() => {
    window.lost = window.canvas().getContext('webgl2').getExtension('WEBGL_lose_context');
    window.lost.loseContext();
  })()`);
  await seen('!window.isPainted() && !window.isUnseen()', '1');
  await view.evaluate('window.lost.restoreContext()');
  await painted();
  expect(await view.evaluate<string>('window.colorAt(24, 24)')).toBe('255 0 0 255');
});
test('however many letters were seen, they take one canvas, and none in the end', async () => {
  await show('letters');
  await painted();
  const colors = await view.evaluate<string[]>(`Array.from({ length: 24 }).reduce(
    async (before, _, i) => {
      const colors = await before;
      window.stage.editor.set({ view: { x: i * 1000, y: 0, scale: 0.5 } });
      return [...colors, await window.colorAt(175, 175)];
    },
    Promise.resolve([]),
  )`);
  expect(new Set(colors)).toEqual(new Set(['255 0 0 255']));
  // And small ones to measure letters with
  expect(await view.evaluate<number>('window.dots()')).toBeLessThan(2 * 2048 * 2048);
  await view.evaluate('window.stage.destroy()');
  expect(await view.evaluate<number>('window.dots()')).toBeLessThan(1024 * 1024);
});
test('left to itself, it takes the card only if there is one, or for a large drawing', async () => {
  await view.navigate(server.url.href);
  await show('few');
  await seen('window.canvas()', 'new Promise((next) => setTimeout(next, 500))');
  const isReal = await view.evaluate<boolean>(`(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    return !/swiftshader|llvmpipe/i.test(name);
  })()`);
  expect(await view.evaluate<boolean>('window.isPainted()')).toBe(isReal);
});
