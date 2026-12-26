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
