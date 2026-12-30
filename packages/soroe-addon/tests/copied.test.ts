/** A catalog that Soroe has built, taken from its folder and shown in a real browser with no server that has it. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';

const SAMPLE = join(import.meta.dir, '../sample');

let dir = '';
let site: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;
const missing: string[] = [];

warmChrome();
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-copied-'));
  const out = join(dir, 'shop');
  await Bun.$`bunx --bun soroe build --cwd ${SAMPLE} --out ${out}`.quiet();
  const paths = await Array.fromAsync(new Bun.Glob('**/*').scan({ cwd: out }));
  await Bun.write(
    join(dir, 'page.ts'),
    `import { copyOf, filesInZip, openCopy } from ${JSON.stringify(join(import.meta.dir, '../../core/src/catalog/copy.ts'))};
    const archive = await (await fetch('/shop.zip')).blob();
    const catalog = await openCopy(await copyOf(await filesInZip(archive)));
    const sizes = {};
    addEventListener('message', ({ data, source }) => {
      if (data.type === 'soroe/story-size') sizes[data.id] = [data.width, data.height];
    });
    catalog.parts.flatMap(({ stories }) => stories).forEach(({ id }) => {
      const { element } = catalog.show(id, {});
      element.style.cssText = 'width:400px;height:300px';
      document.body.append(element);
    });
    Object.assign(globalThis, { catalog, sizes });`,
  );
  const built = await Bun.build({ entrypoints: [join(dir, 'page.ts')], target: 'browser' });
  const { archiveOf } = await import('../../core/src/draw/exports');
  const archive = await archiveOf(
    await Promise.all(
      paths.map(async (path) => ({
        name: `shop/${path}`,
        file: new Blob([await Bun.file(join(out, path)).arrayBuffer()]),
      })),
    ),
  );
  site = Bun.serve({
    port: 0,
    routes: {
      '/page.js': () =>
        new Response(built.outputs[0], { headers: { 'content-type': 'text/javascript' } }),
      '/shop.zip': () => new Response(archive),
      '/favicon.ico': () => new Response(),
      '/': () =>
        new Response('<!doctype html><body><script type="module" src="page.js"></script>', {
          headers: { 'content-type': 'text/html' },
        }),
    },
    fetch({ url }) {
      missing.push(url);
      return new Response('', { status: 404 });
    },
  });
  const path = process.env['BUN_CHROME_PATH'];
  view = new Bun.WebView({
    backend: {
      type: 'chrome',
      url: false,
      argv: process.getuid?.() === 0 ? ['--no-sandbox'] : [],
      ...(path === undefined || path === '' ? {} : { path }),
    },
  });
  await view.navigate(site.url.href);
}, 60_000);
afterAll(async () => {
  view.close();
  await site.stop(true);
  await rm(dir, { recursive: true, force: true });
});

test('every story is drawn, and says how large it is', async () => {
  const end = Date.now() + 20_000;
  type Found = { name: string; ids: string[]; sizes: Record<string, [number, number]> };
  const look = async (): Promise<Found> => {
    const found = await view.evaluate<Found | null>(`globalThis.catalog
      ? { name: catalog.name, ids: catalog.parts.flatMap(({ stories }) => stories.map(({ id }) => id)), sizes }
      : null`);
    if (found !== null && Object.keys(found.sizes).length === found.ids.length) return found;
    if (Date.now() > end) throw new Error(`only these came: ${JSON.stringify(found)}`);
    await Bun.sleep(100);
    return look();
  };
  const { name, ids, sizes } = await look();
  expect(name).toBe('Shop');
  expect(ids).toContain('shop-pages--coffee');
  expect(Math.min(...Object.values(sizes).map(([, height]) => height))).toBeGreaterThan(60);
  expect(missing).toEqual([]);
}, 60_000);
