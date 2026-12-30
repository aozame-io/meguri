/** A page that was built from screens, pressed in a real Chrome. */
import { afterAll, beforeAll, expect, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';
import { handsOn } from '../../../tests/handsOn';
import { guessed } from '../src/draw/text';
import { siteFiles } from '../src/site/files';
import { buildSite } from '../src/site/site';
import { thingId } from './ids';
import { button, cart, drawn, leads, screen, shop, signIn, switches } from './siteSamples';

const onPad = (from: string, to: string) =>
  leads(from, to, { trigger: { on: 'key', key: 'Pad A' } });
const pads = drawn(
  ...['One', 'Two', 'Three'].map((id, i) => screen(id, i * 300)),
  button('a', thingId('One'), 0),
  button('b', thingId('Two'), 0),
  onPad('a', 'Two'),
  onPad('b', 'Three'),
);

warmChrome();

let server: ReturnType<typeof Bun.serve>;
let view: Bun.WebView;

beforeAll(async () => {
  const files = new Map<string, Blob>(
    Object.entries({ shop, cart, switches, pads, signIn }).flatMap(([folder, diagram]) => {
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

test('components become other variants by a press and under the mouse', async () => {
  await view.navigate(`${server.url.href}switches/index.html`);
  await until('home');
  const visible = (name: string): Promise<string[]> =>
    view.evaluate<string[]>(
      `[...document.querySelectorAll('[data-of="${name}"]')].filter((one) => one.checkVisibility()).map(({ id }) => id)`,
    );
  const press = (id: string): Promise<unknown> =>
    view.evaluate(`document.querySelector('#${id}').click()`);
  const mouse = (id: string, event: string, pointerType = 'mouse'): Promise<unknown> =>
    view.evaluate(
      `document.querySelector('#${id}').dispatchEvent(new PointerEvent('${event}', { pointerType: '${pointerType}' }))`,
    );
  await mouse('switch-off', 'pointerenter', 'touch');
  expect(await visible('switch')).toEqual(['switch-off']);
  await mouse('switch-off', 'pointerenter');
  expect(await visible('switch')).toEqual(['switch-near']);
  await press('switch-near');
  // It is gone already
  await mouse('switch-near', 'pointerleave');
  expect(await visible('switch')).toEqual(['switch-on']);
  // What was pressed in a card stays when the card is another one
  await press('switch-off-2');
  await mouse('card-calm', 'pointerenter');
  expect([await visible('card'), await visible('switch-2')]).toEqual([
    ['card-lit'],
    ['switch-on-3'],
  ]);
  // All variants lead on
  await press('switch-on-4');
  await until('next');
  await view.evaluate('back()');
  await until('home');
  expect(await visible('switch-3')).toEqual(['switch-off-4']);
  await press('switch-off-4');
  await until('next');
});

test('a button of a game controller goes on by one screen, however long it is held', async () => {
  await view.navigate(`${server.url.href}pads/index.html`);
  await until('one');
  const hold = (pressed: boolean): Promise<unknown> =>
    view.evaluate(
      `void (navigator.getGamepads = () => [null, { buttons: [{ pressed: ${String(pressed)} }] }])`,
    );
  await hold(true);
  await until('two');
  await hold(false);
  await view.evaluate('new Promise((done) => setTimeout(done, 100))');
  await until('two');
  await hold(true);
  await until('three');
});

test('where several lines begin at one place, a press asks which way', async () => {
  await view.navigate(`${server.url.href}signIn/index.html`);
  await until('login');
  const ways = `[...document.querySelectorAll('dialog button')].map(({ textContent }) => textContent)`;
  await click('#sign-in');
  expect(await view.evaluate<string[]>(ways)).toEqual(['it worked', 'wrong password']);
  await view.press('Escape');
  await seen(`document.querySelector('dialog') === null`, '1');
  await until('login');
  await click('#sign-in');
  await click('dialog button:last-child');
  await until('failed');
  await view.evaluate('back()');
  await until('login');
  await click('#sign-in');
  await click('dialog button');
  await until('home');
  // From the screen itself: those are called as where they lead
  await click('#home');
  expect(await view.evaluate<string[]>(ways)).toEqual(['Login', 'Failed']);
  await click('dialog button');
  await until('login');
});
