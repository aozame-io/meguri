/** The addon in a catalog that runs, in a real browser: a component is put on the map, gets other props, and is still there after saving. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { cp, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';

const ADDON = join(import.meta.dir, '..');
const TEXTS = { title: 'コーヒー豆、"全部"', button: 'カート <へ> & 入れる' };

let dir = '';
let catalog: Bun.Subprocess | undefined;
let view: Bun.WebView;
let address = '';

warmChrome();
beforeAll(async () => {
  // A copy: the test saves into the file
  dir = await mkdtemp(join(tmpdir(), 'meguri-shop-'));
  await cp(join(ADDON, 'sample/src'), join(dir, 'src'), { recursive: true });
  await symlink(join(ADDON, '../../node_modules'), join(dir, 'node_modules'));
  const config = {
    title: 'Shop',
    renderer: 'vanilla',
    stories: ['src/**/*.stories.ts'],
    addons: [{ name: join(ADDON, 'src/preset.ts'), options: { author: 'Mika' } }],
  };
  await Bun.write(join(dir, 'soroe.config.ts'), `export default ${JSON.stringify(config)};\n`);
  const free = Bun.serve({ port: 0, fetch: () => new Response() });
  const port = String(free.port);
  await free.stop(true);
  address = `http://localhost:${port}/`;
  catalog = Bun.spawn(['bunx', '--bun', 'soroe', 'dev', '--cwd', dir, '--port', port], {
    cwd: join(ADDON, '../..'),
    stdout: 'ignore',
    stderr: 'inherit',
  });
  const path = process.env['BUN_CHROME_PATH'];
  const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  argv.push('--lang=en');
  view = new Bun.WebView({
    backend:
      path === undefined || path === ''
        ? { type: 'chrome', url: false, argv }
        : { type: 'chrome', url: false, path, argv },
    width: 1400,
    height: 900,
  });
}, 60_000);
afterAll(async () => {
  view.close();
  catalog?.kill();
  await catalog?.exited;
  await rm(dir, { recursive: true, force: true });
});

/** What a script in the page of the editor gives, once that is something. */
async function once<T>(script: string): Promise<T> {
  const end = Date.now() + 20_000;
  const look = async (): Promise<T> => {
    const found = await view.evaluate<T | null>(`(() => {
      const page = document.querySelector('iframe')?.contentDocument;
      if (!page?.body) return null;
      const button = (name) => [...page.querySelectorAll('button')].find((one) =>
        (one.getAttribute('aria-label') ?? one.textContent.trim()) === name);
      const field = (name) => [...page.querySelectorAll('section[aria-label="Component of a catalog"] label')]
        .find((one) => one.textContent.startsWith(name))?.querySelector('input');
      const screens = () => [...page.querySelectorAll('.meguri-screen iframe')].map((one) =>
        one.contentDocument?.body?.innerText ?? '');
      ${script}
    })()`);
    if (found !== null) return found;
    if (Date.now() > end) throw new Error(`this never came: ${script}`);
    await Bun.sleep(100);
    return look();
  };
  return look();
}
const press = (name: string): Promise<boolean> =>
  once(`const it = button(${JSON.stringify(name)}); it?.click(); return it ? true : null;`);
const fill = (name: string, text: string): Promise<boolean> =>
  once(`const it = field(${JSON.stringify(name)});
    if (!it) return null;
    it.value = ${JSON.stringify(text)};
    it.dispatchEvent(new InputEvent('input', { bubbles: true }));
    return true;`);
/** Waits until one of the screens has all the texts. */
const seen = (...texts: string[]): Promise<boolean> =>
  once(`return screens().some((text) =>
    ${JSON.stringify(texts)}.every((one) => text.includes(one))) ? true : null;`);
const count = (): Promise<number> => once('return screens().length;');
/** What the drawing in the file says about its screens. */
const saved = (): Promise<string> => Bun.file(join(dir, 'src/order.flow.json')).text();

async function openFlow(): Promise<void> {
  // The catalog has to start first
  const end = Date.now() + 20_000;
  const reach = async (): Promise<void> => {
    try {
      await fetch(address);
    } catch (error) {
      if (Date.now() > end) throw error;
      await Bun.sleep(100);
      await reach();
    }
  };
  await reach();
  await view.navigate(`${address}?path=/docs/shop-order-flow--docs`);
}

test('a component of the catalog is placed, changed, saved, and there again', async () => {
  await openFlow();
  await seen('Checkout');
  const before = await count();
  await press('Pages');
  await once(`return screens().length > ${String(before)} ? true : null;`);
  expect(await once<string>(`return field('title')?.value ?? null;`)).toBe('Coffee');

  await fill('title', TEXTS.title);
  await fill('button', TEXTS.button);
  await seen(TEXTS.title, TEXTS.button, 'Dark roast');
  // The other screens of the same story keep their own
  await seen('Coffee', 'To the cart');

  await press('Undo all changes');
  await once(
    `return screens().some((text) => text.includes(${JSON.stringify(TEXTS.title)})) ? null : true;`,
  );

  await fill('title', TEXTS.title);
  await fill('button', TEXTS.button);
  await seen(TEXTS.title, TEXTS.button);
  expect(await saved()).not.toContain('コーヒー豆');
  await press('Save');
  await once(`return page.body.innerText.includes('Not saved yet') ? null : true;`);
  expect(await saved()).toContain('コーヒー豆');

  await openFlow();
  await seen(TEXTS.title, TEXTS.button);
  expect(await count()).toBe(before + 1);
}, 60_000);

test('what is on the map can be seen in the picture of it, too', async () => {
  await openFlow();
  await once(`const all = screens();
    return all.length > 3 && all.every((text) => text.trim() !== '') ? true : null;`);
  await once(`const view = document.querySelector('iframe').contentWindow;
    const make = view.URL.createObjectURL;
    view.URL.createObjectURL = (file) => { view.made = file; return make.call(view.URL, file); };
    return true;`);
  await press('Download SVG');
  // Each screen as a picture, by how many dots of it are not white
  const inked = await once<number[]>(`const view = document.querySelector('iframe').contentWindow;
    if (view.inked !== undefined) return view.inked;
    if (view.made === undefined || view.isRead) return null;
    view.isRead = true;
    (async () => {
      const svg = new DOMParser().parseFromString(await view.made.text(), 'image/svg+xml');
      view.inked = await Promise.all([...svg.querySelectorAll('image')].map(async (one) => {
        const image = new Image();
        image.src = one.getAttribute('href');
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        return data.reduce((sum, value, i) => sum + (i % 4 === 0 && value < 128 ? 1 : 0), 0);
      }));
    })();
    return null;`);
  expect(inked.length).toBeGreaterThanOrEqual(4);
  inked.forEach((dots) => {
    expect(dots).toBeGreaterThan(200);
  });
}, 60_000);
