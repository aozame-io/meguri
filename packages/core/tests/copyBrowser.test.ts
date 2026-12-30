/** A copied catalog in a real Chrome: a story has all of its files without a server, and nothing of the page around it. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { BUILT } from './copySamples';

warmChrome();

let dir: string;
let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;
const asked: string[] = [];

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-copy-'));
  await Bun.write(
    join(dir, 'page.ts'),
    `import { copyOf, openCopy } from ${JSON.stringify(join(import.meta.dir, '../src/catalog/copy.ts'))};
    const files = Object.entries(${JSON.stringify(BUILT)}).map(([path, text]) => ['out/' + path, new Blob([text])]);
    localStorage.setItem('a', 'of the app');
    window.told = [];
    window.sizes = [];
    addEventListener('message', ({ data, origin }) => {
      if (data.told) window.told.push({ ...data.told, from: origin });
      else window.sizes.push(data);
    });
    const catalog = await openCopy(await copyOf(new Map(files)));
    window.frame = catalog.show('parts-button--primary', { label: 'コーヒー' });
    document.body.append(window.frame.element);`,
  );
  const built = await Bun.build({
    entrypoints: [join(dir, 'page.ts')],
    target: 'browser',
    // As the app is built: the program of the frame is a text by then
    minify: true,
  });
  server = Bun.serve({
    port: 0,
    fetch: ({ url }) => {
      const { pathname } = new URL(url);
      asked.push(pathname);
      return pathname === '/page.js'
        ? new Response(built.outputs[0], { headers: { 'content-type': 'text/javascript' } })
        : new Response(
            '<!doctype html><title>The app</title><body><script type="module" src="/page.js"></script>',
            { headers: { 'content-type': 'text/html' } },
          );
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
  await view.navigate(new URL('/app/', server.url).href);
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
  await rm(dir, { recursive: true, force: true });
});

type Told = { readonly query: Readonly<Record<string, string>> };
/** What the story says for the nth time. */
async function told(count: number): Promise<Told> {
  const end = Date.now() + 15_000;
  const look = async (): Promise<Told> => {
    const found = await view.evaluate<Told | null>(`window.told?.[${String(count - 1)}] ?? null`);
    if (found !== null) return found;
    if (Date.now() > end) throw new Error('the story never came');
    await Bun.sleep(50);
    return look();
  };
  return look();
}

test('a story has its scripts, styles and pictures, and cannot reach the app', async () => {
  const query = { viewMode: 'story', id: 'parts-button--primary', embed: 'true' };
  const { first, ...found } = (await told(1)) as Told & { first: string };
  expect(first).toStartWith('?viewMode=story&id=parts-button--primary');
  expect(found).toEqual({
    name: 'shared',
    late: 'late and shared',
    query: { ...query, args: 'label:コーヒー', seen: '1' },
    beside: 12,
    byName: 12,
    inPage: 12,
    color: 'rgb(1, 2, 3)',
    size: '33px',
    background: 'url("data:image/svg+xml;base64,PHN2ZyB4b',
    index: 5,
    gone: 404,
    route: '/own/iframe.html',
    // Its own, and not what the app has under that name
    kept: '1',
    origin: 'null',
    from: 'null',
    around: 'no: SecurityError',
    database: 'no: SecurityError',
    cookie: 'no: SecurityError',
  } as unknown as typeof found);
  expect(await view.evaluate<string>(`localStorage.getItem('a')`)).toBe('of the app');
  expect(asked.filter((path) => !['/app/', '/page.js', '/favicon.ico'].includes(path))).toEqual([]);
  expect(await view.evaluate<number>('window.sizes.length')).toBe(1);
}, 30_000);
test('it is shown again with other props', async () => {
  await told(1);
  await view.evaluate(`window.frame.set({ label: 'Tea', disabled: true }), 1`);
  const { query } = await told(2);
  expect(query['args']).toBe('label:Tea;disabled:!true');
}, 30_000);
