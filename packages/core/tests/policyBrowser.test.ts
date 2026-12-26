/** The stage on a page of a real Chrome with a strict Content-Security-Policy, where neither the lines nor the graphics card have their programs. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { fileOf, vertex } from './samples';

warmChrome();

/** What docs/editor.md says. The other one allows as little as it can. */
const POLICIES: Readonly<Record<string, string>> = {
  '/said':
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:",
  '/strict': "default-src 'self'",
};
const box = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="80" height="60"`;
/** A line that goes around the shape in between, on a page with a color. */
const FILE = fileOf(
  `<mxGraphModel background="#00ff00"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    vertex('a', 'One', '', box(0, 100)),
    vertex('wall', '', '', box(200, 100)),
    vertex('b', 'Two', '', box(400, 100)),
  ].join(
    '',
  )}<mxCell id="l" style="edgeStyle=orthogonalEdgeStyle;meguriAround=1" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel>`,
);

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-policy-'));
  const from = (name: string): string => JSON.stringify(join(import.meta.dir, '../src', name));
  await Bun.write(
    join(dir, 'page.ts'),
    `import { createStage, drawPng, readDiagram, writeDrawio } from ${from('index.ts')};
    import { layoutsHere } from ${from('internal.ts')};
    import ${from('stage.css')};
    window.refused = [];
    document.addEventListener('securitypolicyviolation', ({ effectiveDirective }) => {
      window.refused.push(effectiveDirective);
    });
    const { prototype } = WebGL2RenderingContext;
    const { getParameter } = prototype;
    prototype.getParameter = function (name) {
      return name === 0x9246 ? 'A card' : getParameter.call(this, name);
    };
    const stage = createStage(document.querySelector('#plan'), { diagram: await readDiagram(${JSON.stringify(FILE)}) });
    stage.editor.set({ view: { x: -20, y: -20, scale: 1 } });
    stage.appear();
    Object.assign(window, {
      stage,
      layouts: layoutsHere,
      saved: () => writeDrawio(stage.editor.diagram()),
      picture: async () => (await createImageBitmap(await drawPng(stage.editor.diagram()))).width,
      isPainted: () => document.querySelector('.meguri-drawn')?.hidden === false,
    });`,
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
        '<!doctype html><link rel="stylesheet" href="/page.css"><div id="plan"></div><script type="module" src="/page.js"></script>',
        {
          headers: {
            'content-type': 'text/html',
            'content-security-policy': POLICIES[new URL(url).pathname] ?? '',
          },
        },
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
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
  await rm(dir, { recursive: true, force: true });
});

const { seen, drag } = handsOn(() => view);
const open = async (name: string): Promise<void> => {
  await view.navigate(new URL(name, server.url).href);
  await seen('window.stage', `document.querySelector('#plan').style.cssText = 'height:400px', 1`);
};
const wayOf = (): Promise<number> =>
  view.evaluate<number>(`window.stage.editor.scene().lines.get('l').points.length`);
const refused = (): Promise<string[]> =>
  view.evaluate<string[]>('[...new Set(window.refused)].toSorted()');

test('with what the docs say, everything is there and nothing is refused', async () => {
  await open('/said');
  await seen('window.isPainted()', '1');
  expect(await wayOf()).toBe(4);
  expect(await view.evaluate<string[]>('window.layouts()')).toContain('organic');
  expect(await view.evaluate<number>('window.picture()')).toBeGreaterThan(900);
  expect(await refused()).toEqual([]);
});
test('with as little as can be, the browser draws it, and it can be changed and saved', async () => {
  await open('/strict');
  await seen(`document.querySelector('.meguri-paper [data-thing="a"]')`, '1');
  // The line goes across what is in between, and nothing finds the groups
  expect(await wayOf()).toBe(2);
  expect(await view.evaluate<string[]>('window.layouts()')).toEqual([
    'down',
    'right',
    'radial',
    'circle',
    'apart',
  ]);
  // The color of the page is in a style of the element
  const color = `getComputedStyle(document.querySelector('.meguri-paper')).backgroundColor`;
  expect(await view.evaluate<string>(color)).toBe('rgb(0, 255, 0)');
  await view.evaluate(`document.documentElement.style.colorScheme = 'dark', 1`);
  expect(await view.evaluate<string>(color)).not.toBe('rgb(0, 255, 0)');
  await drag([48, 138], [48, 198]);
  const saved = await view.evaluate<string>('window.saved()');
  expect(saved).toMatch(/id="a"[^]*?y="1[5-7]0"/u);
  expect(await view.evaluate<boolean>('window.isPainted()')).toBe(false);
  expect(await refused()).toEqual(['script-src']);
});
