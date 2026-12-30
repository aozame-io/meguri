/** A page that was built from screens, pressed in a real Chrome. */
import { afterAll, beforeAll, expect, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { guessed } from '../src/draw/text';
import { siteFiles } from '../src/site/files';
import { buildSite } from '../src/site/site';
import { cart, shop } from './siteSamples';

warmChrome();

let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

beforeAll(async () => {
  const files = new Map<string, Blob>(
    Object.entries({ shop, cart }).flatMap(([folder, diagram]) => {
      const site = buildSite(diagram, { measure: guessed });
      return (site === undefined ? [] : siteFiles(site)).map(
        ({ name, file }) => [`/${folder}/${name}`, file] as const,
      );
    }),
  );
  server = Bun.serve({
    port: 0,
    fetch: ({ url }) => {
      const file = files.get(new URL(url).pathname);
      return file === undefined ? new Response('', { status: 404 }) : new Response(file);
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
  await view.navigate(`${server.url.href}shop/index.html`);
}, 60_000);
afterAll(async () => {
  view.close();
  await server.stop(true);
});

const { seen, click } = handsOn(() => view);
/** The screens that are seen once nothing moves any more, the one in front last. */
const SHOWN = `[...document.querySelectorAll('.screen:not([hidden])')].toSorted((a, b) => a.style.zIndex - b.style.zIndex).map(({ id }) => id).join(' ')`;
const until = (shown: string): Promise<unknown> =>
  seen(`${SHOWN} === '${shown}' && document.getAnimations().length === 0`, '1');

test('screens go on, lie on each other and go back', async () => {
  await until('teas');
  await click('#green-tea');
  await until('tea');
  await click('#order-it');
  await until('tea sure');
  // What lies behind cannot be reached
  expect(await view.evaluate<boolean>(`document.querySelector('#tea').inert`)).toBeTrue();
  await view.press('Escape');
  await until('tea');
  expect(await view.evaluate<number>(`document.querySelectorAll('.shade').length`)).toBe(0);
  await click('#order-it');
  await until('tea sure');
  await click('#yes');
  await until('teas');
});

test('a shape stands where it was drawn, and the address can name a screen', async () => {
  await view.navigate(`${server.url.href}shop/index.html?again#tea`);
  await until('tea');
  const place = await view.evaluate<number[]>(`(() => {
    const [home, button] = ['#tea', '#order-it'].map((one) => document.querySelector(one).getBoundingClientRect());
    return [button.x - home.x, button.y - home.y, button.width, button.height];
  })()`);
  expect(place).toEqual([20, 40, 160, 40]);
});

test('the screens remember what was done on them', async () => {
  await view.navigate(`${server.url.href}cart/index.html`);
  await until('cart');
  const text = (name: string): Promise<string> =>
    view.evaluate<string>(`document.querySelector('[data-words="${name}"]').textContent`);
  const press = (id: string): Promise<unknown> =>
    view.evaluate(`document.querySelector('#${id}').click()`);
  await press('order');
  await until('empty');
  await view.evaluate('back()');
  await until('cart');
  await press('more');
  await press('more');
  await press('less');
  expect(await text('packs')).toBe('1');
  await press('wrap');
  expect(await view.evaluate<boolean>(`document.querySelector('[data-shown]').hidden`)).toBeFalse();
  await press('night');
  expect(await text('hello')).toBe('Good night');
  expect(
    await view.evaluate<string>(
      `getComputedStyle(document.querySelector('[data-words="packs"]')).backgroundColor`,
    ),
  ).toBe('rgb(17, 34, 51)');
  await press('order');
  await until('thanks');
});
